import * as fs from 'fs';
import * as path from 'path';
import {
  type CefrLevel,
  isStandardizedSpeakingLesson,
  type StandardizedSpeakingLesson,
} from '../../../src/types/speaking-curriculum';

export interface CrawlTalkEnglishOptions {
  offline?: boolean;
  level?: CefrLevel;
  limit?: number;
}

const TALKENGLISH_SEED_PATH = path.resolve(
  process.cwd(),
  'scripts/speaking/seeds/talkenglish-seed.json',
);

export function loadTalkEnglishSeeds(): StandardizedSpeakingLesson[] {
  const raw = JSON.parse(fs.readFileSync(TALKENGLISH_SEED_PATH, 'utf-8')) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('talkenglish-seed.json must contain a JSON array');
  }
  return raw.filter(isStandardizedSpeakingLesson);
}

export async function crawlTalkEnglish(
  options: CrawlTalkEnglishOptions = {},
): Promise<StandardizedSpeakingLesson[]> {
  const { offline = true, level, limit } = options;
  if (!offline) {
    throw new Error(
      'Live TalkEnglish crawling is disabled in this repository; run with { offline: true }.',
    );
  }
  let lessons = loadTalkEnglishSeeds();
  if (level) {
    lessons = lessons.filter((l) => l.cefrLevel === level);
  }
  if (typeof limit === 'number' && limit >= 0) {
    lessons = lessons.slice(0, limit);
  }
  return lessons;
}
