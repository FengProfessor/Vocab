import assert from 'node:assert/strict';
import { resolveFeatureFromPath } from '../../src/lib/feature-analytics';
import { computeStudyFunnelTruth } from '../../src/lib/study-funnel-truth';
import {
  buildAiFixPrompt,
  isWatchdogNoiseEvent,
  normalizeWatchdogEndpoint,
  redactWatchdogDiagnostics,
  translateToPlainVietnamese,
  type WatchdogErrorGroup,
} from '../../src/lib/health-watchdog';

const JARGON_FORBIDDEN_RE = /\b(?:http|json|api|webhook|sql|exception|undefined|null)\b/i;

function run() {
  // 1. resolveFeatureFromPath mode separation
  assert.deepEqual(resolveFeatureFromPath('/vnu-bac-3'), {
    feature: 'vnu_bac_3',
    mode: 'catalog',
  });
  assert.deepEqual(resolveFeatureFromPath('/vnu-bac-3/practice/ulis-sample-test-01'), {
    feature: 'vnu_bac_3',
    mode: 'practice',
  });
  assert.deepEqual(resolveFeatureFromPath('/vnu-bac-3/exam/vnupress-official-mock-01'), {
    feature: 'vnu_bac_3',
    mode: 'exam',
  });
  assert.deepEqual(resolveFeatureFromPath('/vstep'), {
    feature: 'vstep',
    mode: 'catalog',
  });
  assert.deepEqual(resolveFeatureFromPath('/vstep/exam/vstep-mock-01', '?mode=practice'), {
    feature: 'vstep',
    mode: 'practice',
  });
  assert.deepEqual(resolveFeatureFromPath('/vstep/exam/vstep-mock-01'), {
    feature: 'vstep',
    mode: 'exam',
  });
  assert.deepEqual(resolveFeatureFromPath('/toeic/exam/t1'), {
    feature: 'toeic',
    mode: 'exam',
  });
  assert.deepEqual(resolveFeatureFromPath('/toeic/part-5/test-1'), {
    feature: 'toeic',
    mode: 'part_practice',
  });
  assert.deepEqual(resolveFeatureFromPath('/toeic/speaking'), {
    feature: 'toeic',
    mode: 'speaking',
  });
  assert.deepEqual(resolveFeatureFromPath('/practice/listening/vid-1'), {
    feature: 'listening',
    mode: 'video',
  });
  assert.deepEqual(resolveFeatureFromPath('/practice/listening'), {
    feature: 'listening',
  });

  // 2. computeStudyFunnelTruth includes vnu_bac_3 & vstep with monotonic actors
  const funnel = computeStudyFunnelTruth([
    { user_id: 'u1', session_id: 's1', feature: 'vnu_bac_3', event_type: 'view', created_at: '2027-01-02T01:00:00Z' },
    { user_id: 'u1', session_id: 's1', feature: 'vnu_bac_3', event_type: 'start', created_at: '2027-01-02T01:01:00Z' },
    { user_id: 'u1', session_id: 's1', feature: 'vnu_bac_3', event_type: 'complete', created_at: '2027-01-02T01:30:00Z' },
    { user_id: null, session_id: 'guest-1', feature: 'vnu_bac_3', event_type: 'complete', created_at: '2027-01-02T02:00:00Z' },
    { user_id: 'u2', session_id: 's2', feature: 'vstep', event_type: 'view', created_at: '2027-01-02T03:00:00Z' },
  ]);
  const vnuStat = funnel.modules.find((m) => m.key === 'vnu_bac_3');
  const vstepStat = funnel.modules.find((m) => m.key === 'vstep');
  assert.ok(vnuStat, 'vnu_bac_3 must be in study funnel');
  assert.ok(vstepStat, 'vstep must be in study funnel');
  assert.equal(vnuStat.viewActors, 2);
  assert.equal(vnuStat.startActors, 2);
  assert.equal(vnuStat.completeActors, 2);
  assert.equal(vnuStat.loggedInCompleters, 1);
  assert.equal(vnuStat.guestCompleters, 1);
  assert.ok(vnuStat.viewActors >= vnuStat.startActors && vnuStat.startActors >= vnuStat.completeActors);
  assert.equal(vstepStat.viewActors, 1);

  // 3. Noise filtering
  assert.equal(isWatchdogNoiseEvent('ResizeObserver loop limit exceeded'), true);
  assert.equal(isWatchdogNoiseEvent('Script error.'), true);
  assert.equal(isWatchdogNoiseEvent('AbortError: The user aborted a request'), true);
  assert.equal(isWatchdogNoiseEvent('TypeError', 'chrome-extension://abcdef/content.js:12'), true);
  assert.equal(isWatchdogNoiseEvent('messaging/unsupported-browser'), true);
  assert.equal(
    isWatchdogNoiseEvent('Error', '', '/vnu-bac-3', 'Mozilla/5.0 (compatible; Googlebot/2.1)'),
    true,
  );
  // Real API failure must NOT be filtered
  assert.equal(
    isWatchdogNoiseEvent('TypeError: Load failed', '', '/api/vnu-bac-3/submit', 'Mozilla/5.0 iPhone'),
    false,
  );

  // 4. Redaction
  const dirty =
    'Authorization: Bearer abcdef123456.xyz key=AIzaSyDummyKey1234567890 sb_secret_test12345 token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig1234 email=student@example.com phone=0912345678';
  const clean = redactWatchdogDiagnostics(dirty, 500);
  assert.ok(!clean.includes('abcdef123456'));
  assert.ok(!clean.includes('AIzaSyDummyKey1234567890'));
  assert.ok(!clean.includes('sb_secret_test1234567890'));
  assert.ok(!clean.includes('eyJhbGciOiJIUzI1NiJ9'));
  assert.ok(!clean.includes('student@example.com'));
  assert.ok(!clean.includes('0912345678'));
  assert.ok(clean.includes('[email]'));
  assert.ok(clean.includes('[SĐT]'));

  // 5. Endpoint normalization
  assert.equal(
    normalizeWatchdogEndpoint('/vnu-bac-3/practice/ulis-sample-test-01?foo=bar'),
    '/vnu-bac-3/practice/:examId',
  );
  assert.equal(
    normalizeWatchdogEndpoint('/vnu-bac-3/exam/vnupress-official-mock-01'),
    '/vnu-bac-3/exam/:examId',
  );

  // 6. Plain Vietnamese translation — zero technical jargon across all 4 roles & error kinds
  const scenarios = [
    { kind: 'ui_crash', role: 'guest', screenPath: '/vnu-bac-3/exam/ulis-sample-test-01', lastActionLabel: 'Nộp bài' },
    { kind: 'server_500', role: 'student', screenPath: '/vnu-bac-3/exam/ulis-sample-test-01', endpoint: '/api/vnu-bac-3/submit', statusCode: 500 },
    { kind: 'audio_error', role: 'student', screenPath: '/vnu-bac-3/practice/ulis-sample-test-01', endpoint: '/audio/test.mp3' },
    { kind: 'probe_down', role: 'teacher', screenPath: '/teacher' },
    { kind: 'quota_high', role: 'admin', screenPath: '/admin/health', overridePlainTitle: 'Hạn mức kho dữ liệu HTTP API SQL 85%', overridePlainReason: 'Cần xử lý lỗi exception JSON' },
    { kind: 'network_timeout', role: 'guest', screenPath: '/vnu-bac-3', lastActionLabel: 'Xem giải thích' },
  ];
  const seenRoles = new Set<string>();
  for (const s of scenarios) {
    const tr = translateToPlainVietnamese(s);
    seenRoles.add(tr.roleBucket);
    assert.ok(tr.plainTitle.length > 5);
    assert.ok(tr.plainReason.length > 5);
    assert.equal(
      JARGON_FORBIDDEN_RE.test(tr.plainTitle),
      false,
      `Forbidden jargon in plainTitle: ${tr.plainTitle}`,
    );
    assert.equal(
      JARGON_FORBIDDEN_RE.test(tr.plainReason),
      false,
      `Forbidden jargon in plainReason: ${tr.plainReason}`,
    );
  }
  assert.deepEqual(seenRoles, new Set(['guest', 'student', 'teacher', 'admin']));

  // 7. buildAiFixPrompt redacts PII & includes suspected files
  const sampleGroup: WatchdogErrorGroup = {
    id: 'WD_ERR_0123456789abcdef',
    fingerprint: '0123456789abcdef',
    kind: 'server_500',
    roleBucket: 'student',
    roleLabel: 'Học viên',
    severity: 'critical',
    status: 'open',
    count: 4,
    affectedActors: ['u:123', 'guest'],
    affectedUsersCount: 2,
    plainTitle: 'Học viên gặp lỗi khi nộp bài tại Phòng thi thử VNU Bậc 3',
    plainReason: 'Hệ thống chấm điểm tạm thời không phản hồi.',
    plainScreen: 'Phòng thi thử VNU Bậc 3',
    screenPath: '/vnu-bac-3/exam/ulis-sample-test-01',
    endpoint: '/api/vnu-bac-3/submit',
    method: 'POST',
    statusCode: 500,
    errorCode: 'HTTP_500',
    lastActionLabel: 'Nộp bài ngay',
    lastActorLabel: 'Học viên đã đăng nhập',
    deviceLabel: 'iPhone',
    sampleMessage: 'Failed for user alice@example.com with Bearer secret_token_12345',
    sampleStack: 'Error: boom at submit',
    repairKind: '',
    repairLabel: '',
    firstSeenAt: '2027-01-02T05:00:00Z',
    lastSeenAt: '2027-01-02T06:00:00Z',
  };
  const prompt = buildAiFixPrompt(sampleGroup);
  assert.ok(prompt.includes('0123456789abcdef'));
  assert.ok(prompt.includes('src/app/api/vnu-bac-3/submit/route.ts'));
  assert.ok(!prompt.includes('alice@example.com'));
  assert.ok(!prompt.includes('secret_token_12345'));

  console.log('ALL TRACKING & WATCHDOG UNIT ASSERTIONS PASSED');
}

run();
