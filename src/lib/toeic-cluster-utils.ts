import type {
  ToeicClientQuestion,
  ToeicClientQuestionCluster,
  ToeicClusterType,
  ToeicPart,
  ToeicQuestionCluster,
  ToeicSanitizedQuestion,
  ToeicSanitizedQuestionCluster,
  ToeicUnifiedQuestion,
} from '@/types/toeic';

/**
 * Pure TOEIC Part 3 & Part 4 clustering and cluster sanitization helpers.
 * Zero static dataset JSON imports so client exam components never pull
 * server-side TOEIC question banks into browser bundles.
 */
export function getToeicClusterForQuestion<
  T extends ToeicUnifiedQuestion | ToeicSanitizedQuestion | ToeicClientQuestion = ToeicUnifiedQuestion,
>(
  arg1: number | T[],
  arg2?: number | T[],
): {
  clusterId: string;
  groupId: string;
  testId?: string;
  part: ToeicPart;
  clusterType: ToeicClusterType;
  startQuestionNumber: number;
  endQuestionNumber: number;
  audioUrl: string;
  imageUrl?: string | null;
  transcript?: string | null;
  explanationVi?: string | null;
  questions: T[];
} | null {
  let qnum = -1;
  let questions: T[] = [];

  if (typeof arg1 === 'number') {
    qnum = arg1;
    questions = Array.isArray(arg2) ? arg2 : [];
  } else {
    questions = Array.isArray(arg1) ? arg1 : [];
    qnum = typeof arg2 === 'number' ? arg2 : -1;
  }

  if (!Number.isInteger(qnum) || qnum <= 0) return null;
  if (!Array.isArray(questions) || questions.length === 0) return null;

  let part: ToeicPart = 3;
  let start = 32;
  let end = 34;

  const targetQ = questions.find((q) => q.questionNumber === qnum);

  if (targetQ) {
    if (targetQ.part !== 3 && targetQ.part !== 4) {
      return null;
    }

    part = targetQ.part;
    const isRelative = questions.some((q) => q.part === part && q.questionNumber === 1);

    if (isRelative) {
      const clusterIdx = Math.floor((qnum - 1) / 3);
      start = 1 + clusterIdx * 3;
      end = start + 2;
    } else if (part === 3) {
      if (qnum < 32 || qnum > 70) return null;
      const clusterIdx = Math.floor((qnum - 32) / 3);
      start = 32 + clusterIdx * 3;
      end = start + 2;
    } else {
      if (qnum < 71 || qnum > 100) return null;
      const clusterIdx = Math.floor((qnum - 71) / 3);
      start = 71 + clusterIdx * 3;
      end = start + 2;
    }
  } else if (qnum >= 32 && qnum <= 70) {
    part = 3;
    const clusterIdx = Math.floor((qnum - 32) / 3);
    start = 32 + clusterIdx * 3;
    end = start + 2;
  } else if (qnum >= 71 && qnum <= 100) {
    part = 4;
    const clusterIdx = Math.floor((qnum - 71) / 3);
    start = 71 + clusterIdx * 3;
    end = start + 2;
  } else {
    return null;
  }

  const childQuestions = questions
    .filter((q) => q.part === part && q.questionNumber >= start && q.questionNumber <= end)
    .sort((a, b) => a.questionNumber - b.questionNumber);

  if (childQuestions.length === 0) return null;

  const firstQ = childQuestions[0];
  const audioUrl = childQuestions.find((q) => q.audioUrl)?.audioUrl || '';
  const imageUrl = childQuestions.find((q) => q.imageUrl)?.imageUrl || null;
  const transcript = (childQuestions.find((q) => (q as { transcript?: string | null }).transcript) as { transcript?: string | null } | undefined)?.transcript || null;
  const explanationVi = (childQuestions.find((q) => (q as { explanationVi?: string | null }).explanationVi) as { explanationVi?: string | null } | undefined)?.explanationVi || null;

  const hasEmptyPrompts = childQuestions.every(
    (q) => !q.prompt || q.prompt.trim() === '' || q.prompt === null,
  );
  const clusterType: ToeicClusterType =
    hasEmptyPrompts && imageUrl ? 'scanned_image' : 'text_dialogue';

  const clusterId = `cluster-${firstQ.testId || 'test'}-p${part}-q${start}-${end}`;

  return {
    clusterId,
    groupId: clusterId,
    testId: firstQ.testId,
    part,
    clusterType,
    startQuestionNumber: start,
    endQuestionNumber: end,
    audioUrl,
    imageUrl,
    transcript,
    explanationVi,
    questions: childQuestions,
  };
}

/**
 * Resolves the 3-question client cluster for Part 3 or Part 4 questions.
 */
export function getToeicClientClusterForQuestion(
  arg1: number | ToeicClientQuestion[],
  arg2?: number | ToeicClientQuestion[],
): ToeicClientQuestionCluster | null {
  return getToeicClusterForQuestion<ToeicClientQuestion>(
    arg1 as ToeicClientQuestion[],
    arg2 as number,
  ) as ToeicClientQuestionCluster | null;
}

/**
 * Partitions listening questions into Part 3 and Part 4 clusters (up to 23 clusters).
 */
export function clusterToeicQuestions<
  T extends ToeicUnifiedQuestion | ToeicSanitizedQuestion | ToeicClientQuestion,
>(
  questions: T[],
): Array<{
  clusterId: string;
  groupId: string;
  testId?: string;
  part: ToeicPart;
  clusterType: ToeicClusterType;
  startQuestionNumber: number;
  endQuestionNumber: number;
  audioUrl: string;
  imageUrl?: string | null;
  transcript?: string | null;
  explanationVi?: string | null;
  questions: T[];
}> {
  if (!questions || !Array.isArray(questions) || questions.length === 0) return [];

  const clusters: Array<{
    clusterId: string;
    groupId: string;
    testId?: string;
    part: ToeicPart;
    clusterType: ToeicClusterType;
    startQuestionNumber: number;
    endQuestionNumber: number;
    audioUrl: string;
    imageUrl?: string | null;
    transcript?: string | null;
    explanationVi?: string | null;
    questions: T[];
  }> = [];

  const p3Questions = questions.filter((q) => q.part === 3);
  const p4Questions = questions.filter((q) => q.part === 4);

  if (p3Questions.length > 0) {
    const isP3Relative = p3Questions.some((q) => q.questionNumber === 1);
    if (isP3Relative) {
      const maxP3 = Math.max(...p3Questions.map((q) => q.questionNumber));
      for (let qnum = 1; qnum <= maxP3; qnum += 3) {
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    } else {
      for (let i = 0; i < 13; i++) {
        const qnum = 32 + i * 3;
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    }
  }

  if (p4Questions.length > 0) {
    const isP4Relative = p4Questions.some((q) => q.questionNumber === 1);
    if (isP4Relative) {
      const maxP4 = Math.max(...p4Questions.map((q) => q.questionNumber));
      for (let qnum = 1; qnum <= maxP4; qnum += 3) {
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const qnum = 71 + i * 3;
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    }
  }

  return clusters;
}

/**
 * Strips sensitive data from a question cluster for client delivery (Zero Bulk Leaks).
 */
export function stripSensitiveClusterData(
  cluster: ToeicQuestionCluster,
): ToeicSanitizedQuestionCluster {
  return {
    clusterId: cluster.clusterId,
    groupId: cluster.groupId || cluster.clusterId,
    testId: cluster.testId,
    part: cluster.part,
    clusterType: cluster.clusterType,
    startQuestionNumber: cluster.startQuestionNumber,
    endQuestionNumber: cluster.endQuestionNumber,
    audioUrl: cluster.audioUrl,
    imageUrl: cluster.imageUrl,
    questions: cluster.questions.map((q) => {
      const sanitized = {
        ...q,
        options: q.options ? q.options.map((o) => ({ ...o })) : [],
      } as Record<string, unknown>;
      delete sanitized.correctAnswer;
      delete sanitized.explanationVi;
      delete sanitized.transcript;
      delete sanitized.passageTranslationVi;
      delete sanitized.dichNghia;
      return sanitized as unknown as ToeicSanitizedQuestion;
    }),
  };
}
