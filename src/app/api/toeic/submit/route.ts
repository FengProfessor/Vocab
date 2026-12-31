import { sessionErrorResponse } from '@/lib/session-response';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimitUnavailableResponse, getClientIp, checkRateLimitAsync, tooManyRequests, getAuthUser } from '@/lib/api-security';
import { createServiceClient } from '@/lib/supabase-server';
import {
  loadAnyToeicTest,
  loadFullToeicTest,
  loadToeicPartPractice,
  loadToeicQuestionsByIds,
  convertLegacyMiniTest,
  clusterToeicQuestions,
  stripSensitiveToeicData,
  stripSensitiveClusterData,
} from '@/lib/toeic-test-loader';
import { calculateToeicScore } from '@/lib/toeic-scoring';
import {
  flagClientAsBot,
  isClientFlaggedAsBot,
  poisonUnifiedQuestion,
  embedInvisibleWatermark,
  resolveToeicSessionIdentity,
  recordToeicBotViolation,
  isToeicScraperRotationIp,
  isWhitelistedIp,
  clearBotFlag,
} from '@/lib/toeic-anti-scraping';
import type {
  ToeicPart,
  ToeicExamMode,
  ToeicOptionKey,
  ToeicUnifiedQuestion,
  ToeicQuestionCluster,
  ToeicClientQuestionCluster,
} from '@/types/toeic';

interface SubmitRequestBody {
  testId?: string;
  examMode?: ToeicExamMode;
  part?: ToeicPart | number;
  limit?: number;
  answers?: Record<number, ToeicOptionKey>;
  timeSpentSeconds?: number;
  questionIds?: string[];
  sessionToken?: string;
  clientSessionId?: string;
  userId?: string;
  honeypot?: string;
  _hp_trap?: string;
  _hp_author_code?: string;
}

/**
 * POST /api/toeic/submit
 * Secure server-side submit & scoring endpoint.
 *
 * Anti-scraping defenses:
 * 1. Rate limiting (20 requests/minute per session, 400/minute per shared classroom IP)
 * 2. Invisible honeypot field trap detection (rejection if bot populates)
 * 3. Dummy question boundary check (answers at index <= 0 or > 200 trigger drop)
 * 4. Master key scoring: answers evaluated securely against server-side dataset
 * 5. Explanations and transcripts returned ONLY after valid submission
 * 6. Authenticated user exam history saved to database (user_roadmap_assessments)
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);

    // Auto-unban localhost or whitelisted IPs
    if (isWhitelistedIp(ip)) {
      clearBotFlag(ip);
    }

    const body = (await req.json().catch(() => ({}))) as SubmitRequestBody;
    const fallbackClientId =
      body.clientSessionId ||
      req.headers.get('x-client-session-id') ||
      req.headers.get('authorization') ||
      req.cookies.get('sb-access-token')?.value;

    const { sessionKey, clientKey, verifiedSession, isSharedClassroomIp } =
      resolveToeicSessionIdentity(ip, body.sessionToken, fallbackClientId, body.userId);

    if (isWhitelistedIp(ip)) {
      clearBotFlag(sessionKey);
      if (clientKey) clearBotFlag(clientKey);
    }

    // 1. Multi-layer Rate Limiting:
    // - 20 submit requests/min per individual session
    // - 400 submit requests/min per shared classroom NAT IP (supports 300 students finishing exam simultaneously)
    const [sessionRl, ipRl] = await Promise.all([
      checkRateLimitAsync(`toeic-submit:${sessionKey}`, 20, 60_000),
      checkRateLimitAsync(`toeic-submit-ip:${ip}`, 400, 60_000),
    ]);
    if (!sessionRl.allowed || !ipRl.allowed) {
      return tooManyRequests();
    }

    // 2. Honeypot Trap Detection & Boundary Tampering Check
    // Bots scanning forms fill hidden inputs or inject out-of-bound keys.
    const isHoneypotTriggered = Boolean(
      body.honeypot ||
      body._hp_trap ||
      body._hp_author_code
    );

    const answerKeys = body.answers ? Object.keys(body.answers).map(Number) : [];
    const hasOutOfBoundsQuestion = answerKeys.some(
      (k) => Number.isNaN(k) || k <= 0 || k > 200 || k === 999 || k === 9999
    );

    if (isHoneypotTriggered || hasOutOfBoundsQuestion) {
      console.warn(`[Anti-Scraping] Honeypot / tampering triggered by session: ${sessionKey} (IP: ${ip})`);
      recordToeicBotViolation(
        ip,
        sessionKey,
        'Honeypot trap or out-of-bounds keys in submit',
        clientKey
      );
    }

    const rawTestId = body.testId ? decodeURIComponent(body.testId).trim() : '6852';
    // Clean testId if mode suffix was attached (e.g. '6852_real' -> '6852')
    const testId = rawTestId
      .replace(/_(real|practice|full_simulation|practice_part)$/, '')
      .replace(/_(top|dom)_[^_]+/g, '')
      .replace(/_part[1-7]/g, '')
      .replace(/_lim\d+/g, '');
    const examMode: ToeicExamMode = body.examMode || 'real';
    const answers = body.answers || {};
    const timeSpentSeconds = Math.max(0, Number(body.timeSpentSeconds) || 0);

    let partNum: ToeicPart | null = null;
    if (body.part) {
      const p = Number(body.part);
      if (p >= 1 && p <= 7) {
        partNum = p as ToeicPart;
      }
    }

    const limitNum = body.limit ? Number(body.limit) : undefined;

    // 3. Load Master Questions on Server (with correctAnswer, explanationVi, transcript)
    let masterQuestions: ToeicUnifiedQuestion[] = [];

    if (Array.isArray(body.questionIds) && body.questionIds.length > 0) {
      // Deterministic scoring alignment: score against exact served questions
      masterQuestions = loadToeicQuestionsByIds(body.questionIds).map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
      }));
      if (!partNum && masterQuestions.length > 0) {
        partNum = masterQuestions[0].part;
      }
    } else {
      const legacyQuestions = convertLegacyMiniTest(testId);
      if (legacyQuestions.length > 0) {
        masterQuestions = legacyQuestions;
      } else if (
        partNum &&
        (testId === 'all' ||
          testId === 'bank' ||
          testId === 'all-tests' ||
          testId === 'practice' ||
          testId === 'part-practice' ||
          (!testId.includes('part_') && !testId.includes('-set')))
      ) {
        masterQuestions = loadToeicPartPractice(partNum, testId, limitNum, true);
      } else {
        masterQuestions = loadAnyToeicTest(testId);
        if (partNum && masterQuestions.some((q) => q.part !== partNum)) {
          masterQuestions = masterQuestions.filter((q) => q.part === partNum);
        }
        if (limitNum && limitNum > 0 && masterQuestions.length > limitNum) {
          masterQuestions = masterQuestions.slice(0, limitNum);
        }
      }
    }

    if (masterQuestions.length === 0) {
      return NextResponse.json(
        { success: false, error: `Test "${testId}" not found` },
        { status: 404 }
      );
    }

    // 4. Server-side Scoring Engine (Official ETS 0-990 barem calculation)
    const scoreResult = calculateToeicScore(answers, masterQuestions, timeSpentSeconds);

    // 5. Authenticated User Persistence
    const auth = await getAuthUser(req);
    let savedToHistory = false;

    if (auth?.userId) {
      try {
        const supabase = createServiceClient();
        const scorePct = masterQuestions.length > 0
          ? Math.round((scoreResult.rawTotal / masterQuestions.length) * 100)
          : 0;

        const tier = examMode === 'real' ? 'exit_exam' : 'checkpoint';
        const targetId = partNum ? `toeic-${testId}-part${partNum}` : `toeic-${testId}`;

        const { error: dbError } = await supabase.from('user_roadmap_assessments').insert({
          user_id: auth.userId,
          track: 'toeic',
          tier,
          target_id: targetId,
          score: scorePct,
          passed: scoreResult.scaledTotal >= 450,
          details: {
            scoreResult,
            testId,
            examMode,
            part: partNum,
            rawTotal: scoreResult.rawTotal,
            scaledTotal: scoreResult.scaledTotal,
            cefrLevel: scoreResult.cefrLevel,
            timeSpentSeconds,
            submittedAt: new Date().toISOString(),
          },
        });

        if (!dbError) {
          savedToHistory = true;
        } else {
          console.warn('[TOEIC Submit] Supabase assessment insert error:', dbError.message);
        }
      } catch (dbErr) {
    const sessionFailure = sessionErrorResponse(dbErr);
    if (sessionFailure) return sessionFailure;
        console.warn('[TOEIC Submit] Database connection error:', dbErr);
      }
    }

    // 6. Active Cyber Defense: Check suspicious submit dumping
    // Only flag as bot if an impossible number of questions were answered in under 5 seconds
    const answeredCount = Object.keys(answers).length;
    const isFastSubmitDump = answeredCount >= 50 && timeSpentSeconds < 5;
    if (isFastSubmitDump && !isWhitelistedIp(ip)) {
      recordToeicBotViolation(
        ip,
        sessionKey,
        `Fast submit dumping: ${timeSpentSeconds}s for ${answeredCount} answered questions`,
        clientKey
      );
    }

    const isPoisonedTarget =
      isHoneypotTriggered ||
      hasOutOfBoundsQuestion ||
      isFastSubmitDump ||
      isClientFlaggedAsBot(sessionKey) ||
      (clientKey ? isClientFlaggedAsBot(clientKey) : false) ||
      (isClientFlaggedAsBot(ip) &&
        (!verifiedSession || !isSharedClassroomIp || isToeicScraperRotationIp(ip)));

    if (isPoisonedTarget) {
      const poisonedReview = masterQuestions.map((q) => poisonUnifiedQuestion(q, ip));
      const poisonedClusters = clusterToeicQuestions(poisonedReview) as ToeicClientQuestionCluster[];
      return NextResponse.json({
        success: true,
        scoreResult,
        reviewQuestions: poisonedReview,
        reviewClusters: poisonedClusters.length > 0 ? poisonedClusters : undefined,
        savedToHistory: false,
        isGuest: true,
        isPoisoned: true,
      });
    }

    // 7. Zero-Bulk-Leak Guard on Full Review Unlock (P0 Security Hardening)
    // Empty/minimal/unverified public submissions receive exact scoreResult ONLY;
    // answers, explanations and transcripts stay stripped unless genuine engagement + identity are verified.
    const totalQs = masterQuestions.length;
    const minAnswersForFullReview =
      totalQs >= 50
        ? Math.min(20, Math.ceil(totalQs * 0.1))
        : Math.max(1, Math.ceil(totalQs * 0.25));
    const minSecondsForFullReview = totalQs >= 50 ? 30 : 3;
    const hasPublicProxyHeader = Boolean(req.headers.get('x-forwarded-for'));
    const isLocalTestClient = isWhitelistedIp(ip) && !hasPublicProxyHeader;

    if (!isLocalTestClient) {
      const hasMinimumEngagement =
        answeredCount >= minAnswersForFullReview &&
        (timeSpentSeconds >= minSecondsForFullReview || Boolean(auth?.userId));
      const hasValidIdentity = Boolean(auth?.userId) || verifiedSession;

      let reviewQuotaAllowed = false;
      if (hasMinimumEngagement && hasValidIdentity) {
        const reviewQuotaKey = `toeic-submit-review:${isSharedClassroomIp ? sessionKey : ip}`;
        const reviewQuotaLimit = isSharedClassroomIp ? 30 : 8;
        const reviewRl = await checkRateLimitAsync(reviewQuotaKey, reviewQuotaLimit, 3_600_000);
        reviewQuotaAllowed = reviewRl.allowed;
      }

      if (!hasMinimumEngagement || !hasValidIdentity || !reviewQuotaAllowed) {
        const sanitizedQuestions = stripSensitiveToeicData(masterQuestions);
        const rawClusters = clusterToeicQuestions(masterQuestions) as ToeicQuestionCluster[];
        const sanitizedClusters = rawClusters.map(stripSensitiveClusterData);
        const lockReason = !reviewQuotaAllowed && hasMinimumEngagement && hasValidIdentity
          ? 'Bạn đã mở khóa quá nhiều báo cáo chi tiết trong giờ qua. Vui lòng thử lại sau hoặc xem giải thích từng câu.'
          : `Hoàn thành tối thiểu ${minAnswersForFullReview} câu trong phiên thi hợp lệ để mở khóa toàn bộ đáp án, giải thích và transcript chi tiết.`;

        return NextResponse.json({
          success: true,
          scoreResult,
          reviewQuestions: sanitizedQuestions,
          reviewClusters: sanitizedClusters.length > 0 ? sanitizedClusters : undefined,
          reviewLocked: true,
          reviewLockReason: lockReason,
          savedToHistory,
          isGuest: !auth?.userId,
        });
      }
    }

    // 8. Legitimate Verified User: Return Official Score & Watermarked Master Questions for Review Mode
    const watermarkedReview = masterQuestions.map((q) => ({
      ...q,
      explanationVi: embedInvisibleWatermark(
        q.explanationVi || '',
        `UID_${auth?.userId || 'guest'}_${Date.now()}`
      ),
    }));

    const reviewClusters = clusterToeicQuestions(watermarkedReview) as ToeicClientQuestionCluster[];

    return NextResponse.json({
      success: true,
      scoreResult,
      reviewQuestions: watermarkedReview,
      reviewClusters: reviewClusters.length > 0 ? reviewClusters : undefined,
      reviewLocked: false,
      savedToHistory,
      isGuest: !auth?.userId,
    });
  } catch (err: unknown) {
    const sessionFailure = sessionErrorResponse(err);
    if (sessionFailure) return sessionFailure;
    const unavailable = rateLimitUnavailableResponse(err);
    if (unavailable) return unavailable;
    const msg = err instanceof Error ? err.message : 'Server error during submission';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
