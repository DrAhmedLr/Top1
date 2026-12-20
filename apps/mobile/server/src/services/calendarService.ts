import { TRPCError } from '@trpc/server';

export function normalizeTimeZone(tz?: string | null): string {
  const candidate = (tz ?? 'UTC').trim() || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

export function localDayKey(date: Date, timeZone?: string | null): string {
  const tz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function localIsoWeekKey(date: Date, timeZone?: string | null): string {
  const dayKey = localDayKey(date, timeZone);
  const [y, m, d] = dayKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const isoDay = utc.getUTCDay() || 7; // Mon=1 .. Sun=7
  utc.setUTCDate(utc.getUTCDate() + 4 - isoDay);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function localWeekDayKeys(date: Date, timeZone?: string | null): string[] {
  const dayKey = localDayKey(date, timeZone);
  const [y, m, d] = dayKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const isoDay = utc.getUTCDay() || 7; // Mon=1 .. Sun=7
  const monday = new Date(utc.getTime() - (isoDay - 1) * 86400000);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(monday.getTime() + i * 86400000);
    days.push(dt.toISOString().slice(0, 10));
  }
  return days;
}

export function localDayDiff(earlierDayKey: string, laterDayKey: string): number {
  const [y1, m1, d1] = earlierDayKey.split('-').map(Number);
  const [y2, m2, d2] = laterDayKey.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export function computeNextStreak(params: {
  lastWorkoutAt: string | null | undefined;
  now: Date;
  timeZone?: string | null;
  currentStreak: number;
  graceHours?: number;
}): number {
  if (!params.lastWorkoutAt) return 1;
  const lastDate = new Date(params.lastWorkoutAt);
  if (Number.isNaN(lastDate.getTime())) return 1;

  const tz = normalizeTimeZone(params.timeZone);
  const today = localDayKey(params.now, tz);
  const lastDay = localDayKey(lastDate, tz);
  const diff = localDayDiff(lastDay, today);

  if (diff <= 0) return Math.max(1, params.currentStreak);
  if (diff === 1) return Math.max(0, params.currentStreak) + 1;

  const graceHours = params.graceHours ?? 48;
  const elapsedHours = (params.now.getTime() - lastDate.getTime()) / 3600000;
  if (diff === 2 && elapsedHours <= graceHours) {
    return Math.max(0, params.currentStreak) + 1;
  }

  return 1;
}

export function isWithinCurrentIsoWeek(
  isoTimestamp: string,
  now: Date,
  timeZone?: string | null
): boolean {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return false;
  return localIsoWeekKey(dt, timeZone) === localIsoWeekKey(now, timeZone);
}

export function safeMeasurementTimestamp(
  localDate: string,
  now: Date,
  timeZone?: string | null
): string {
  const trimmed = localDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Measurement date must use YYYY-MM-DD format.',
    });
  }
  const tz = normalizeTimeZone(timeZone);
  const today = localDayKey(now, tz);
  if (trimmed > today) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Measurement dates cannot be in the future.',
    });
  }
  if (trimmed === today) {
    return now.toISOString();
  }
  const noonUtc = Date.parse(`${trimmed}T12:00:00.000Z`);
  if (Number.isNaN(noonUtc)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Invalid measurement date.',
    });
  }
  return new Date(Math.min(noonUtc, now.getTime())).toISOString();
}

export function questPeriodKey(
  category: string,
  now: Date,
  timeZone?: string | null
): string {
  if (category === 'daily') return localDayKey(now, timeZone);
  if (category === 'weekly') return localIsoWeekKey(now, timeZone);
  return 'lifetime';
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}
