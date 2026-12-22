import assert from 'node:assert/strict';
import { computeStudyFunnelTruth, type FunnelEventInput } from '../../src/lib/study-funnel-truth';

function runStudyFunnelTests() {
  console.log('[StudyFunnelTest] 1. Monotonic unique-actor conversion & deep-link safety...');
  const events: FunnelEventInput[] = [
    // User u1: views, starts, completes flashcard_learn twice (should count as 1 actor, <= 100% actor rate)
    { user_id: 'u1', session_id: 's1', feature: 'flashcard_learn', event_type: 'view', created_at: '2026-12-22T01:00:00Z' },
    { user_id: 'u1', session_id: 's1', feature: 'flashcard_learn', event_type: 'start', created_at: '2026-12-22T01:01:00Z' },
    { user_id: 'u1', session_id: 's1', feature: 'flashcard_learn', event_type: 'complete', created_at: '2026-12-22T01:05:00Z' },
    { user_id: 'u1', session_id: 's1', feature: 'flashcard_learn', event_type: 'complete', created_at: '2026-12-22T01:09:00Z' },

    // User u2: starts flashcard_learn via direct deep-link (no view event), drops off before complete
    { user_id: 'u2', session_id: 's2', feature: 'flashcard_learn', event_type: 'start', created_at: '2026-12-22T02:00:00Z' },

    // Guest g1: views speaking, starts speaking, drops off
    { user_id: null, session_id: 'guest-1', feature: 'speaking', event_type: 'view', created_at: '2026-12-22T03:00:00Z' },
    { user_id: null, session_id: 'guest-1', feature: 'speaking', event_type: 'start', created_at: '2026-12-22T03:01:00Z' },

    // Guest g2: completes Arena game directly
    { user_id: null, session_id: 'guest-2', feature: 'games', event_type: 'start', created_at: '2026-12-22T04:00:00Z' },
    { user_id: null, session_id: 'guest-2', feature: 'games', event_type: 'complete', created_at: '2026-12-22T04:02:00Z' },

    // Non-study popup click ignored by core study funnel
    { user_id: 'u1', session_id: 's1', feature: 'popup_action', event_type: 'click', created_at: '2026-12-22T04:05:00Z' },
  ];

  const report = computeStudyFunnelTruth(events);

  assert.equal(report.totalViewActors, 4);
  assert.equal(report.totalStartActors, 4);
  assert.equal(report.totalCompleteActors, 2);
  assert.equal(report.totalLoggedInCompleters, 1);
  assert.equal(report.totalGuestCompleters, 1);
  assert.equal(report.totalDropOffActors, 2);
  assert.equal(report.overallViewToStartPct, 100);
  assert.equal(report.overallStartToCompletePct, 50);
  assert.equal(report.overallDropOffRatePct, 50);

  const fc = report.modules.find((m) => m.key === 'flashcard_learn')!;
  assert.equal(fc.viewActors, 2);
  assert.equal(fc.startActors, 2);
  assert.equal(fc.completeActors, 1);
  assert.equal(fc.completes, 2);
  assert.equal(fc.startToCompletePct, 50);
  assert.equal(fc.dropOffActors, 1);

  const sp = report.modules.find((m) => m.key === 'speaking')!;
  assert.equal(sp.startActors, 1);
  assert.equal(sp.completeActors, 0);
  assert.equal(sp.dropOffRatePct, 100);

  const gm = report.modules.find((m) => m.key === 'games')!;
  assert.equal(gm.startActors, 1);
  assert.equal(gm.completeActors, 1);
  assert.equal(gm.guestCompleters, 1);
  assert.equal(gm.startToCompletePct, 100);
  assert.equal( report.highestCompletionModule?.key, 'games');

  console.log('[StudyFunnelTest] 2. Empty stream handles null percentages cleanly...');
  const empty = computeStudyFunnelTruth([]);
  assert.equal(empty.totalViewActors, 0);
  assert.equal(empty.overallStartToCompletePct, null);
  assert.equal(empty.biggestDropOffModule, null);
  assert.equal(empty.highestCompletionModule, null);

  console.log('[StudyFunnelTest] ALL STUDY FUNNEL TESTS PASSED!');
}

runStudyFunnelTests();
