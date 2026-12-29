/**
 * Real-User Truth & Mature Cohort Retention Engine (Asia/Ho_Chi_Minh, UTC+7).
 *
 * Pure, zero-dependency module separating genuine student study activity from:
 * 1) Synthetic / test / bot / teacher / admin accounts,
 * 2) Zero-action signups (previously inflated as "active" during first 7 days),
 * 3) Passive word assignments/imports with zero actual study completions.
 */

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Ho_Chi_Minh (UTC+7, no DST)
export const DAY_MS = 86_400_000;

export type ExcludeReason = 'admin' | 'teacher' | 'test_email';
export type LearnerChannel = 'classroom_group' | 'direct';
export type TruthSegmentFilter =
  | ''
  | 'unactivated_zero'
  | 'saved_words_never_studied'
  | 'studied_today_vn'
  | 'studied_last_7d'
  | 'at_risk_due_backlog';

export interface AccountIdentity {
  email: string | null | undefined;
  fullName?: string | null;
  role?: string | null;
}

export interface AccountAuthenticity {
  isRealLearner: boolean;
  excludeReason: ExcludeReason | null;
}

export interface CrmCustomerTruthInput {
  id: string;
  email: string | null | undefined;
  fullName?: string | null;
  role?: string | null;
  createdAt: string;
  source?: string | null;

  // Passive word storage (NOT study completion)
  wordCount: number;
  lastWordAt?: string | null;

  // Genuine study completion signals
  learnedCount: number;
  reviewTotal: number;
  lapsesTotal?: number;
  lastReviewedAt?: string | null;
  dueCount: number;

  quizCount: number;
  lastQuizAt?: string | null;

  grammarCount: number;
  lastGrammarAt?: string | null;

  readingCount: number;
  lastReadingAt?: string | null;
  readingLibraryCount?: number;
  lastReadingLibraryAt?: string | null;

  toeicCount: number;
  toeicCorrectCount?: number;
  lastToeicAt?: string | null;

  assessmentCount: number;
  lastAssessmentAt?: string | null;

  vocabPackCount: number;
  lastVocabPackAt?: string | null;

  arenaCount?: number;
  lastArenaAt?: string | null;
  telemetryCompleteCount?: number;
  lastTelemetryCompleteAt?: string | null;

  currentStreak?: number;
  lastStreakAt?: string | null;
  trueLastActive?: string | null;
}

export interface CustomerTruthAnnotation {
  isRealLearner: boolean;
  excludeReason: ExcludeReason | null;
  channel: LearnerChannel;
  lastStudyAt: string | null;
  lastStudyMs: number | null;
  lastStudyVNDate: string | null;
  createdVNDate: string | null;
  totalStudyActions: number;
  isActivated: boolean;
  isSavedWordsNeverStudied: boolean;
  isUnactivatedZero: boolean;
  studiedTodayVN: boolean;
  reviewedSrsTodayVN: boolean;
  studiedLast7d: boolean;
  studiedLast30d: boolean;
  daysSinceLastStudy: number | null;
  isAtRiskWithDueBacklog: boolean;
}

export interface RetentionCohortStats {
  totalRealLearners: number;
  activatedLearners: number;
  activationRatePct: number;
  d1EligibleCount: number;
  d1ReturnedCount: number;
  d1ReturnedRatePct: number;
  d7EligibleCount: number;
  d7RetainedCount: number;
  d7RetainedRatePct: number;
  d7ActiveLast7dCount: number;
  d7ActiveLast7dRatePct: number;
}

export interface RealUserTruthReport {
  asOfIso: string;
  todayVNDate: string;
  timezone: 'Asia/Ho_Chi_Minh';
  realLearnersTotal: number;
  excludedInternalOrTestCount: number;
  excludedBreakdown: {
    testOrBot: number;
    teachersAndAdmins: number;
  };
  activationFunnel: {
    signedUpZeroWordsZeroStudy: number;
    savedWordsNeverStudied: number;
    activatedLearners: number;
    activationRatePct: number;
  };
  currentActivityTruth: {
    studiedTodayVN: number;
    reviewedSrsTodayVN: number;
    studiedLast7d: number;
    studiedLast30d: number;
    atRiskWithDueBacklog: number;
  };
  matureCohortRetention: {
    d1Plus: {
      cutoffVNDate: string;
      denominator: number;
      numerator: number;
      ratePct: number;
    };
    d7Plus: {
      cutoffVNDate: string;
      denominator: number;
      retainedNumerator: number;
      retainedRatePct: number;
      activeInLast7dNumerator: number;
      activeInLast7dRatePct: number;
    };
  };
  channelComparison: {
    classroomGroup: RetentionCohortStats;
    directSelfServe: RetentionCohortStats;
  };
}

export function parseSafeMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/** Converts epoch ms -> "YYYY-MM-DD" in Asia/Ho_Chi_Minh (UTC+7). */
export function toVNDateString(ms: number): string {
  const shifted = new Date(ms + VN_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Shifts a "YYYY-MM-DD" date string by integer calendar days (DST-free). */
export function shiftVNDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const baseUtcMs = Date.UTC(y, m - 1, d);
  const next = new Date(baseUtcMs + deltaDays * DAY_MS);
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

const TEST_DOMAIN_RE =
  /@(?:lingopro\.test|example\.(?:com|org|net)|test\.local|mailinator\.com)$|\.(?:test|local|invalid)$/;

// Strict delimiter-bounded token match: matches "test_1@", "onboarding-test@", "smoke-test@", "e2e-bot@", "nam+test@"
// Does NOT match "latest.news@", "attest@", "contest@", "nam+contest@", "protester@", "greatest@"
const TEST_LOCAL_PREFIX_RE =
  /(?:^|[._+-])(?:e2e\d*|test\d*|qa\d*|seed|bot|demo|smoke|staging|autolearn)(?:[._+-]|$)/;

// Strict plus-alias tag boundary: matches "nam+test@gmail.com", "nam+e2e-2@gmail.com"
// Does NOT match "nam+contest@gmail.com"
const TEST_PLUS_TAG_RE = /\+(?:test|e2e|qa|bot|seed|smoke|staging)(?:[._+-]|$)/;

const AUTOLEARN_TOKEN_RE =
  /(?:^|[^a-z0-9])autolearn(?:$|[^a-z0-9])|(?:^|\s)(?:học viên thử nghiệm|hoc vien thu nghiem)(?:\s|$)/;

export function classifyAccountAuthenticity(
  identity: AccountIdentity,
  adminEmailsSet: ReadonlySet<string>,
): AccountAuthenticity {
  const email = (identity.email ?? '').trim().toLowerCase();
  const fullName = (identity.fullName ?? '').trim().toLowerCase();
  const role = (identity.role ?? '').trim().toLowerCase();

  if (role === 'admin' || (email !== '' && adminEmailsSet.has(email))) {
    return { isRealLearner: false, excludeReason: 'admin' };
  }

  if (role === 'teacher') {
    return { isRealLearner: false, excludeReason: 'teacher' };
  }

  if (email !== '') {
    if (TEST_DOMAIN_RE.test(email)) {
      return { isRealLearner: false, excludeReason: 'test_email' };
    }
    const atIdx = email.indexOf('@');
    const localPart = atIdx >= 0 ? email.slice(0, atIdx) : email;
    if (
      TEST_LOCAL_PREFIX_RE.test(localPart) ||
      TEST_PLUS_TAG_RE.test(localPart) ||
      AUTOLEARN_TOKEN_RE.test(localPart)
    ) {
      return { isRealLearner: false, excludeReason: 'test_email' };
    }
  }

  if (fullName !== '' && AUTOLEARN_TOKEN_RE.test(fullName)) {
    return { isRealLearner: false, excludeReason: 'test_email' };
  }

  return { isRealLearner: true, excludeReason: null };
}

export function computeRealLearningLastActive(customer: CrmCustomerTruthInput): {
  lastStudyAt: string | null;
  lastStudyMs: number | null;
} {
  const candidates: Array<string | null | undefined> = [
    customer.lastReviewedAt,
    customer.lastQuizAt,
    customer.lastGrammarAt,
    customer.lastReadingAt,
    customer.lastReadingLibraryAt,
    customer.lastToeicAt,
    customer.lastAssessmentAt,
    customer.lastVocabPackAt,
    customer.lastArenaAt,
    customer.lastTelemetryCompleteAt,
  ];

  let bestMs: number | null = null;
  let bestIso: string | null = null;

  for (const raw of candidates) {
    const ms = parseSafeMs(raw);
    if (ms !== null && (bestMs === null || ms > bestMs)) {
      bestMs = ms;
      bestIso = new Date(ms).toISOString();
    }
  }

  return { lastStudyAt: bestIso, lastStudyMs: bestMs };
}

export function resolveLearnerChannel(source: string | null | undefined): LearnerChannel {
  const s = (source ?? '').trim().toLowerCase();
  if (s === 'classroom' || s === 'group_owner' || s === 'group_member') {
    return 'classroom_group';
  }
  return 'direct';
}

function computeCohortStats(
  rows: CustomerTruthAnnotation[],
  todayVNDate: string,
  nowMs: number,
): RetentionCohortStats {
  const d1Cutoff = shiftVNDate(todayVNDate, -2);
  const d7Cutoff = shiftVNDate(todayVNDate, -7);
  const last7dFloorMs = nowMs - 7 * DAY_MS;

  let activatedLearners = 0;
  let d1Eligible = 0;
  let d1Returned = 0;
  let d7Eligible = 0;
  let d7Retained = 0;
  let d7ActiveLast7d = 0;

  for (const r of rows) {
    if (r.isActivated) activatedLearners += 1;

    if (r.createdVNDate !== null && r.createdVNDate <= d1Cutoff) {
      d1Eligible += 1;
      if (r.lastStudyVNDate !== null && r.lastStudyVNDate > r.createdVNDate) {
        d1Returned += 1;
      }
    }

    if (r.createdVNDate !== null && r.createdVNDate <= d7Cutoff) {
      d7Eligible += 1;
      const d7TargetDate = shiftVNDate(r.createdVNDate, 7);
      if (r.lastStudyVNDate !== null && r.lastStudyVNDate >= d7TargetDate) {
        d7Retained += 1;
      }
      if (r.lastStudyMs !== null && r.lastStudyMs >= last7dFloorMs) {
        d7ActiveLast7d += 1;
      }
    }
  }

  return {
    totalRealLearners: rows.length,
    activatedLearners,
    activationRatePct: pct(activatedLearners, rows.length),
    d1EligibleCount: d1Eligible,
    d1ReturnedCount: d1Returned,
    d1ReturnedRatePct: pct(d1Returned, d1Eligible),
    d7EligibleCount: d7Eligible,
    d7RetainedCount: d7Retained,
    d7RetainedRatePct: pct(d7Retained, d7Eligible),
    d7ActiveLast7dCount: d7ActiveLast7d,
    d7ActiveLast7dRatePct: pct(d7ActiveLast7d, d7Eligible),
  };
}

export function annotateCustomerTruth(
  customer: CrmCustomerTruthInput,
  adminEmailsSet: ReadonlySet<string>,
  nowMs: number,
): CustomerTruthAnnotation {
  const todayVNDate = toVNDateString(nowMs);
  const auth = classifyAccountAuthenticity(
    { email: customer.email, fullName: customer.fullName, role: customer.role },
    adminEmailsSet,
  );
  const { lastStudyAt, lastStudyMs } = computeRealLearningLastActive(customer);
  const createdMs = parseSafeMs(customer.createdAt);
  const createdVNDate = createdMs !== null ? toVNDateString(createdMs) : null;
  const lastStudyVNDate = lastStudyMs !== null ? toVNDateString(lastStudyMs) : null;

  const totalStudyActions =
    (customer.learnedCount || 0) +
    (customer.reviewTotal || 0) +
    (customer.quizCount || 0) +
    (customer.grammarCount || 0) +
    (customer.readingCount || 0) +
    (customer.readingLibraryCount || 0) +
    (customer.toeicCount || 0) +
    (customer.assessmentCount || 0) +
    (customer.vocabPackCount || 0) +
    (customer.arenaCount || 0) +
    (customer.telemetryCompleteCount || 0);

  const isActivated = totalStudyActions > 0 || lastStudyMs !== null;
  const wordCount = customer.wordCount || 0;
  const isSavedWordsNeverStudied = !isActivated && wordCount > 0;
  const isUnactivatedZero = !isActivated && wordCount === 0;

  const lastReviewedMs = parseSafeMs(customer.lastReviewedAt);
  const reviewedSrsTodayVN =
    lastReviewedMs !== null && toVNDateString(lastReviewedMs) === todayVNDate;
  const studiedTodayVN = lastStudyVNDate === todayVNDate;
  const studiedLast7d = lastStudyMs !== null && lastStudyMs >= nowMs - 7 * DAY_MS;
  const studiedLast30d = lastStudyMs !== null && lastStudyMs >= nowMs - 30 * DAY_MS;

  const daysSinceLastStudy =
    lastStudyMs !== null ? Math.max(0, Math.floor((nowMs - lastStudyMs) / DAY_MS)) : null;

  const isAtRiskWithDueBacklog =
    isActivated &&
    (customer.dueCount || 0) > 0 &&
    daysSinceLastStudy !== null &&
    daysSinceLastStudy >= 3;

  return {
    isRealLearner: auth.isRealLearner,
    excludeReason: auth.excludeReason,
    channel: resolveLearnerChannel(customer.source),
    lastStudyAt,
    lastStudyMs,
    lastStudyVNDate,
    createdVNDate,
    totalStudyActions,
    isActivated,
    isSavedWordsNeverStudied,
    isUnactivatedZero,
    studiedTodayVN,
    reviewedSrsTodayVN,
    studiedLast7d,
    studiedLast30d,
    daysSinceLastStudy,
    isAtRiskWithDueBacklog,
  };
}

export function computeRealUserTruthReport(
  customers: CrmCustomerTruthInput[],
  nowMs: number,
  adminEmailsSet: ReadonlySet<string> = new Set(),
): { report: RealUserTruthReport; annotationsById: Record<string, CustomerTruthAnnotation> } {
  const todayVNDate = toVNDateString(nowMs);
  const annotationsById: Record<string, CustomerTruthAnnotation> = {};
  const realRows: CustomerTruthAnnotation[] = [];
  const classroomRows: CustomerTruthAnnotation[] = [];
  const directRows: CustomerTruthAnnotation[] = [];

  let testOrBot = 0;
  let teachersAndAdmins = 0;

  for (const c of customers) {
    const a = annotateCustomerTruth(c, adminEmailsSet, nowMs);
    annotationsById[c.id] = a;

    if (!a.isRealLearner) {
      if (a.excludeReason === 'test_email') testOrBot += 1;
      else teachersAndAdmins += 1;
      continue;
    }

    realRows.push(a);
    if (a.channel === 'classroom_group') classroomRows.push(a);
    else directRows.push(a);
  }

  let signedUpZeroWordsZeroStudy = 0;
  let savedWordsNeverStudied = 0;
  let activatedLearners = 0;
  let studiedTodayVN = 0;
  let reviewedSrsTodayVN = 0;
  let studiedLast7d = 0;
  let studiedLast30d = 0;
  let atRiskWithDueBacklog = 0;

  for (const r of realRows) {
    if (r.isUnactivatedZero) signedUpZeroWordsZeroStudy += 1;
    if (r.isSavedWordsNeverStudied) savedWordsNeverStudied += 1;
    if (r.isActivated) activatedLearners += 1;
    if (r.studiedTodayVN) studiedTodayVN += 1;
    if (r.reviewedSrsTodayVN) reviewedSrsTodayVN += 1;
    if (r.studiedLast7d) studiedLast7d += 1;
    if (r.studiedLast30d) studiedLast30d += 1;
    if (r.isAtRiskWithDueBacklog) atRiskWithDueBacklog += 1;
  }

  const allStats = computeCohortStats(realRows, todayVNDate, nowMs);
  const classroomStats = computeCohortStats(classroomRows, todayVNDate, nowMs);
  const directStats = computeCohortStats(directRows, todayVNDate, nowMs);

  return {
    annotationsById,
    report: {
      asOfIso: new Date(nowMs).toISOString(),
      todayVNDate,
      timezone: 'Asia/Ho_Chi_Minh',
      realLearnersTotal: realRows.length,
      excludedInternalOrTestCount: testOrBot + teachersAndAdmins,
      excludedBreakdown: { testOrBot, teachersAndAdmins },
      activationFunnel: {
        signedUpZeroWordsZeroStudy,
        savedWordsNeverStudied,
        activatedLearners,
        activationRatePct: pct(activatedLearners, realRows.length),
      },
      currentActivityTruth: {
        studiedTodayVN,
        reviewedSrsTodayVN,
        studiedLast7d,
        studiedLast30d,
        atRiskWithDueBacklog,
      },
      matureCohortRetention: {
        d1Plus: {
          cutoffVNDate: shiftVNDate(todayVNDate, -2),
          denominator: allStats.d1EligibleCount,
          numerator: allStats.d1ReturnedCount,
          ratePct: allStats.d1ReturnedRatePct,
        },
        d7Plus: {
          cutoffVNDate: shiftVNDate(todayVNDate, -7),
          denominator: allStats.d7EligibleCount,
          retainedNumerator: allStats.d7RetainedCount,
          retainedRatePct: allStats.d7RetainedRatePct,
          activeInLast7dNumerator: allStats.d7ActiveLast7dCount,
          activeInLast7dRatePct: allStats.d7ActiveLast7dRatePct,
        },
      },
      channelComparison: {
        classroomGroup: classroomStats,
        directSelfServe: directStats,
      },
    },
  };
}
