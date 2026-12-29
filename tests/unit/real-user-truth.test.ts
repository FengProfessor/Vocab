/**
 * Adversarial Unit Test Suite for Phase 1A: Real-User Truth & Cohort Retention Engine
 *
 * Covers:
 * 1. Vietnam midnight boundary (23:30 ICT vs 00:30 ICT next day) for D1+ return habit
 * 2. Strict email/name authenticity classifier (zero false positives on "latest", "attest", "contest")
 * 3. Brand-new zero-action signup excluded from real active counts & mature retention denominators
 * 4. Passive teacher-assigned words (50 words, 0 reviews) classified as savedWordsNeverStudied
 * 5. Right-censored signup yesterday excluded from D1+ and D7+ denominators
 * 6. Empty database resilience (zero NaN / Infinity) & Classroom vs Direct channel comparison
 *
 * Usage:
 *   npx tsx tests/unit/real-user-truth.test.ts
 */

import {
  classifyAccountAuthenticity,
  computeRealLearningLastActive,
  computeRealUserTruthReport,
  type CrmCustomerTruthInput,
} from '@/lib/real-user-truth';

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(`Assertion failed: ${msg}. Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function baseInput(overrides: Partial<CrmCustomerTruthInput> & { id: string }): CrmCustomerTruthInput {
  return {
    id: overrides.id,
    email: overrides.email ?? `${overrides.id}@gmail.com`,
    fullName: overrides.fullName ?? 'Hoc Vien',
    role: overrides.role ?? 'student',
    createdAt: overrides.createdAt ?? '2026-12-01T02:00:00.000Z',
    source: overrides.source ?? 'direct',
    wordCount: overrides.wordCount ?? 0,
    lastWordAt: overrides.lastWordAt ?? null,
    learnedCount: overrides.learnedCount ?? 0,
    reviewTotal: overrides.reviewTotal ?? 0,
    lapsesTotal: overrides.lapsesTotal ?? 0,
    lastReviewedAt: overrides.lastReviewedAt ?? null,
    dueCount: overrides.dueCount ?? 0,
    quizCount: overrides.quizCount ?? 0,
    lastQuizAt: overrides.lastQuizAt ?? null,
    grammarCount: overrides.grammarCount ?? 0,
    lastGrammarAt: overrides.lastGrammarAt ?? null,
    readingCount: overrides.readingCount ?? 0,
    lastReadingAt: overrides.lastReadingAt ?? null,
    readingLibraryCount: overrides.readingLibraryCount ?? 0,
    lastReadingLibraryAt: overrides.lastReadingLibraryAt ?? null,
    toeicCount: overrides.toeicCount ?? 0,
    toeicCorrectCount: overrides.toeicCorrectCount ?? 0,
    lastToeicAt: overrides.lastToeicAt ?? null,
    assessmentCount: overrides.assessmentCount ?? 0,
    lastAssessmentAt: overrides.lastAssessmentAt ?? null,
    vocabPackCount: overrides.vocabPackCount ?? 0,
    lastVocabPackAt: overrides.lastVocabPackAt ?? null,
    currentStreak: overrides.currentStreak ?? 0,
    lastStreakAt: overrides.lastStreakAt ?? null,
    trueLastActive: overrides.trueLastActive ?? null,
  };
}

function runTests(): void {
  console.log('🧪 Running Real-User Truth & Cohort Retention Adversarial Tests...');
  const nowMs = Date.parse('2026-12-21T20:43:48+07:00');
  const admins = new Set(['founder@lingopro.online']);

  // 1. Timezone midnight boundary (23:30 ICT Day 0 -> 00:30 ICT Day 1, only 1h apart)
  {
    const midnightStudent = baseInput({
      id: 'u-midnight',
      createdAt: '2026-12-19T16:30:00.000Z', // 2026-12-19 23:30 ICT
      learnedCount: 5,
      reviewTotal: 5,
      lastReviewedAt: '2026-12-19T17:30:00.000Z', // 2026-12-20 00:30 ICT
      source: 'classroom',
    });
    const { report, annotationsById } = computeRealUserTruthReport([midnightStudent], nowMs, admins);
    const ann = annotationsById['u-midnight'];
    assertEqual(ann.createdVNDate, '2026-12-19', 'createdVNDate must be 2026-12-19 ICT');
    assertEqual(ann.lastStudyVNDate, '2026-12-20', 'lastStudyVNDate must be 2026-12-20 ICT');
    assertEqual(report.matureCohortRetention.d1Plus.denominator, 1, 'D1+ eligible');
    assertEqual(report.matureCohortRetention.d1Plus.numerator, 1, 'D1+ returned across ICT midnight');
    assertEqual(report.matureCohortRetention.d1Plus.ratePct, 100, 'D1+ rate 100%');
  }

  // 2. Strict email/name authenticity classifier (zero false positives on "test" substrings)
  {
    const legitEmails = [
      'latest.news@gmail.com',
      'attest@company.vn',
      'contest.winner@gmail.com',
      'nam+contest@gmail.com',
      'protester99@yahoo.com',
    ];
    for (const email of legitEmails) {
      const res = classifyAccountAuthenticity({ email, role: 'student' }, admins);
      assert(res.isRealLearner, `Legitimate email must NOT be excluded: ${email}`);
      assertEqual(res.excludeReason, null, `Exclude reason must be null for ${email}`);
    }

    const syntheticCases: Array<{ email: string; role?: string; fullName?: string; expected: string }> = [
      { email: 'student.0@lingopro.test', expected: 'test_email' },
      { email: 'test.mass@example.com', expected: 'test_email' },
      { email: 'e2e_user@gmail.com', expected: 'test_email' },
      { email: 'test.user@gmail.com', expected: 'test_email' },
      { email: 'nam+test@gmail.com', expected: 'test_email' },
      { email: 'bot.runner@gmail.com', expected: 'test_email' },
      { email: 'onboarding-test@lingopro.vn', fullName: 'Học viên thử nghiệm', expected: 'test_email' },
      { email: 'smoke-test@company.vn', expected: 'test_email' },
      { email: 'student_qa@school.vn', expected: 'test_email' },
      { email: 'real@gmail.com', fullName: 'Chrome Autolearn Worker', expected: 'test_email' },
      { email: 'founder@lingopro.online', role: 'student', expected: 'admin' },
      { email: 'ms.lan@school.edu.vn', role: 'teacher', expected: 'teacher' },
    ];
    for (const c of syntheticCases) {
      const res = classifyAccountAuthenticity(
        { email: c.email, role: c.role ?? 'student', fullName: c.fullName },
        admins,
      );
      assert(!res.isRealLearner, `Synthetic/staff account must be excluded: ${c.email}`);
      assertEqual(res.excludeReason, c.expected, `Wrong excludeReason for ${c.email}`);
    }
  }

  // 3. Brand-new zero-action signup (<7 days) must NOT inflate active learners
  {
    const freshZero = baseInput({
      id: 'u-zero',
      createdAt: '2026-12-21T02:00:00.000Z', // 09:00 ICT today
    });
    const { report, annotationsById } = computeRealUserTruthReport([freshZero], nowMs, admins);
    const ann = annotationsById['u-zero'];
    assertEqual(ann.isActivated, false, 'Zero-action user is not activated');
    assertEqual(ann.isUnactivatedZero, true, 'Classified as unactivated zero');
    assertEqual(report.currentActivityTruth.studiedTodayVN, 0, 'Must not count as studiedToday');
    assertEqual(report.currentActivityTruth.studiedLast7d, 0, 'Must not count as studiedLast7d');
    assertEqual(report.matureCohortRetention.d1Plus.denominator, 0, 'Excluded from D1 denominator');
  }

  // 4. Passive teacher-assigned words (50 words, 0 reviews) -> savedWordsNeverStudied
  {
    const assignedOnly = baseInput({
      id: 'u-assigned',
      createdAt: '2026-12-10T02:00:00.000Z',
      source: 'classroom',
      wordCount: 50,
      lastWordAt: '2026-12-21T05:00:00.000Z',
      trueLastActive: '2026-12-21T05:00:00.000Z',
      dueCount: 10,
    });
    const studyCheck = computeRealLearningLastActive(assignedOnly);
    assertEqual(studyCheck.lastStudyAt, null, 'lastWordAt alone is not a study completion');

    const { report, annotationsById } = computeRealUserTruthReport([assignedOnly], nowMs, admins);
    const ann = annotationsById['u-assigned'];
    assertEqual(ann.isActivated, false, 'Assigned-only student is not activated');
    assertEqual(ann.isSavedWordsNeverStudied, true, 'Flagged as savedWordsNeverStudied');
    assertEqual(ann.isAtRiskWithDueBacklog, false, 'Unactivated student is not counted in activated due backlog');
    assertEqual(report.activationFunnel.savedWordsNeverStudied, 1, 'Funnel tracks savedWordsNeverStudied');
  }

  // 5. Right-censored signup yesterday + Reading Library 588 articles + Channel split
  {
    const yesterdayQuizzer = baseInput({
      id: 'u-yesterday',
      createdAt: '2026-12-20T03:00:00.000Z', // 2026-12-20 10:00 ICT (D-1)
      quizCount: 1,
      lastQuizAt: '2026-12-21T04:00:00.000Z', // studied today
      source: 'direct',
    });
    const matureClassroomRetained = baseInput({
      id: 'u-class-d7',
      createdAt: '2026-12-10T03:00:00.000Z', // D-11
      readingLibraryCount: 4,
      lastReadingLibraryAt: '2026-12-21T06:00:00.000Z', // studied today via Reading Library!
      source: 'classroom',
    });
    const matureDirectChurned = baseInput({
      id: 'u-direct-churn',
      createdAt: '2026-12-10T03:00:00.000Z', // D-11
      toeicCount: 10,
      lastToeicAt: '2026-12-10T04:00:00.000Z', // same day only, never returned
      source: 'direct',
      dueCount: 12,
    });
    const testBot = baseInput({
      id: 'u-bot',
      email: 'student.3@lingopro.test',
      learnedCount: 999,
      lastReviewedAt: '2026-12-21T06:00:00.000Z',
    });

    const { report } = computeRealUserTruthReport(
      [yesterdayQuizzer, matureClassroomRetained, matureDirectChurned, testBot],
      nowMs,
      admins,
    );

    assertEqual(report.realLearnersTotal, 3, 'Bot excluded from realLearnersTotal');
    assertEqual(report.excludedInternalOrTestCount, 1, '1 bot excluded');
    assertEqual(report.currentActivityTruth.studiedTodayVN, 2, '2 real learners studied today (quiz + reading library)');
    assertEqual(report.currentActivityTruth.atRiskWithDueBacklog, 1, '1 activated learner has due backlog >= 3d');
    assertEqual(report.matureCohortRetention.d1Plus.denominator, 2, 'Yesterday user excluded from D1+ denominator');
    assertEqual(report.matureCohortRetention.d7Plus.denominator, 2, 'Yesterday user excluded from D7+ denominator');
    assertEqual(report.matureCohortRetention.d7Plus.retainedNumerator, 1, '1 of 2 mature users retained D7+');
    assertEqual(report.channelComparison.classroomGroup.d7RetainedRatePct, 100, 'Classroom D7+ = 100%');
    assertEqual(report.channelComparison.directSelfServe.d7RetainedRatePct, 0, 'Direct D7+ = 0%');
  }

  // 6. Empty DB resilience
  {
    const { report, annotationsById } = computeRealUserTruthReport([], nowMs, admins);
    assertEqual(report.realLearnersTotal, 0, 'Empty total = 0');
    assertEqual(report.activationFunnel.activationRatePct, 0, 'Empty activation rate = 0 (not NaN)');
    assertEqual(report.matureCohortRetention.d1Plus.ratePct, 0, 'Empty D1 rate = 0');
    assertEqual(report.matureCohortRetention.d7Plus.retainedRatePct, 0, 'Empty D7 rate = 0');
    assertEqual(Object.keys(annotationsById).length, 0, 'Empty annotations');
  }

  console.log('✅ All 6 Real-User Truth & Cohort Retention adversarial tests PASSED!');
}

runTests();
