import type { HealthDay } from './types';

/** Days averaged for the questionnaire's "how many steps a day" (most recent first, today excluded: it is not over). */
const WINDOW_DAYS = 14;
/** Fewer measured days than this and the average is not trusted: the person answers by hand. */
const MIN_DAYS = 4;

/** Average daily steps over the last two weeks of the health store, or null with too few measured days. */
export function averageDailySteps(days: Record<string, HealthDay>, today: string): { average: number; days: number } | null {
  const measured = Object.values(days)
    .filter((d) => d.date < today && (d.steps ?? 0) > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, WINDOW_DAYS);
  if (measured.length < MIN_DAYS) return null;
  return { average: Math.round(measured.reduce((s, d) => s + (d.steps ?? 0), 0) / measured.length), days: measured.length };
}

/** The questionnaire's `dailySteps` option for an average. */
export function stepsBucket(average: number): 'lt3000' | '3000-5000' | '5000-8000' | '8000-12000' | 'gt12000' {
  if (average < 3000) return 'lt3000';
  if (average < 5000) return '3000-5000';
  if (average < 8000) return '5000-8000';
  if (average < 12000) return '8000-12000';
  return 'gt12000';
}
