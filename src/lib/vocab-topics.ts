/**
 * Vocab Topics Lightweight Catalog & Dynamic Loader
 *
 * Provides:
 * 1. Synchronous lightweight topic index for topic switcher dropdown & headers (~14KB JSON, zero word arrays).
 * 2. Asynchronous on-demand loader for individual topic word lists via /api/vocab/topic?id=...
 *    without bundling the 2.7MB vocab-stages-v1.json dataset into client chunks.
 * 3. In-memory topic cache with in-flight request deduplication.
 */

import vocabTopicsIndexData from '@/data/roadmap/vocab-topics-index.json';
import type { VocabStageItem, VocabStageTopic } from '@/lib/vocab-stages';

export interface VocabTopicMeta {
  id: string;
  stage: 1 | 2 | 3;
  index: number;
  title: string;
  titleEn: string;
  icon: string;
  badge: string;
  description: string;
  wordCount: number;
}

export type { VocabStageItem, VocabStageTopic };

const topicsIndex = vocabTopicsIndexData as VocabTopicMeta[];
const topicMemoryCache = new Map<string, VocabStageTopic>();
const topicInflightCache = new Map<string, Promise<VocabStageTopic | null>>();

export function getAllVocabTopicsIndex(): VocabTopicMeta[] {
  return topicsIndex;
}

export function getAllVocabTopics(): VocabTopicMeta[] {
  return topicsIndex;
}

export function getVocabTopicsByStage(stage: 1 | 2 | 3): VocabTopicMeta[] {
  return topicsIndex.filter((t) => t.stage === stage);
}

export function getVocabTopicMeta(topicId: string): VocabTopicMeta | null {
  if (!topicId) return null;
  const norm = topicId.trim().toLowerCase();
  return topicsIndex.find((t) => t.id.toLowerCase() === norm) ?? null;
}

export async function loadVocabTopic(topicId: string): Promise<VocabStageTopic | null> {
  if (!topicId) return null;
  const norm = topicId.trim().toLowerCase();

  const hit = topicMemoryCache.get(norm);
  if (hit) return hit;

  const inflight = topicInflightCache.get(norm);
  if (inflight) return inflight;

  const reqPromise = (async (): Promise<VocabStageTopic | null> => {
    try {
      const res = await fetch(`/api/vocab/topic?id=${encodeURIComponent(norm)}`);
      if (res.ok) {
        const data = (await res.json()) as { topic?: VocabStageTopic };
        if (data?.topic && Array.isArray(data.topic.words)) {
          topicMemoryCache.set(norm, data.topic);
          return data.topic;
        }
      }
    } catch (err) {
      console.warn('[loadVocabTopic] API route fetch failed:', err);
    }
    return null;
  })().finally(() => {
    topicInflightCache.delete(norm);
  });

  topicInflightCache.set(norm, reqPromise);
  return reqPromise;
}
