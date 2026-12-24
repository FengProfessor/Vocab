import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FOLDERS = ['ets_2024', 'ets_2026'];
const CLUSTER_PARTS = new Set([3, 4, 6, 7]);

const DUMMY_RE =
  /^\s*(?:Đáp án(?:\s+chính xác|\s+đúng)?\s+là\s+\([A-D]\)\.?\s*)?Căn cứ theo nội dung câu hỏi và ngữ pháp chuẩn khảo thí ETS\.?\s*$/iu;

const REPAIRED_MARKER = '[Dẫn chứng câu ';

function isDummy(text) {
  if (!text || typeof text !== 'string' || !text.trim()) return true;
  if (text.includes(REPAIRED_MARKER)) return false;
  return DUMMY_RE.test(text.trim());
}

function assetBasename(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const clean = raw.trim().split('#')[0].split('?')[0];
  const segs = clean.split('/').filter(Boolean);
  return (segs[segs.length - 1] || clean).toLowerCase();
}

function getClusterKey(q) {
  if (!CLUSTER_PARTS.has(q.part)) return null;
  if (q.audioUrl) {
    const base = assetBasename(q.audioUrl);
    if (base) return `${q.testId}:p${q.part}:audio:${base}`;
  }
  if (q.imageUrl) {
    const list = Array.isArray(q.imageUrl) ? q.imageUrl : [q.imageUrl];
    const bases = list.map(assetBasename).filter(Boolean).sort();
    if (bases.length > 0) return `${q.testId}:p${q.part}:img:${bases.join('|')}`;
  }
  return null;
}

function extractEvidenceSpans(text, qNum) {
  if (!text) return [];
  const re = new RegExp(
    `\\(${qNum}\\)\\s*([^()\\n]{8,320})`,
    'giu'
  );
  const spans = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const s = m[1].replace(/\s+/g, ' ').trim();
    if (s && !spans.includes(s)) spans.push(s);
  }
  return spans;
}

function stripTrailingEmbeddedQuestions(donorExp, siblingNums) {
  if (!donorExp) return '';
  const sorted = [...siblingNums].sort((a, b) => a - b);
  const firstQ = sorted[0];
  const idxRe = new RegExp(`(?:^|\\s)${firstQ}\\.\\s+[A-Z"“']`, 'u');
  const m = idxRe.exec(donorExp);
  if (m && m.index > 80) {
    return donorExp.slice(0, m.index).trim();
  }
  return donorExp.trim();
}

let totalFiles = 0;
let totalClustersRepaired = 0;
let totalTranscriptsPropagated = 0;
let totalExplanationsRepaired = 0;
let totalEvidenceMatched = 0;

for (const folder of FOLDERS) {
  const dir = path.join(ROOT, 'src', 'data', 'toeic', 'datasets', folder);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

  for (const fname of files) {
    const fpath = path.join(dir, fname);
    const raw = JSON.parse(fs.readFileSync(fpath, 'utf8'));
    if (!Array.isArray(raw.questions)) continue;

    const groups = new Map();
    raw.questions.forEach((q, idx) => {
      const key = getClusterKey(q);
      if (!key) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(idx);
    });

    let fileMutated = false;

    for (const [, indices] of groups.entries()) {
      if (indices.length < 2 || indices.length > 5) continue;
      indices.sort((a, b) => raw.questions[a].questionNumber - raw.questions[b].questionNumber);

      const firstNum = raw.questions[indices[0]].questionNumber;
      const lastNum = raw.questions[indices[indices.length - 1]].questionNumber;
      const rangeLabel = `${firstNum}–${lastNum}`;
      const siblingNums = indices.map((i) => raw.questions[i].questionNumber);

      let donorIdx = indices[indices.length - 1];
      let bestScore = -1;
      for (const idx of indices) {
        const cand = raw.questions[idx];
        const tLen = (cand.transcript || '').trim().length;
        const eLen = isDummy(cand.explanationVi) ? 0 : (cand.explanationVi || '').trim().length;
        const score = tLen * 2 + eLen;
        if (score > bestScore) {
          bestScore = score;
          donorIdx = idx;
        }
      }

      const donor = raw.questions[donorIdx];
      const donorTranscript = (donor.transcript || '').trim();
      const donorExp = isDummy(donor.explanationVi) ? '' : (donor.explanationVi || '').trim();
      if (!donorTranscript && !donorExp) continue;

      const cleanContextBlock = stripTrailingEmbeddedQuestions(donorExp || donorTranscript, siblingNums);
      let clusterMutated = false;

      for (const idx of indices) {
        const q = raw.questions[idx];

        // 1. Propagate missing transcript for Listening Parts 3 & 4
        if ((q.part === 3 || q.part === 4) && donorTranscript && (!q.transcript || !q.transcript.trim())) {
          q.transcript = donorTranscript;
          totalTranscriptsPropagated++;
          clusterMutated = true;
          fileMutated = true;
        }

        // 2. Replace dummy explanationVi with cluster-grounded evidence + bilingual context
        if (isDummy(q.explanationVi)) {
          const optObj = Array.isArray(q.options)
            ? q.options.find((o) => o && o.key === q.correctAnswer)
            : null;
          const optText = optObj && optObj.text && optObj.text.trim() ? optObj.text.trim() : '';
          const spans = extractEvidenceSpans(donorExp || donorTranscript, q.questionNumber);
          if (spans.length > 0) totalEvidenceMatched++;

          const header = optText
            ? `Đáp án chính xác là (${q.correctAnswer}): "${optText}".`
            : `Đáp án chính xác là (${q.correctAnswer}).`;

          const evidenceLine =
            spans.length > 0
              ? `${REPAIRED_MARKER}${q.questionNumber} — Cụm câu ${rangeLabel}]: ${spans.map((s) => `"${s}"`).join(' / ')}`
              : `${REPAIRED_MARKER}${q.questionNumber} — Cụm câu ${rangeLabel}]: Đối chiếu mạch thông tin và bản dịch song ngữ của cụm câu ${rangeLabel} dưới đây.`;

          const contextLine = cleanContextBlock
            ? `\n\n[Ngữ cảnh & Bản dịch cụm ${rangeLabel}]:\n${cleanContextBlock}`
            : '';

          q.explanationVi = `${header}\n${evidenceLine}${contextLine}`;
          totalExplanationsRepaired++;
          clusterMutated = true;
          fileMutated = true;
        }
      }

      if (clusterMutated) totalClustersRepaired++;
    }

    if (fileMutated) {
      fs.writeFileSync(fpath, JSON.stringify(raw, null, 2) + '\n', 'utf8');
      totalFiles++;
    }
  }
}

console.log(
  JSON.stringify({
    filesUpdated: totalFiles,
    clustersRepaired: totalClustersRepaired,
    transcriptsPropagated: totalTranscriptsPropagated,
    explanationsRepaired: totalExplanationsRepaired,
    evidenceSpansMatched: totalEvidenceMatched,
  })
);
