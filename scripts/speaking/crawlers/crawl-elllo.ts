import * as fs from 'fs';
import * as path from 'path';
import {
  type CefrLevel,
  isStandardizedSpeakingLesson,
  type StandardizedSpeakingLesson,
} from '../../../src/types/speaking-curriculum';

export interface CrawlEllloOptions {
  offline?: boolean;
  level?: CefrLevel;
  limit?: number;
}

const ELLLO_SEED_PATH = path.resolve(
  process.cwd(),
  'scripts/speaking/seeds/elllo-seed.json',
);

export function loadEllloSeeds(): StandardizedSpeakingLesson[] {
  const raw = JSON.parse(fs.readFileSync(ELLLO_SEED_PATH, 'utf-8')) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('elllo-seed.json must contain a JSON array');
  }
  return raw.filter(isStandardizedSpeakingLesson);
}

export async function crawlElllo(
  options: CrawlEllloOptions = {},
): Promise<StandardizedSpeakingLesson[]> {
  const { offline = true, level, limit } = options;
  if (!offline) {
    throw new Error(
      'Live ELLLO crawling is disabled in this repository; run with { offline: true }.',
    );
  }
  let lessons = loadEllloSeeds();
  if (level) {
    lessons = lessons.filter((l) => l.cefrLevel === level);
  }
  if (typeof limit === 'number' && limit >= 0) {
    lessons = lessons.slice(0, limit);
  }
  return lessons;
}
