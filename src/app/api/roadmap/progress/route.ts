import { sessionErrorResponse } from '@/lib/session-response';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { checkRateLimitAsync, getAuthUser, unauthorized } from '@/lib/api-security';
import { resolveStepAny, orderedStepIds, getRoadmapLevels, levelOrder, type RoadmapLevelId, type RoadmapTrack } from '@/lib/roadmap';
import { checkRoadmapLevelAccess, getEffectivePlan, type Plan } from '@/lib/entitlement';
import { creditRoadmapFromLibrary } from '@/lib/roadmap-credit';

const XP_PER_STEP = 15;
const XP_CHECKPOINT_BONUS = 30;
const CHECKPOINT_PASS_PCT = 80;

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const rl = await checkRateLimitAsync(`roadmap-progress:${auth.userId}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Quá nhiều yêu cầu cập nhật lộ trình. Vui lòng chờ.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetIn / 1000)) } },
      );
    }

    const body = await req.json();
    const stepId = typeof body?.stepId === 'string' ? body.stepId : '';
    const score = typeof body?.score === 'number' ? Math.round(body.score) : null;

    const resolved = resolveStepAny(stepId);
    if (!resolved) return NextResponse.json({ success: false, error: 'Step không tồn tại' }, { status: 400 });
    const { entry, track } = resolved;
    const ORDER = levelOrder(track);

    const supabase = createServiceClient();

    // Wave 1: Read enrollment, existing step state, and profile (for CEFR plan check) in parallel
    const [byTrackRes, existingStepRes, profileRes] = await Promise.all([
      supabase
        .from('user_roadmap')
        .select('level_id, track')
        .eq('user_id', auth.userId)
        .eq('track', track)
        .maybeSingle(),
      supabase
        .from('user_roadmap_steps')
        .select('status, score')
        .eq('user_id', auth.userId)
        .eq('step_id', stepId)
        .maybeSingle(),
      track === 'cefr'
        ? supabase.from('profiles').select('plan, plan_expires_at').eq('id', auth.userId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    let enrollRow: { level_id: string; track: string | null } | null = byTrackRes.data;
    let isLegacyNullTrackRow = false;
    if (!enrollRow) {
      const { data: legacy } = await supabase
        .from('user_roadmap')
        .select('level_id, track')
        .eq('user_id', auth.userId)
        .is('track', null)
        .maybeSingle();
      if (legacy && track === 'cefr') {
        enrollRow = legacy;
        isLegacyNullTrackRow = true;
      }
    }
    if (!enrollRow) {
      return NextResponse.json({ success: false, error: 'Chưa ghi danh lộ trình này' }, { status: 400 });
    }

    if (track === 'cefr') {
      const profile = profileRes.data;
      const plan = getEffectivePlan(
        profile?.plan as Plan | undefined,
        profile?.plan_expires_at as string | null | undefined,
      );
      const levelAccess = checkRoadmapLevelAccess(plan, entry.level.id as 'A0' | 'A1' | 'A2' | 'B1' | 'B2');
      if (!levelAccess.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Cấp ${entry.level.id} thuộc gói Pro. Nâng cấp để mở toàn bộ lộ trình A2 → B2 nhé!`,
            data: { upgradeTo: levelAccess.upgradeTo },
          },
          { status: 403 },
        );
      }
    }

    if (
      (entry.step.type === 'checkpoint' || entry.step.type === 'exam' || entry.step.type === 'toeic-mini-test') &&
      (score === null || score < CHECKPOINT_PASS_PCT)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Bài kiểm tra cần đạt ≥${CHECKPOINT_PASS_PCT}% (hiện tại ${score ?? 0}%). Ôn lại chặng rồi thử lại nhé!`,
        },
        { status: 422 },
      );
    }

    const startIdx = ORDER.indexOf(enrollRow.level_id as RoadmapLevelId);
    const stepLevelIdx = ORDER.indexOf(entry.level.id);
    if (stepLevelIdx >= startIdx) {
      const levels = getRoadmapLevels(track);
      const levelOfStep = new Map<string, number>();
      for (const level of levels) {
        const idx = ORDER.indexOf(level.id);
        for (const unit of level.units) for (const step of unit.steps) levelOfStep.set(step.id, idx);
      }
      const scoped = orderedStepIds(track).filter((id) => (levelOfStep.get(id) ?? 0) >= startIdx);
      const position = scoped.indexOf(stepId);
      const priorIds = scoped.slice(0, position);
      if (priorIds.length > 0) {
        const { data: allDoneRows } = await supabase
          .from('user_roadmap_steps')
          .select('step_id')
          .eq('user_id', auth.userId)
          .eq('status', 'completed');
        await creditRoadmapFromLibrary(
          supabase,
          auth.userId,
          track,
          enrollRow.level_id as RoadmapLevelId,
          new Set((allDoneRows ?? []).map((r) => r.step_id as string)),
        );

        const { data: doneRows } = await supabase
          .from('user_roadmap_steps')
          .select('step_id')
          .eq('user_id', auth.userId)
          .eq('status', 'completed')
          .in('step_id', priorIds);
        const doneSet = new Set((doneRows ?? []).map((r) => r.step_id));
        const missing = priorIds.filter((id) => !doneSet.has(id));
        if (missing.length > 0) {
          return NextResponse.json(
            {
              success: false,
              error: 'Chặng này chưa mở — hoàn thành các bước trước đã nhé!',
              data: { missingSteps: missing.slice(0, 5) },
            },
            { status: 400 },
          );
        }
      }
    }

    const alreadyCompleted = existingStepRes.data?.status === 'completed';
    const bestScore =
      score !== null && typeof existingStepRes.data?.score === 'number'
        ? Math.max(score, existingStepRes.data.score)
        : score ?? existingStepRes.data?.score ?? null;

    const { error: upsertErr } = await supabase.from('user_roadmap_steps').upsert(
      {
        user_id: auth.userId,
        step_id: stepId,
        status: 'completed',
        score: bestScore,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,step_id' },
    );
    if (upsertErr) throw new Error(upsertErr.message);

    // Scope current_unit_id strictly to the target track (never overwrite other enrolled tracks)
    const unitUpdateQuery = supabase
      .from('user_roadmap')
      .update({
        current_unit_id: entry.unit.id,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', auth.userId);

    const { error: unitErr } = isLegacyNullTrackRow
      ? await unitUpdateQuery.is('track', null)
      : await unitUpdateQuery.eq('track', track);
    if (unitErr) console.error('[Roadmap] update current_unit failed:', unitErr.message);

    const isBig = entry.step.type === 'checkpoint' || entry.step.type === 'exam';
    const xp = alreadyCompleted ? 0 : isBig ? XP_PER_STEP + XP_CHECKPOINT_BONUS : XP_PER_STEP;
    if (xp > 0) {
      const { error: xpError } = await supabase.rpc('award_xp', { p_user_id: auth.userId, p_xp: xp });
      if (xpError) console.error('[Gamification] award_xp failed:', xpError.message);
    }

    const unitCompleted = isBig;
    const levelCompleted = unitCompleted && entry.unit.index === entry.level.units.length;

    return NextResponse.json({
      success: true,
      data: { stepId, xpAwarded: xp, unitCompleted, levelCompleted, levelId: entry.level.id },
    });
  } catch (err) {
    const sessionFailure = sessionErrorResponse(err);
    if (sessionFailure) return sessionFailure;
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
