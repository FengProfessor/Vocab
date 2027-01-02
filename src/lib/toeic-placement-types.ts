import type { ToeicCefrLevel, ToeicOptionKey, ToeicPart } from '@/types/toeic';
import type { ToeicLearningTrack, ToeicTargetBand } from '@/lib/use-toeic-encyclopedia';

export type PlacementMode = 'lr' | 'reading_only';
export type PlacementRoute = 'foundation' | 'intermediate' | 'advanced';
export type PlacementTier = 'foundation' | 'easy' | 'medium' | 'hard';
export type PlacementDailyMinutes = 15 | 30 | 45;
export type PlacementAreaKey = 'foundation' | 'p1' | 'p2' | 'p34' | 'p5' | 'p6' | 'p7';

export interface PlacementClientOption {
  key: ToeicOptionKey;
  text: string;
}

export interface PlacementClientQuestion {
  id: string;
  questionNumber: number; // display index 1..N inside placement test
  part: ToeicPart;
  isFoundation?: boolean;
  tier: PlacementTier;
  prompt: string;
  options: PlacementClientOption[];
  audioUrl?: string;
  imageUrl?: string;
  clusterId?: string;
  passage?: string; // ONLY populated for Part 6-7 (NEVER Part 1-4!)
}

export interface PlacementClientGroup {
  groupId: string;
  part: ToeicPart;
  isFoundation?: boolean;
  tier: PlacementTier;
  audioUrl?: string;
  imageUrl?: string;
  passage?: string; // ONLY populated for Part 6-7
  questions: PlacementClientQuestion[];
}

export interface PlacementCorpusStats {
  testsLoaded: number;
  totalQuestions: number;
  foundationCount: number;
}

export interface PlacementStartRequest {
  mode: PlacementMode;
  targetBand?: ToeicTargetBand;
  dailyMinutes?: PlacementDailyMinutes;
  learningTrack?: ToeicLearningTrack;
  excludeIds?: string[];
}

export interface PlacementStartResponse {
  success: true;
  sessionToken: string;
  mode: PlacementMode;
  corpusStats: PlacementCorpusStats;
  stage1Groups: PlacementClientGroup[];
  stage1QuestionCount: number;
}

export interface PlacementStage2Request {
  sessionToken: string;
  stage1Answers: Record<string, ToeicOptionKey | 'SKIP'>;
}

export interface PlacementStage2Response {
  success: true;
  sessionToken: string;
  route: PlacementRoute;
  routeLabelVi: string;
  routeReasonVi: string;
  stage1Summary: {
    answeredCount: number;
    skippedCount: number;
    correctCount: number;
    totalCount: number;
    foundationCorrect: number;
    foundationTotal: number;
  };
  stage2Groups: PlacementClientGroup[];
  stage2QuestionCount: number;
}

export interface PlacementSubmitRequest {
  sessionToken: string;
  stage1Answers: Record<string, ToeicOptionKey | 'SKIP'>;
  stage2Answers: Record<string, ToeicOptionKey | 'SKIP'>;
  targetBand?: ToeicTargetBand;
  dailyMinutes?: PlacementDailyMinutes;
  learningTrack?: ToeicLearningTrack;
}

export interface PlacementAreaStat {
  key: PlacementAreaKey;
  labelVi: string;
  correct: number;
  answered: number;
  skipped: number;
  total: number;
  accuracyPct: number;
  recommendedHref: string;
  recommendedLabel: string;
}

export interface PlacementRoadmapStep {
  step: 1 | 2 | 3 | 4;
  titleVi: string;
  durationLabel: string;
  detailVi: string;
  href: string;
  ctaLabel: string;
}

export interface PlacementReviewItem {
  id: string;
  stage: 1 | 2;
  questionNumber: number;
  part: ToeicPart;
  isFoundation?: boolean;
  tier: PlacementTier;
  prompt: string;
  passage?: string;
  transcript?: string;
  audioUrl?: string;
  imageUrl?: string;
  options: PlacementClientOption[];
  correctAnswer: ToeicOptionKey;
  userAnswer: ToeicOptionKey | null;
  skipped: boolean;
  isCorrect: boolean;
  explanationVi: string;
  grammarTopicSlug?: string;
}

export interface PlacementResultPayload {
  takenAt: string;
  mode: PlacementMode;
  route: PlacementRoute;
  estimatedTotal: number;
  rangeMin: number;
  rangeMax: number;
  estimatedListening: number;
  estimatedReading: number;
  cefr: ToeicCefrLevel;
  cefrTitleVi: string;
  cefrSummaryVi: string;
  recommendedBand: ToeicTargetBand;
  targetBand: ToeicTargetBand;
  dailyMinutes: PlacementDailyMinutes;
  learningTrack: ToeicLearningTrack;
  questionsCount: number;
  correctCount: number;
  skippedCount: number;
  areaStats: PlacementAreaStat[];
  weakAreas: PlacementAreaStat[];
  roadmapSteps: PlacementRoadmapStep[];
  reviewItems: PlacementReviewItem[];
  recentQuestionIds: string[];
  corpusStats: PlacementCorpusStats;
}

export interface PlacementSubmitResponse {
  success: true;
  result: PlacementResultPayload;
}
