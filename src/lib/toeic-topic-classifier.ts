import type { ToeicPart, ToeicUnifiedQuestion } from '@/types/toeic';
import {
  isValidEtsDomain,
  isValidTopicSlug,
  type ToeicBusinessDomain,
  type ToeicTopicSlug,
} from './toeic-practice-types';

export interface QuestionTopicClassification {
  primaryTopic: ToeicTopicSlug;
  topicSlugs: ToeicTopicSlug[];
  primaryDomain: ToeicBusinessDomain;
  secondaryDomains: ToeicBusinessDomain[];
}

const HTML_RE = /<[^>]+>/g;
const WS_RE = /\s+/g;

function cleanText(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(HTML_RE, ' ').replace(/&nbsp;/gi, ' ').replace(WS_RE, ' ').trim();
}

function cleanOpt(raw?: string | null): string {
  return cleanText(raw).replace(/^\s*\(?[A-Da-d]\)?[.:)\-]\s*/, '').trim();
}

const IRREGULAR_STEMS: Record<string, string> = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be', be: 'be',
  has: 'have', have: 'have', had: 'have', having: 'have',
  does: 'do', do: 'do', did: 'do', done: 'do', doing: 'do',
  goes: 'go', went: 'go', gone: 'go', going: 'go',
  makes: 'make', made: 'make', making: 'make',
  takes: 'take', took: 'take', taken: 'take', taking: 'take',
  gives: 'give', gave: 'give', given: 'give', giving: 'give',
  writes: 'write', wrote: 'write', written: 'write', writing: 'write',
  begins: 'begin', began: 'begin', begun: 'begin', beginning: 'begin',
  chooses: 'choose', chose: 'choose', chosen: 'choose', choosing: 'choose',
  speaks: 'speak', spoke: 'speak', spoken: 'speak', speaking: 'speak',
  builds: 'build', built: 'build', building: 'build',
  sends: 'send', sent: 'send', sending: 'send',
  holds: 'hold', held: 'hold', holding: 'hold',
  leads: 'lead', led: 'lead', leading: 'lead',
  meets: 'meet', met: 'meet', meeting: 'meet',
  pays: 'pay', paid: 'pay', paying: 'pay',
  runs: 'run', ran: 'run', running: 'run',
  sells: 'sell', sold: 'sell', selling: 'sell',
  rises: 'rise', rose: 'risen', risen: 'rise', rising: 'rise',
};

const AUX_SET = new Set([
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'has', 'have', 'had', 'will', 'would', 'shall', 'should',
  'can', 'could', 'may', 'might', 'must', 'to', 'not', 'already',
]);

const SUFFIXES = [
  'ization', 'ational', 'iveness', 'ibility', 'ability', 'fulness', 'lessness',
  'ication', 'ment', 'tion', 'sion', 'ation', 'ition', 'ence', 'ance', 'ency',
  'ness', 'ship', 'able', 'ible', 'ical', 'eous', 'ious', 'itive', 'ative',
  'ally', 'less', 'ity', 'ive', 'ous', 'ial', 'ing', 'ion', 'ate', 'ize',
  'ify', 'ary', 'ory', 'ent', 'ant', 'ful', 'est', 'ist', 'ure', 'al', 'ic',
  'ly', 'ed', 'er', 'or', 'en', 'es', 's',
];

function stemWord(word: string): string {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return '';
  if (IRREGULAR_STEMS[w]) return IRREGULAR_STEMS[w];
  let cur = w;
  for (let pass = 0; pass < 2; pass++) {
    let hit = false;
    for (const suf of SUFFIXES) {
      if (cur.endsWith(suf) && cur.length - suf.length >= 3) {
        cur = cur.slice(0, -suf.length);
        if (cur.endsWith('i') && cur.length >= 3) cur = cur.slice(0, -1) + 'y';
        else if (
          cur.length >= 3 &&
          cur[cur.length - 1] === cur[cur.length - 2] &&
          /[bdfglmnprstz]/.test(cur[cur.length - 1])
        ) {
          cur = cur.slice(0, -1);
        }
        hit = true;
        break;
      }
    }
    if (!hit) break;
  }
  return cur;
}

const PREP_CONJ_SET = new Set([
  'despite', 'in spite of', 'although', 'even though', 'though', 'much as',
  'while', 'whereas', 'during', 'throughout', 'because', 'because of',
  'due to', 'owing to', 'since', 'unless', 'until', 'once', 'whether', 'if',
  'so that', 'in order to', 'in case', 'in case of', 'prior to', 'following',
  'regardless of', 'instead of', 'rather than', 'as soon as', 'as long as',
  'now that', 'without', 'within',
]);

const RELATIVE_SET = new Set([
  'who', 'whom', 'whose', 'which', 'that', 'where', 'when', 'what', 'whoever', 'whichever',
]);

const REFLEXIVE_PRONOUN_SET = new Set([
  'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'yourselves', 'themselves',
  'he', 'him', 'his', 'she', 'her', 'hers', 'they', 'them', 'their', 'theirs', 'we', 'us', 'our', 'ours',
]);

const POLYSEMY_SET = new Set([
  'address', 'addresses', 'addressed',
  'table', 'tables', 'tabled',
  'second', 'seconds', 'seconded',
  'yield', 'yields', 'yielded',
  'observe', 'observes', 'observed',
  'accommodate', 'accommodates', 'accommodated',
  'bear', 'bears', 'bore', 'borne',
  'entertain', 'entertains', 'entertained',
  'subject', 'fine', 'reserve', 'figure',
]);

const C1_QUASI_PREP_RE = /\b(barring|notwithstanding|given|provided that|assuming that|concerning|regarding|pending|no sooner|the higher|the more)\b/i;
const SUBJUNCTIVE_RE = /\b(imperative|essential|vital|crucial|mandatory|necessary|insist|insisted|recommend|recommended|request|requested|suggest|suggested|stipulate|stipulates|stipulated|propose|proposed|demand|demanded)\s+that\b/i;
const INVERSION_OPTION_SET = new Set(['should', 'were', 'had']);
const ADVERBIAL_ELLIPSIS_RE = /\b(although|while|when|if|unless|once)\s+[-_]{3,}/i;
const TO_GERUND_RE = /\b(committed to|look(?:s|ed|ing)? forward to|object(?:s|ed|ing)? to|prior to|in addition to|accustomed to|dedicated to|devoted to|contribute(?:s|d)? to)\s+[-_]{3,}/i;
const INTRANSITIVE_TRAP_RE = /\b(occur|occurred|occurs|expire|expired|expires|arise|arose|consist|consists|deteriorate)\b/i;

const P1_BEING_RE = /\b(?:is|are)\s+being\s+[a-z]+(?:ed|en|t|wn|ne)\b|\b(?:has|have)\s+been\s+[a-z]+(?:ed|en|t|wn|ne)\b|\b(?:lined up|stacked|parked in a row|arranged on|mounted on|displayed on|unoccupied|empty)\b/i;
const P2_INDIRECT_RE = /\b(haven't decided|not sure|let me check|i'll check|check with|ask (?:ms|mr|mrs|dr)|it depends|out of the office|just got back|been postponed|that's up to|i don't know|no idea)\b/i;
const P3_THREE_SPEAKER_RE = /(?:\b(?:M1|M2|M3|W1|W2|W3)\s*:|\b(?:Man|Woman)\s*[12]\s*:|\bSpeaker\s*3\b)/i;
const P34_IMPLIED_RE = /\b(?:mean when (?:he|she|they|the man|the woman|the speaker) (?:says?|writes?)|imply|implies)\b/i;
const P34_GRAPHIC_RE = /\b(?:look at the graphic|refer to the (?:graphic|chart|table|map|schedule|diagram|floor plan|menu|invoice|list))\b/i;
const UK_AU_ACCENT_RE = /\b(timetable|lorry|lorries|chemist|petrol|fortnight|cinema|postcode|lift|car park|underground|queue|holiday|autumn|enquiry|return ticket|programme|catalogue|theatre|schedule|advertisement|brochure|privacy|laboratory|garage)\b/i;

const P7_CHAT_RE = /\b(online chat|text-?message chain|chat discussion|group message|slack|microsoft teams)\b|\[\d{1,2}:\d{2}\s*[AP]\.?M\.?\]|\(\d{1,2}:\d{2}\s*[AP]\.?M\.?\)\s*:/i;
const P7_INSERTION_RE = /\bpositions marked\s*\[1\]|following sentence best belong|\[\s*1\s*\][\s\S]{10,}\[\s*2\s*\][\s\S]{10,}\[\s*3\s*\][\s\S]{10,}\[\s*4\s*\]/i;
const P7_INFERENCE_RE = /\b(NOT\b|TRUE\b|except\b|inferred|imply|implies|most likely|paraphrase|suggest(?:ed|s)? about)\b/;
const P7_TABLE_SCAN_RE = /(?:\*\s+[A-Z]|Code\s*\|.*Room|Schedule|Directory|Invoice No\.| Price | Rate | Fee )/i;
const P7_EMAIL_MEMO_RE = /\b(From:|To:|Subject:|Dear\s+|MEMORANDUM|MEMO:|Sincerely,|Best regards,)\b/i;

const DOMAIN_PATTERNS: Array<{ domain: ToeicBusinessDomain; strong: RegExp; medium: RegExp }> = [
  { domain: 'corporate-development', strong: /\b(merger|acquisition|acquire|joint venture|strategic alliance|subsidiary|antitrust|market share|r&d|prototype)\b/i, medium: /\b(expand|expansion|board of directors|shareholder|consortium)\b/i },
  { domain: 'dining-out', strong: /\b(restaurant|bistro|banquet|catering|cater|menu|appetizer|entree|entr[eé]e|risotto|chef|bakery|gluten-free)\b/i, medium: /\b(lunch|dinner|kitchen|meal|beverage|dining|waiter)\b/i },
  { domain: 'entertainment', strong: /\b(museum|gallery|curator|concert|theater|theatre|festival|exhibition|symphony|auditorium|film|cinema)\b/i, medium: /\b(ticket|performer|tour|stage|audience|wristband)\b/i },
  { domain: 'finance-budgeting', strong: /\b(budget|audit|auditor|dividend|municipal bond|revenue|reimbursement|rebate|balance sheet|wire transfer|fiscal|payroll)\b/i, medium: /\b(invoice|billing|tax|profit|margin|remit|credit|cost)\b/i },
  { domain: 'health', strong: /\b(hospital|clinic|physician|dentist|dental|pharmacy|chemist|prescription|laboratory|clinical|medical|goggles|patient)\b/i, medium: /\b(health|safety|wellness|sanitation|vaccine|checkup)\b/i },
  { domain: 'corporate-property', strong: /\b(lease|landlord|tenant|sublet|renovation|remodel|hvac|elevator|lift|parking garage|workstation|building [ab]|zoning)\b/i, medium: /\b(lobby|atrium|floor|facilities|keycard|maintenance)\b/i },
  { domain: 'manufacturing', strong: /\b(assembly line|factory|plant|warehouse|quality-control|machinery|packaging bay|stepper motor|turbine|cleanroom|valve|recall)\b/i, medium: /\b(defect|batch|shift|component|pallet|forklift|sensor)\b/i },
  { domain: 'offices', strong: /\b(conference room|photocopier|projector|agenda|bylaws|motion|handout|memo|memorandum|reception desk|filing cabinet)\b/i, medium: /\b(desk|slide deck|calendar invite|briefing|colleague|warden)\b/i },
  { domain: 'personnel', strong: /\b(human resources|people operations|recruit|resume|résumé|applicant|candidate|performance appraisal|performance review|tuition|stipend|onboarding)\b/i, medium: /\b(employee|supervisor|hiring|salary|compensation|vacation|resign)\b/i },
  { domain: 'purchasing', strong: /\b(procurement|purchase order|vendor|supplier|freight|bill of lading|customs|tariff|wholesale|bulk discount|shipment)\b/i, medium: /\b(delivery|courier|order|warranty|inventory|container)\b/i },
  { domain: 'technical-areas', strong: /\b(software|cloud|server|firmware|api|encryption|tls|cybersecurity|database|sql|python|dns|vpn|patch|hotfix)\b/i, medium: /\b(network|laptop|portal|diagnostic|telemetry|platform)\b/i },
  { domain: 'travel', strong: /\b(flight|airline|airport|boarding gate|terminal|itinerary|disembark|shuttle|baggage|carry-on|hotel|concierge|expressway)\b/i, medium: /\b(passenger|depart|arrival|commuter|trip|route)\b/i },
  { domain: 'general-business', strong: /\b(contract|agreement|compliance|policy|amendment|licensing|client|negotiation|charter)\b/i, medium: /\b(company|corporate|business|operations|service)\b/i },
];

function classifyDomains(text: string, explicitDomain?: string): {
  primaryDomain: ToeicBusinessDomain;
  secondaryDomains: ToeicBusinessDomain[];
} {
  const scored: Array<{ domain: ToeicBusinessDomain; score: number }> = [];
  for (const rule of DOMAIN_PATTERNS) {
    let s = 0;
    const strongHits = text.match(new RegExp(rule.strong.source, 'gi'));
    const medHits = text.match(new RegExp(rule.medium.source, 'gi'));
    if (strongHits) s += strongHits.length * 3;
    if (medHits) s += medHits.length * 1;
    if (s > 0) scored.push({ domain: rule.domain, score: s });
  }
  scored.sort((a, b) => b.score - a.score);

  if (isValidEtsDomain(explicitDomain)) {
    const secondaries = scored
      .map((x) => x.domain)
      .filter((d) => d !== explicitDomain)
      .slice(0, 2);
    return { primaryDomain: explicitDomain, secondaryDomains: secondaries };
  }

  const primary = scored[0]?.score >= 2 ? scored[0].domain : 'general-business';
  const secondaries = scored
    .slice(1)
    .filter((x) => x.score >= 2 && x.domain !== primary)
    .slice(0, 2)
    .map((x) => x.domain);

  return { primaryDomain: primary, secondaryDomains: secondaries };
}

function classifyPart5Grammar(prompt: string, opts: string[]): ToeicTopicSlug[] {
  const topics: ToeicTopicSlug[] = [];
  const lowerOpts = opts.map((o) => o.toLowerCase());

  // 1. Inversion, Subjunctive & Ellipsis (G07)
  if (
    SUBJUNCTIVE_RE.test(prompt) ||
    (lowerOpts.filter((o) => INVERSION_OPTION_SET.has(o)).length >= 2 && /^[-_\s]*[-_]{3,}/.test(prompt)) ||
    (ADVERBIAL_ELLIPSIS_RE.test(prompt) && lowerOpts.some((o) => o.endsWith('ing')) && lowerOpts.some((o) => o.endsWith('ed')))
  ) {
    topics.push('inversion-subjunctive');
  }

  // 2. C1 Participle & Quasi-Prepositions (G08)
  if (lowerOpts.some((o) => C1_QUASI_PREP_RE.test(o))) {
    topics.push('c1-participle-preps');
  }

  // 3. Prepositions vs Clause Conjunctions (G03)
  if (lowerOpts.filter((o) => PREP_CONJ_SET.has(o)).length >= 2) {
    topics.push('prep-conjunctions');
  }

  // 4. Relative Pronouns & Reduced Participle Clauses (G04)
  if (
    lowerOpts.filter((o) => RELATIVE_SET.has(o)).length >= 2 ||
    lowerOpts.some((o) => o.startsWith('having '))
  ) {
    topics.push('participles-relatives');
  }

  // 5. Passive Voice, Intransitive Traps & Gerund/Infinitive (G05)
  if (
    TO_GERUND_RE.test(prompt) ||
    lowerOpts.some((o) => INTRANSITIVE_TRAP_RE.test(o)) ||
    (lowerOpts.some((o) => /^be\s+\w+(?:ed|en|t)$/.test(o)) && lowerOpts.some((o) => !o.includes(' ')))
  ) {
    topics.push('passive-gerund-inf');
  }

  // 6. Tenses, S-V Agreement & Pronouns (G02)
  const headStems = new Set(
    lowerOpts
      .map((o) =>
        o
          .split(/\s+/)
          .filter((w) => !AUX_SET.has(w))
          .map(stemWord)
          .find(Boolean) || ''
      )
      .filter(Boolean)
  );
  const hasMultiWordAux = lowerOpts.some((o) => /^(has|have|had|will|is|are|was|were)\s+/.test(o));
  const isBeHaveSet = lowerOpts.filter((o) => AUX_SET.has(o)).length >= 3;
  const isPronounSet = lowerOpts.filter((o) => REFLEXIVE_PRONOUN_SET.has(o)).length >= 3;

  if (isPronounSet || isBeHaveSet || (headStems.size === 1 && hasMultiWordAux)) {
    topics.push('tenses-sv-agreement');
  }

  // 7. Parts of Speech / Word Formation (G01, G12)
  const singleWordOpts = lowerOpts.filter((o) => o.length > 0 && !o.includes(' '));
  if (singleWordOpts.length >= 3) {
    const stems = singleWordOpts.map(stemWord).filter((s) => s.length >= 3);
    const counts = new Map<string, number>();
    for (const s of stems) counts.set(s, (counts.get(s) || 0) + 1);
    const maxShared = Math.max(0, ...counts.values());
    const prefix4 = singleWordOpts[0]?.slice(0, 4) || '';
    const sharedPrefix =
      prefix4.length === 4 ? singleWordOpts.filter((w) => w.startsWith(prefix4)).length : 0;

    if (maxShared >= 3 || sharedPrefix >= 3) {
      const isPureVerbInflection =
        !singleWordOpts.some((w) => /(tion|sion|ment|ity|ness|ance|ence|ive|ous|al|ic|ly|able|ible)$/.test(w));
      if (isPureVerbInflection && !topics.includes('participles-relatives')) {
        if (!topics.includes('tenses-sv-agreement')) topics.push('tenses-sv-agreement');
      } else {
        topics.push('pos-word-form');
      }
    }
  }

  // 8. C1 Polysemy (G09)
  if (lowerOpts.some((o) => POLYSEMY_SET.has(o))) {
    topics.push('c1-polysemy');
  }

  // 9. Executive Collocations & Near-Synonyms Fallback (G10)
  if (topics.length === 0) {
    topics.push('executive-collocations');
  }

  return topics;
}

const classificationCache = new Map<string, QuestionTopicClassification>();

export function classifyToeicQuestionTopics(q: ToeicUnifiedQuestion): QuestionTopicClassification {
  const cached = classificationCache.get(q.id);
  if (cached) return cached;

  const prompt = cleanText(q.prompt);
  const passage = cleanText(q.passage);
  const transcript = cleanText(q.transcript);
  const opts = (q.options || []).map((o) => cleanOpt(o.text));
  const fullCorpus = `${prompt} ${opts.join(' ')} ${passage} ${transcript}`;

  const explicitTopic = (q as { topicSlug?: string }).topicSlug;
  const explicitDomain = (q as { etsDomain?: string }).etsDomain;
  const { primaryDomain, secondaryDomains } = classifyDomains(fullCorpus, explicitDomain);

  const topics: ToeicTopicSlug[] = [];
  if (isValidTopicSlug(explicitTopic)) {
    topics.push(explicitTopic);
  }

  const part: ToeicPart = q.part;

  if (part === 1) {
    if (P1_BEING_RE.test(`${transcript} ${opts.join(' ')} ${q.explanationVi || ''}`)) {
      if (!topics.includes('p1-passive-being')) topics.push('p1-passive-being');
    }
    if (!topics.includes('p1-people-action') && topics.length === 0) {
      topics.push('p1-people-action');
    }
  } else if (part === 2) {
    if (P2_INDIRECT_RE.test(`${transcript} ${opts.join(' ')}`)) {
      if (!topics.includes('p2-indirect-pragmatic')) topics.push('p2-indirect-pragmatic');
    }
    if (!topics.includes('p2-direct-traps')) {
      topics.push('p2-direct-traps');
    }
  } else if (part === 3 || part === 4) {
    const hasGraphic = Boolean(q.imageUrl) || P34_GRAPHIC_RE.test(`${prompt} ${transcript}`);
    if (hasGraphic && !topics.includes('p34-graphic')) {
      topics.push('p34-graphic');
    }
    if (part === 3) {
      if (P3_THREE_SPEAKER_RE.test(transcript) || P34_IMPLIED_RE.test(prompt)) {
        if (!topics.includes('p3-three-speaker-implied')) topics.push('p3-three-speaker-implied');
      }
      if (!topics.includes('p3-conversations')) topics.push('p3-conversations');
    } else {
      if (!topics.includes('p4-talks')) topics.push('p4-talks');
    }
  } else if (part === 5) {
    for (const t of classifyPart5Grammar(prompt, opts)) {
      if (!topics.includes(t)) topics.push(t);
    }
  } else if (part === 6) {
    if (!topics.includes('part6-cohesion')) topics.push('part6-cohesion');
    for (const t of classifyPart5Grammar(prompt, opts)) {
      if (!topics.includes(t)) topics.push(t);
    }
  } else if (part === 7) {
    const rawPassage = q.passage || '';
    const docSeparators = (rawPassage.match(/(?:^|\n)\s*---\s*(?:\n|$)|\[DOCUMENT\s+[23]/gi) || []).length;
    if (P7_CHAT_RE.test(`${rawPassage} ${q.explanationVi || ''}`)) {
      if (!topics.includes('p7-chat-chains')) topics.push('p7-chat-chains');
    }
    if (P7_INSERTION_RE.test(`${prompt} ${rawPassage}`)) {
      if (!topics.includes('p7-sentence-insertion')) topics.push('p7-sentence-insertion');
    }
    if (docSeparators >= 2 || /\b1(8[6-9]|9\d|200)\b/.test(String(q.questionNumber))) {
      if (!topics.includes('p7-triple-passage')) topics.push('p7-triple-passage');
    } else if (docSeparators === 1 || /\b1(7[6-9]|8[0-5])\b/.test(String(q.questionNumber))) {
      if (!topics.includes('p7-double-passage')) topics.push('p7-double-passage');
    }
    if (P7_INFERENCE_RE.test(prompt)) {
      if (!topics.includes('p7-inference-not-true')) topics.push('p7-inference-not-true');
    }
    if (P7_TABLE_SCAN_RE.test(rawPassage)) {
      if (!topics.includes('p7-skim-scan')) topics.push('p7-skim-scan');
    }
    if (P7_EMAIL_MEMO_RE.test(rawPassage) || topics.length === 0) {
      if (!topics.includes('p7-correspondence')) topics.push('p7-correspondence');
    }
  }

  if (part <= 4 && UK_AU_ACCENT_RE.test(fullCorpus)) {
    if (!topics.includes('multi-accent-phonetics')) topics.push('multi-accent-phonetics');
  }

  const primaryTopic: ToeicTopicSlug = topics[0] || 'pos-word-form';
  const result: QuestionTopicClassification = {
    primaryTopic,
    topicSlugs: topics,
    primaryDomain,
    secondaryDomains,
  };

  classificationCache.set(q.id, result);
  return result;
}
