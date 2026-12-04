/**
 * Maps calendar time onto the plan's months. The plan's N months are pre-computed, and they follow the calendar:
 * month 1 is the calendar month the plan starts in — or the next one when it starts after the 15th, so a plan made on
 * 30 November is "Dicembre" and its first days simply count into it — and every following month is the next calendar
 * month. So the month shown, its name and its progress always move with today's date.
 */
const DAY_MS = 86_400_000;

type Started = string | number;

/** The calendar month the plan's month 1 is named after (local time, first day). */
function anchorMonth(startedAt: Started): Date {
  const s = new Date(startedAt);
  return new Date(s.getFullYear(), s.getMonth() + (s.getDate() > 15 ? 1 : 0), 1);
}

/** Start (inclusive) and end (exclusive) of plan month `monthIndex`; month 1 starts the day the plan starts. */
export function planMonthBounds(startedAt: Started, monthIndex: number): { start: Date; end: Date } {
  const a = anchorMonth(startedAt);
  const s = new Date(startedAt);
  const start = monthIndex <= 1 ? new Date(s.getFullYear(), s.getMonth(), s.getDate()) : new Date(a.getFullYear(), a.getMonth() + monthIndex - 1, 1);
  const end = new Date(a.getFullYear(), a.getMonth() + Math.max(1, monthIndex), 1);
  return { start, end };
}

/** The calendar date of the first day of plan month `monthIndex`, named month (e.g. 1 → its anchor month). */
export function planMonthCalendar(startedAt: Started, monthIndex: number): Date {
  const a = anchorMonth(startedAt);
  return new Date(a.getFullYear(), a.getMonth() + monthIndex - 1, 1);
}

/** The plan month a moment falls in, clamped to the plan. */
export function monthIndexAt(plan: { generatedAt: string; durationMonths: number }, atMs: number): number {
  const a = anchorMonth(plan.generatedAt);
  const at = new Date(atMs);
  const idx = (at.getFullYear() - a.getFullYear()) * 12 + (at.getMonth() - a.getMonth()) + 1;
  return Math.min(Math.max(idx, 1), Math.max(1, plan.durationMonths));
}

export function currentMonthIndex(plan: { generatedAt: string; durationMonths: number }): number {
  return monthIndexAt(plan, Date.now());
}

/** How far a moment is through the plan month it falls in. */
export function monthProgressAt(plan: { generatedAt: string; durationMonths: number }, atMs: number): { dayInMonth: number; fraction: number } {
  const { start, end } = planMonthBounds(plan.generatedAt, monthIndexAt(plan, atMs));
  const span = end.getTime() - start.getTime();
  const into = Math.min(span, Math.max(0, atMs - start.getTime()));
  return { dayInMonth: Math.max(1, Math.min(Math.round(span / DAY_MS), Math.floor(into / DAY_MS) + 1)), fraction: span > 0 ? into / span : 0 };
}

/** How far the user has progressed through the *current* month. */
export function currentMonthProgress(plan: { generatedAt: string; durationMonths: number }): { dayInMonth: number; fraction: number } {
  return monthProgressAt(plan, Date.now());
}

/** Months lived so far, as a decimal (e.g. 1.4 = month 1 done, 40% into month 2). */
export function elapsedMonthsAt(plan: { generatedAt: string; durationMonths: number }, atMs: number): number {
  const idx = monthIndexAt(plan, atMs);
  return Math.min(plan.durationMonths, idx - 1 + monthProgressAt(plan, atMs).fraction);
}

/**
 * Same progress, but for whichever month the user is browsing: months already lived read as done, months not reached
 * yet as untouched.
 */
export function monthProgress(plan: { generatedAt: string; durationMonths: number }, monthIndex: number): { dayInMonth: number; fraction: number } {
  const current = currentMonthIndex(plan);
  if (monthIndex < current) return { dayInMonth: 30, fraction: 1 };
  if (monthIndex > current) return { dayInMonth: 0, fraction: 0 };
  return currentMonthProgress(plan);
}

/** When month `monthIndex` ends (the first day of the next calendar month) and how many days are left until then, at least 1. */
export function monthEndInfo(plan: { generatedAt: string }, monthIndex: number): { end: Date; daysLeft: number } {
  const { end } = planMonthBounds(plan.generatedAt, monthIndex);
  return { end, daysLeft: Math.max(1, Math.ceil((end.getTime() - Date.now()) / DAY_MS)) };
}
