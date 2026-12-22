import type { LeaderboardPeriod, PeriodWindow } from './types';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

interface VnParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dayOfWeek: number; // 0=Sun..6=Sat
}

function getVnParts(date: Date): VnParts {
  const shifted = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

/** Convert a VN calendar date (YYYY-MM-DD 00:00:00+07:00) to UTC Date. */
function vnMidnightUtc(year: number, month1Based: number, day: number): Date {
  const utcMs = Date.UTC(year, month1Based - 1, day, 0, 0, 0, 0) - VN_OFFSET_MS;
  return new Date(utcMs);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const LEADERBOARD_PERIODS: ReadonlyArray<{
  id: LeaderboardPeriod;
  label: string;
  shortLabel: string;
}> = [
  { id: 'day', label: 'Hôm nay', shortLabel: 'Ngày' },
  { id: 'week', label: 'Tuần này', shortLabel: 'Tuần' },
  { id: 'month', label: 'Tháng này', shortLabel: 'Tháng' },
  { id: 'quarter', label: 'Quý này', shortLabel: 'Quý' },
  { id: 'year', label: 'Năm nay', shortLabel: 'Năm' },
];

export function isValidPeriod(value: string | null | undefined): value is LeaderboardPeriod {
  return value === 'day' || value === 'week' || value === 'month' || value === 'quarter' || value === 'year';
}

export function getPeriodWindow(period: LeaderboardPeriod, now: Date = new Date()): PeriodWindow {
  const vn = getVnParts(now);
  let startUtc: Date;
  let endUtc: Date;
  let labelVi = '';
  let subLabelVi = '';

  if (period === 'day') {
    startUtc = vnMidnightUtc(vn.year, vn.month, vn.day);
    endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
    labelVi = 'BXH Ngày';
    subLabelVi = `${pad2(vn.day)}/${pad2(vn.month)}/${vn.year}`;
  } else if (period === 'week') {
    // ISO Week: Monday (1) -> Sunday (0)
    const offsetFromMonday = (vn.dayOfWeek + 6) % 7;
    const mondayBase = vnMidnightUtc(vn.year, vn.month, vn.day - offsetFromMonday);
    startUtc = mondayBase;
    endUtc = new Date(mondayBase.getTime() + 7 * 24 * 60 * 60 * 1000);
    const endVn = getVnParts(new Date(endUtc.getTime() - 1000));
    const startVn = getVnParts(startUtc);
    labelVi = 'BXH Tuần';
    subLabelVi = `${pad2(startVn.day)}/${pad2(startVn.month)} – ${pad2(endVn.day)}/${pad2(endVn.month)}`;
  } else if (period === 'month') {
    startUtc = vnMidnightUtc(vn.year, vn.month, 1);
    const nextMonthYear = vn.month === 12 ? vn.year + 1 : vn.year;
    const nextMonth = vn.month === 12 ? 1 : vn.month + 1;
    endUtc = vnMidnightUtc(nextMonthYear, nextMonth, 1);
    labelVi = 'BXH Tháng';
    subLabelVi = `Tháng ${pad2(vn.month)}/${vn.year}`;
  } else if (period === 'quarter') {
    const q = Math.floor((vn.month - 1) / 3) + 1;
    const qStartMonth = (q - 1) * 3 + 1;
    const nextQMonth = qStartMonth + 3;
    const nextQYear = nextQMonth > 12 ? vn.year + 1 : vn.year;
    const normalizedNextMonth = nextQMonth > 12 ? 1 : nextQMonth;
    startUtc = vnMidnightUtc(vn.year, qStartMonth, 1);
    endUtc = vnMidnightUtc(nextQYear, normalizedNextMonth, 1);
    labelVi = 'BXH Quý';
    subLabelVi = `Quý ${q}/${vn.year}`;
  } else {
    startUtc = vnMidnightUtc(vn.year, 1, 1);
    endUtc = vnMidnightUtc(vn.year + 1, 1, 1);
    labelVi = 'BXH Năm';
    subLabelVi = `Năm ${vn.year}`;
  }

  return {
    period,
    labelVi,
    subLabelVi,
    startIso: startUtc.toISOString(),
    endIso: endUtc.toISOString(),
    resetInMs: Math.max(0, endUtc.getTime() - now.getTime()),
  };
}

export function formatResetCountdown(ms: number): string {
  if (ms <= 0) return 'Sắp làm mới';
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days} ngày ${hours} giờ`;
  if (hours > 0) return `${hours} giờ ${mins} phút`;
  return `${Math.max(1, mins)} phút`;
}
