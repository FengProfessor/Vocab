import assert from 'node:assert/strict';
import {
  filterAndSortAdminUsers,
  formatAdminVnd,
  formatCompletionRatio,
  getAccuracyBadgeClass,
  humanizePopupAction,
  normalizeAccuracyPct,
  paginateAdminUsers,
  type AdminUserStat,
} from '@/lib/admin-overview-utils';
import {
  getWatchdogOverviewCachedServer,
  invalidateWatchdogOverviewCache,
  seedWatchdogOverviewCache,
  type WatchdogSupabase,
} from '@/lib/health-watchdog-server';
import { WATCHDOG_SYSTEM_LIMITS, type WatchdogOverviewPayload } from '@/lib/health-watchdog';

// 1. normalizeAccuracyPct, badge class, formatAdminVnd, formatCompletionRatio, humanizePopupAction
assert.equal(normalizeAccuracyPct(0), 0);
assert.equal(normalizeAccuracyPct(null), 0);
assert.equal(normalizeAccuracyPct(-0.5), 0);
assert.equal(normalizeAccuracyPct(0.854), 85);
assert.equal(normalizeAccuracyPct(0.62), 62);
assert.equal(normalizeAccuracyPct(0.4), 40);
assert.equal(normalizeAccuracyPct(1.142857), 100, 'Legacy overflow ratio >1.0 must clamp to 100%');
assert.equal(normalizeAccuracyPct(150), 100);

assert.match(getAccuracyBadgeClass(80), /#15803D/);
assert.match(getAccuracyBadgeClass(65), /#B45309/);
assert.match(getAccuracyBadgeClass(40), /#B91C1C/);

assert.equal(formatAdminVnd(2119852), '2.119.852 VNĐ');
assert.equal(formatAdminVnd(0), '0 VNĐ');

assert.equal(formatCompletionRatio(0, 0), '—');
assert.equal(formatCompletionRatio(5, 10), '50%');
assert.equal(formatCompletionRatio(132, 36), '×3,7/phiên');

assert.equal(humanizePopupAction('review:mcq'), 'Ôn tập: Trắc nghiệm');
assert.equal(humanizePopupAction('toeic:toeic-exam'), 'TOEIC: Phòng thi');
assert.equal(humanizePopupAction('type'), 'Gõ từ');

// 2. filterAndSortAdminUsers & paginateAdminUsers tests
const sampleUsers: AdminUserStat[] = [
  {
    id: 'u1',
    email: 'an@example.com',
    full_name: 'Nguyen Van An',
    role: 'student',
    created_at: '2026-12-01T00:00:00Z',
    wordCount: 120,
    wordsToday: 5,
    quizCount: 10,
    avgAccuracy: 0.9,
    lastActive: '2027-01-02T08:00:00Z',
  },
  {
    id: 'u2',
    email: 'binh@example.com',
    full_name: 'Tran Thi Binh',
    role: 'student',
    created_at: '2026-12-25T00:00:00Z',
    wordCount: 0,
    wordsToday: 0,
    quizCount: 0,
    avgAccuracy: 0,
    lastActive: null,
  },
  {
    id: 'u3',
    email: 'teacher@lingopro.online',
    full_name: 'Co Minh',
    role: 'teacher',
    created_at: '2026-11-01T00:00:00Z',
    wordCount: 300,
    wordsToday: 0,
    quizCount: 2,
    avgAccuracy: 1.14,
    lastActive: '2027-01-01T00:00:00Z',
  },
];

assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { filter: 'active', sortBy: 'words_desc' }).map((u) => u.id),
  ['u3', 'u1'],
);
assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { filter: 'today' }).map((u) => u.id),
  ['u1'],
);
assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { filter: 'no_words' }).map((u) => u.id),
  ['u2'],
);
assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { filter: 'staff' }).map((u) => u.id),
  ['u3'],
);
assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { search: 'BINH' }).map((u) => u.id),
  ['u2'],
);
assert.deepEqual(
  filterAndSortAdminUsers(sampleUsers, { sortBy: 'accuracy_desc' }).map((u) => u.id),
  ['u3', 'u1', 'u2'],
);

const page1 = paginateAdminUsers(Array.from({ length: 60 }, (_, i) => i), 1, 25);
assert.equal(page1.rows.length, 25);
assert.equal(page1.totalPages, 3);
assert.equal(page1.startIndex, 1);
assert.equal(page1.endIndex, 25);

const page3 = paginateAdminUsers(Array.from({ length: 60 }, (_, i) => i), 99, 25);
assert.equal(page3.currentPage, 3);
assert.equal(page3.rows.length, 10);
assert.equal(page3.startIndex, 51);
assert.equal(page3.endIndex, 60);

const emptyPage = paginateAdminUsers([], 1, 25);
assert.equal(emptyPage.startIndex, 0);
assert.equal(emptyPage.endIndex, 0);
assert.equal(emptyPage.totalPages, 1);

// 3. Watchdog SWR cache seed & invalidate tests
const syntheticPayload: WatchdogOverviewPayload = {
  success: true,
  generatedAt: '2027-01-02T00:00:00Z',
  lastPatrolAt: '2027-01-02T00:00:00Z',
  tableReady: true,
  overallStatus: 'ok',
  counts: { openCriticalAndError: 0, openWarning: 0, resolvedOrMuted: 0, totalGroups: 0 },
  roleLights: [],
  infraLights: [],
  quotaMeters: [],
  vnuPulse: {
    days: 7,
    totalViews: 10,
    catalogViews: 4,
    practiceViews: 5,
    examViews: 1,
    starts: 2,
    completes: 1,
    explainClicks: 1,
    writingEvalClicks: 0,
    authUsers: 2,
    guestSessions: 3,
    guestSharePct: 50,
    dbAssessments: 1,
  },
  groups: [],
  systemLimits: WATCHDOG_SYSTEM_LIMITS,
};

let dbCalls = 0;
const stubSupabase = {
  from() {
    dbCalls += 1;
    const chain = {
      select() { return chain; },
      eq() { return chain; },
      gte() { return chain; },
      order() { return chain; },
      async range() { return { data: [], error: null, count: 0 }; },
      then(resolve: (val: unknown) => unknown) {
        return Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
      },
    };
    return chain;
  },
} as unknown as WatchdogSupabase;

async function main() {
  seedWatchdogOverviewCache(syntheticPayload);
  const cachedRes = await getWatchdogOverviewCachedServer(stubSupabase);
  assert.equal(cachedRes.cached, true);
  assert.equal(cachedRes.stale, false);
  assert.equal(dbCalls, 0, 'Seeded fresh watchdog cache must serve without hitting DB');

  invalidateWatchdogOverviewCache();
  const refreshedRes = await getWatchdogOverviewCachedServer(stubSupabase);
  assert.equal(refreshedRes.cached, false);
  assert.ok(dbCalls > 0, 'After invalidation, watchdog overview must query DB');

  console.log('PASS admin-optimization unit tests');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
