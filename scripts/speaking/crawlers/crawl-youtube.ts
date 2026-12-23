import * as fs from 'fs';
import * as path from 'path';
import {
  type CefrLevel,
  isStandardizedSpeakingLesson,
  type StandardizedSpeakingLesson,
} from '../../../src/types/speaking-curriculum';

export interface TimedTextCue {
  start: number;
  duration: number;
  text: string;
}

export interface CrawlYouTubeOptions {
  offline?: boolean;
  level?: CefrLevel;
  videoIds?: string[];
  limit?: number;
}

const YOUTUBE_SEED_PATH = path.resolve(
  process.cwd(),
  'scripts/speaking/seeds/youtube-seed.json',
);

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 10)),
    );
}

export function parseTimedTextXml(xml: string): TimedTextCue[] {
  const cues: TimedTextCue[] = [];
  const regex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const attrs = match[1] ?? '';
    const startMatch = attrs.match(/\bstart="([^"]+)"/i);
    const durMatch = attrs.match(/\bdur="([^"]+)"/i);
    const start = startMatch?.[1] ? Number.parseFloat(startMatch[1]) : 0;
    const duration = durMatch?.[1] ? Number.parseFloat(durMatch[1]) : 0;
    const text = decodeXmlEntities(match[2] ?? '').replace(/\s+/g, ' ').trim();
    if (Number.isFinite(start) && Number.isFinite(duration) && text.length > 0) {
      cues.push({ start, duration, text });
    }
  }
  return cues;
}

export function loadYouTubeSeeds(): StandardizedSpeakingLesson[] {
  const raw = JSON.parse(fs.readFileSync(YOUTUBE_SEED_PATH, 'utf-8')) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('youtube-seed.json must contain a JSON array');
  }
  return raw.filter(isStandardizedSpeakingLesson);
}

export async function crawlYouTube(
  options: CrawlYouTubeOptions = {},
): Promise<StandardizedSpeakingLesson[]> {
  const { offline = true, level, videoIds, limit } = options;
  if (!offline) {
    throw new Error(
      'Live YouTube crawling is disabled in this repository; run with { offline: true }.',
    );
  }
  let lessons = loadYouTubeSeeds();
  if (level) {
    lessons = lessons.filter((l) => l.cefrLevel === level);
  }
  if (videoIds && videoIds.length > 0) {
    const allowSet = new Set(videoIds);
    lessons = lessons.filter((l) =>
      allowSet.has(String(l.rawMetadata?.youtubeVideoId ?? '')),
    );
  }
  if (typeof limit === 'number' && limit >= 0) {
    lessons = lessons.slice(0, limit);
  }
  return lessons;
}
