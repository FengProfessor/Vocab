/**
 * Pure Study Completion Funnel Engine (View -> Start -> Complete & Mid-Lesson Drop-Off).
 *
 * Operates on already-fetched `feature_usage_events` rows (0 extra PostgREST queries)
 * and enforces monotonic unique-actor sets (viewActors >= startActors >= completeActors)
 * so conversion percentages stay strictly within 0..100% even when deep-links or
 * view deduplication occur.
 */

export interface FunnelEventInput {
  user_id: string | null;
  session_id: string;
  feature: string;
  event_type: string;
  mode?: string | null;
  created_at: string;
}

export interface StudyFunnelModuleDef {
  key: string;
  label: string;
  emoji: string;
}

export const CORE_STUDY_FUNNEL_MODULES: readonly StudyFunnelModuleDef[] = [
  { key: 'flashcard_learn', label: 'Học Từ Mới (Flashcard)', emoji: '📖' },
  { key: 'review', label: 'Ôn tập FSRS', emoji: '🔄' },
  { key: 'grammar', label: 'Lộ Trình & Bài Tập Ngữ Pháp', emoji: '📐' },
  { key: 'reading_library', label: 'Thư Viện Bài Đọc', emoji: '📚' },
  { key: 'speaking', label: 'Luyện Nói Phản Xạ AI', emoji: '🎙️' },
  { key: 'games', label: 'Đấu Trường & Sân Chơi Arena', emoji: '🎮' },
  { key: 'verb_drill', label: 'Quiz Nhớ Nhanh A·B·C·D', emoji: '⚡' },
  { key: 'toeic', label: 'Thi Thử & Luyện TOEIC', emoji: '🎯' },
  { key: 'vnu_bac_3', label: 'Thi Thử VNU Bậc 3', emoji: '🎓' },
  { key: 'vstep', label: 'Thi Thử VSTEP', emoji: '🏅' },
  { key: 'listening', label: 'Luyện Nghe Video', emoji: '🎧' },
  { key: 'daily_reading', label: 'Bài Đọc Hàng Ngày (AI)', emoji: '📰' },
] as const;

export interface StudyFunnelModuleStat {
  key: string;
  label: string;
  emoji: string;
  views: number;
  starts: number;
  completes: number;
  viewActors: number;
  startActors: number;
  completeActors: number;
  loggedInCompleters: number;
  guestCompleters: number;
  dropOffActors: number;
  viewToStartPct: number | null;
  startToCompletePct: number | null;
  dropOffRatePct: number | null;
  lastCompletedAt: string | null;
}

export interface StudyFunnelReport {
  totalViewActors: number;
  totalStartActors: number;
  totalCompleteActors: number;
  totalLoggedInCompleters: number;
  totalGuestCompleters: number;
  totalDropOffActors: number;
  totalStarts: number;
  totalCompletes: number;
  overallViewToStartPct: number | null;
  overallStartToCompletePct: number | null;
  overallDropOffRatePct: number | null;
  biggestDropOffModule: {
    key: string;
    label: string;
    emoji: string;
    dropOffActors: number;
    dropOffRatePct: number;
  } | null;
  highestCompletionModule: {
    key: string;
    label: string;
    emoji: string;
    completeActors: number;
    startToCompletePct: number;
  } | null;
  modules: StudyFunnelModuleStat[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function resolveActorKey(ev: FunnelEventInput): string | null {
  if (typeof ev.user_id === 'string' && ev.user_id.trim() !== '') {
    return `u:${ev.user_id.trim()}`;
  }
  if (typeof ev.session_id === 'string' && ev.session_id.trim() !== '') {
    return `s:${ev.session_id.trim()}`;
  }
  return null;
}

export function computeStudyFunnelTruth(
  events: readonly FunnelEventInput[],
  moduleDefs: readonly StudyFunnelModuleDef[] = CORE_STUDY_FUNNEL_MODULES,
): StudyFunnelReport {
  const moduleMap = new Map<
    string,
    {
      def: StudyFunnelModuleDef;
      order: number;
      views: number;
      starts: number;
      completes: number;
      viewActors: Set<string>;
      startActors: Set<string>;
      completeActors: Set<string>;
      loggedInCompleters: Set<string>;
      guestCompleters: Set<string>;
      lastCompletedAt: string | null;
    }
  >();

  moduleDefs.forEach((def, idx) => {
    moduleMap.set(def.key, {
      def,
      order: idx,
      views: 0,
      starts: 0,
      completes: 0,
      viewActors: new Set<string>(),
      startActors: new Set<string>(),
      completeActors: new Set<string>(),
      loggedInCompleters: new Set<string>(),
      guestCompleters: new Set<string>(),
      lastCompletedAt: null,
    });
  });

  const overallViewActors = new Set<string>();
  const overallStartActors = new Set<string>();
  const overallCompleteActors = new Set<string>();
  const overallLoggedInCompleters = new Set<string>();
  const overallGuestCompleters = new Set<string>();
  let totalStarts = 0;
  let totalCompletes = 0;

  for (const ev of events) {
    const bucket = moduleMap.get(ev.feature);
    if (!bucket) continue;

    const actor = resolveActorKey(ev);
    const isLoggedIn = typeof ev.user_id === 'string' && ev.user_id.trim() !== '';

    if (ev.event_type === 'view') {
      bucket.views += 1;
      if (actor) {
        bucket.viewActors.add(actor);
        overallViewActors.add(actor);
      }
    } else if (ev.event_type === 'click') {
      if (actor) {
        bucket.viewActors.add(actor);
        overallViewActors.add(actor);
      }
    } else if (ev.event_type === 'start') {
      bucket.starts += 1;
      totalStarts += 1;
      if (actor) {
        bucket.viewActors.add(actor);
        bucket.startActors.add(actor);
        overallViewActors.add(actor);
        overallStartActors.add(actor);
      }
    } else if (ev.event_type === 'complete') {
      bucket.completes += 1;
      totalCompletes += 1;
      if (!bucket.lastCompletedAt || ev.created_at > bucket.lastCompletedAt) {
        bucket.lastCompletedAt = ev.created_at;
      }
      if (actor) {
        bucket.viewActors.add(actor);
        bucket.startActors.add(actor);
        bucket.completeActors.add(actor);
        overallViewActors.add(actor);
        overallStartActors.add(actor);
        overallCompleteActors.add(actor);
        if (isLoggedIn) {
          bucket.loggedInCompleters.add(actor);
          overallLoggedInCompleters.add(actor);
        } else {
          bucket.guestCompleters.add(actor);
          overallGuestCompleters.add(actor);
        }
      }
    }
  }

  const modules: StudyFunnelModuleStat[] = Array.from(moduleMap.values())
    .map((b) => {
      const vCount = b.viewActors.size;
      const sCount = b.startActors.size;
      const cCount = b.completeActors.size;
      const dropOffActors = Math.max(0, sCount - cCount);
      const viewToStartPct = vCount > 0 ? round1((sCount / vCount) * 100) : null;
      const startToCompletePct = sCount > 0 ? round1((cCount / sCount) * 100) : null;
      const dropOffRatePct = sCount > 0 ? round1((dropOffActors / sCount) * 100) : null;

      return {
        key: b.def.key,
        label: b.def.label,
        emoji: b.def.emoji,
        views: b.views,
        starts: b.starts,
        completes: b.completes,
        viewActors: vCount,
        startActors: sCount,
        completeActors: cCount,
        loggedInCompleters: b.loggedInCompleters.size,
        guestCompleters: b.guestCompleters.size,
        dropOffActors,
        viewToStartPct,
        startToCompletePct,
        dropOffRatePct,
        lastCompletedAt: b.lastCompletedAt,
        _order: b.order,
      };
    })
    .sort(
      (a, b) =>
        b.startActors - a.startActors ||
        b.viewActors - a.viewActors ||
        a._order - b._order,
    )
    .map(({ _order: _unused, ...rest }) => rest);

  const totalViewActors = overallViewActors.size;
  const totalStartActors = overallStartActors.size;
  const totalCompleteActors = overallCompleteActors.size;
  const totalDropOffActors = Math.max(0, totalStartActors - totalCompleteActors);

  const overallViewToStartPct =
    totalViewActors > 0 ? round1((totalStartActors / totalViewActors) * 100) : null;
  const overallStartToCompletePct =
    totalStartActors > 0 ? round1((totalCompleteActors / totalStartActors) * 100) : null;
  const overallDropOffRatePct =
    totalStartActors > 0 ? round1((totalDropOffActors / totalStartActors) * 100) : null;

  const startedModules = modules.filter((m) => m.startActors > 0);

  let biggestDropOffModule: StudyFunnelReport['biggestDropOffModule'] = null;
  for (const m of startedModules) {
    if (m.dropOffActors <= 0 || m.dropOffRatePct === null) continue;
    if (
      !biggestDropOffModule ||
      m.dropOffActors > biggestDropOffModule.dropOffActors ||
      (m.dropOffActors === biggestDropOffModule.dropOffActors &&
        m.dropOffRatePct > biggestDropOffModule.dropOffRatePct)
    ) {
      biggestDropOffModule = {
        key: m.key,
        label: m.label,
        emoji: m.emoji,
        dropOffActors: m.dropOffActors,
        dropOffRatePct: m.dropOffRatePct,
      };
    }
  }

  let highestCompletionModule: StudyFunnelReport['highestCompletionModule'] = null;
  for (const m of startedModules) {
    if (m.completeActors <= 0 || m.startToCompletePct === null) continue;
    if (
      !highestCompletionModule ||
      m.startToCompletePct > highestCompletionModule.startToCompletePct ||
      (m.startToCompletePct === highestCompletionModule.startToCompletePct &&
        m.completeActors > highestCompletionModule.completeActors)
    ) {
      highestCompletionModule = {
        key: m.key,
        label: m.label,
        emoji: m.emoji,
        completeActors: m.completeActors,
        startToCompletePct: m.startToCompletePct,
      };
    }
  }

  return {
    totalViewActors,
    totalStartActors,
    totalCompleteActors,
    totalLoggedInCompleters: overallLoggedInCompleters.size,
    totalGuestCompleters: overallGuestCompleters.size,
    totalDropOffActors,
    totalStarts,
    totalCompletes,
    overallViewToStartPct,
    overallStartToCompletePct,
    overallDropOffRatePct,
    biggestDropOffModule,
    highestCompletionModule,
    modules,
  };
}
