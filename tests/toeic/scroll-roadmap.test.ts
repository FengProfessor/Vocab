import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SCROLL_ROADMAP_BEATS,
  TOEIC_AUDIO_ACCENT_SAMPLES,
  TOEIC_CEFR_SUMMARY_ROWS,
  TOEIC_ROADMAP_FAQS,
} from '../../src/data/toeic/scroll-roadmap-beats';

const ROOT = path.resolve(__dirname, '../..');

function readText(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

// SR-01: Exactly 6 beats in proper order
assert.equal(SCROLL_ROADMAP_BEATS.length, 6, 'SR-01: Expected exactly 6 scroll roadmap beats');
assert.deepEqual(
  SCROLL_ROADMAP_BEATS.map((b) => b.id),
  ['intro', 'placement', 'stage0', 'stage1', 'stage2', 'stage3'],
  'SR-01: Beat IDs must follow intro -> placement -> stage0..3'
);

// SR-02: Strictly < 10 words per scrolling beat (<= 9 words combined)
for (const beat of SCROLL_ROADMAP_BEATS) {
  const combined = `${beat.leadBold} ${beat.outcomeMuted}`.trim();
  const wc = countWords(combined);
  assert.ok(
    wc > 0 && wc < 10,
    `SR-02: Beat "${beat.id}" exceeds <10-word budget (${wc} words): "${combined}"`
  );
  assert.ok(beat.drawer.masteryChecks.length >= 3, `SR-02: Beat "${beat.id}" needs >=3 masteryChecks`);
  assert.ok(beat.drawer.resources.length >= 2, `SR-02: Beat "${beat.id}" needs >=2 resources`);
  for (const res of beat.drawer.resources) {
    assert.ok(
      res.href.startsWith('/'),
      `SR-02: Beat "${beat.id}" resource href must be internal path starting with "/": ${res.href}`
    );
  }
}

// SR-03: Audio accents cover US/UK/AU/CA
assert.deepEqual(
  TOEIC_AUDIO_ACCENT_SAMPLES.map((s) => s.accent),
  ['US', 'UK', 'AU', 'CA'],
  'SR-03: Accent samples must cover US, UK, AU, CA'
);

// SR-04: Official ETS CEFR thresholds present
const cefrTotals = TOEIC_CEFR_SUMMARY_ROWS.map((r) => r.totalMin);
for (const req of ['225', '550', '785', '945']) {
  assert.ok(cefrTotals.includes(req), `SR-04: Missing ETS CEFR threshold ${req}`);
}

// SR-05: >= 5 Vietnamese FAQs
assert.ok(TOEIC_ROADMAP_FAQS.length >= 5, `SR-05: Expected >=5 FAQs, got ${TOEIC_ROADMAP_FAQS.length}`);

// SR-06: Showcase client component stays free of server-only imports & mount-time fetches
const showcaseSrc = readText('src/components/toeic/roadmap/ToeicScrollRoadmapShowcase.tsx');
assert.ok(showcaseSrc.includes("'use client'"), 'SR-06: Showcase must be a client component');
assert.ok(
  !showcaseSrc.includes("from 'node:fs'") && !showcaseSrc.includes("from 'fs'") && !showcaseSrc.includes('toeic-placement-engine'),
  'SR-06: Showcase must not import server-only modules'
);
assert.ok(
  !showcaseSrc.includes('fetch('),
  'SR-06: Showcase must make zero fetch() calls on mount'
);

// SR-07: All 3 outer surfaces + dedicated route wired
assert.ok(
  fs.existsSync(path.join(ROOT, 'src/app/toeic/lo-trinh/page.tsx')),
  'SR-07: /toeic/lo-trinh page missing'
);
const toeicPageSrc = readText('src/app/toeic/page.tsx');
assert.ok(
  toeicPageSrc.includes('ToeicScrollRoadmapShowcase') && toeicPageSrc.includes('variant="embedded-toeic"'),
  'SR-07: /toeic must embed ToeicScrollRoadmapShowcase (embedded-toeic)'
);
assert.ok(
  toeicPageSrc.includes('lingo_toeic_outer_roadmap_collapsed_v1'),
  'SR-07: /toeic must persist outer roadmap collapsed preference'
);
const homePageSrc = readText('src/app/page.tsx');
assert.ok(
  homePageSrc.includes('ToeicScrollRoadmapShowcase') &&
    homePageSrc.includes('variant="embedded-home"') &&
    homePageSrc.includes('theme="editorial"'),
  'SR-07: / must embed ToeicScrollRoadmapShowcase with editorial theme'
);
const landingSrc = readText('src/components/landing/refero/ReferoLandingMaster.tsx');
const heroIdx = landingSrc.indexOf('<ReferoHero />');
const scrollIdx = landingSrc.indexOf('<ToeicScrollRoadmapShowcase');
const firstCvIdx = landingSrc.indexOf('<div className="cv-auto">');
assert.ok(heroIdx > 0 && scrollIdx > heroIdx && scrollIdx < firstCvIdx, 'SR-07: /landing showcase must sit right after ReferoHero and outside .cv-auto');

// SR-08: Cosmetic & live-audit regression guards
const placementClientSrc = readText('src/components/toeic/placement/ToeicPlacementClient.tsx');
assert.ok(
  placementClientSrc.includes('</strong>&nbsp;kết hợp'),
  'SR-08: Non-breaking space required between </strong> and "kết hợp" in ToeicPlacementClient.tsx'
);
assert.ok(
  placementClientSrc.includes('dedupeExplanationWithTranscript'),
  'SR-08: Part 1-2 review card must deduplicate transcript from explanationVi'
);
assert.ok(
  showcaseSrc.includes('top-[65px]') && showcaseSrc.includes('aria-pressed={checked}'),
  'SR-08: Mobile rail offset for /landing (top-[65px]) and aria-pressed on drawer checks required'
);
assert.ok(
  toeicPageSrc.includes('roadmapCollapsePref') && toeicPageSrc.includes("saved === '0'"),
  'SR-08: /toeic roadmap collapse preference must persist explicit expanded ("0") state'
);
const roadmap4Src = readText('src/components/toeic/learn/ToeicFourSkillsExpeditionRoadmap.tsx');
assert.ok(
  roadmap4Src.includes('!isLrOnly && ` · ${activeStageStat.doneSpk}/${activeStageStat.totalSpk} ngày nói`'),
  'SR-08: Hide "0/0 ngày nói" when isLrOnly in ToeicFourSkillsExpeditionRoadmap.tsx'
);

console.log(
  `PASS: scroll-roadmap.test.ts (8/8 checks · beats=${SCROLL_ROADMAP_BEATS.length} · maxWords=${Math.max(
    ...SCROLL_ROADMAP_BEATS.map((b) => countWords(`${b.leadBold} ${b.outcomeMuted}`))
  )} · faqs=${TOEIC_ROADMAP_FAQS.length})`
);
