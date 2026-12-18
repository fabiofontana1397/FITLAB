import { useMemo } from 'react';

import type { WeightPoint } from '@/components/ui/goal-trend-chart';
import { addDaysISO, currentWeekDates, dayOfMonth, daysAgoISO, formatDayMonth, isoMondayIndex, monthShortLabel, weekdayShort } from '@/lib/mock/dates';
import type { BodyMetricSnapshot } from '@/lib/mock/types';

export type WeightRange = 'settimana' | 'mese' | 'anno';

/** Whether each point in a range's series represents a single day or a
 * whole month — feeds GoalTrendChart's period-caption wording. */
export function weightDateGranularity(range: WeightRange): 'day' | 'month' {
  return range === 'anno' ? 'month' : 'day';
}

/** The days the user actually weighed in (a day's several entries averaged),
 * oldest first — the last `count` only when given, otherwise all of them: only
 * tracked days, so a gap of untracked days never leaves the chart empty.
 * Feeds the Progress page's weight chart. */
export function useRecentWeightSeries(bodyEntries: BodyMetricSnapshot[], count?: number): WeightPoint[] {
  return useMemo<WeightPoint[]>(() => {
    const byDate = new Map<string, number[]>();
    for (const e of bodyEntries) {
      const bucket = byDate.get(e.date) ?? [];
      bucket.push(e.weightKg);
      byDate.set(e.date, bucket);
    }
    return [...byDate.keys()]
      .sort()
      .slice(count != null ? -count : 0)
      .map((date) => {
        const values = byDate.get(date) ?? [];
        return { xLabel: `${dayOfMonth(date)}`, value: Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 10) / 10, date };
      });
  }, [bodyEntries, count]);
}

/** Builds the fixed set of axis slots a weight trend chart shows for the
 * selected range — days of this week, days of this month, months of this
 * year — each slot keeping its gridline/label even when nothing was logged
 * for it yet, so the axes always read as a complete chart rather than only
 * appearing once data exists. Shared by the Home "Obiettivo" card and the
 * Body page's weight box so both charts stay in sync. */
export function useWeightSeries(bodyEntries: BodyMetricSnapshot[], weightRange: WeightRange): WeightPoint[] {
  return useMemo<WeightPoint[]>(() => {
    const byDate = new Map<string, number[]>();
    for (const e of bodyEntries) {
      const bucket = byDate.get(e.date) ?? [];
      bucket.push(e.weightKg);
      byDate.set(e.date, bucket);
    }
    const avgFor = (date: string) => {
      const values = byDate.get(date);
      if (!values || values.length === 0) return null;
      return Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 10) / 10;
    };

    const now = new Date();

    if (weightRange === 'settimana') {
      return currentWeekDates(now).map((date) => ({ xLabel: weekdayShort(date), value: avgFor(date), date }));
    }

    if (weightRange === 'mese') {
      const year = now.getFullYear();
      const month = now.getMonth();
      const dayCount = new Date(year, month + 1, 0).getDate();
      return Array.from({ length: dayCount }, (_, i) => {
        const date = `${year}-${(month + 1).toString().padStart(2, '0')}-${(i + 1).toString().padStart(2, '0')}`;
        return { xLabel: `${i + 1}`, value: avgFor(date), date };
      });
    }

    // anno
    const year = now.getFullYear();
    const sums = Array.from({ length: 12 }, () => ({ sum: 0, count: 0 }));
    for (const [date, values] of byDate) {
      const d = new Date(date);
      if (d.getFullYear() !== year) continue;
      const bucket = sums[d.getMonth()];
      bucket.sum += values.reduce((sum, v) => sum + v, 0);
      bucket.count += values.length;
    }
    return sums.map((bucket, i) => ({
      xLabel: monthShortLabel(year, i),
      value: bucket.count > 0 ? Math.round((bucket.sum / bucket.count) * 10) / 10 : null,
      date: `${year}-${(i + 1).toString().padStart(2, '0')}-01`,
    }));
  }, [bodyEntries, weightRange]);
}

export type WeightZoom = 'S' | 'M' | '3M' | '6M' | 'A';

/** How each zoom groups the weigh-ins and labels the x axis:
 * S = one slot per day, every day labelled with its weekday;
 * M = one slot per day, labels on each week's Monday ("24 nov");
 * 3M = one slot per week (the week's average), 6M = one slot per two weeks (their average), labels at each new month;
 * A = one slot per month (the month's average), every month labelled. */
const ZOOM_SPEC: Record<WeightZoom, { unit: 'day' | 'week' | 'month'; window: number; weeks?: number }> = {
  S: { unit: 'day', window: 7 },
  M: { unit: 'day', window: 30 },
  '3M': { unit: 'week', window: 13, weeks: 1 },
  // Two weeks per bar: the same bar count covers twice the time, so 6M never reads the same as 3M.
  '6M': { unit: 'week', window: 13, weeks: 2 },
  A: { unit: 'month', window: 12 },
};

/** A Monday every two-week bucket lines up on, so the buckets stay put from one day to the next. */
const FORTNIGHT_ANCHOR = '2024-01-01';
function fortnightOf(iso: string): string {
  const monday = mondayOf(iso);
  const weeks = Math.round((Date.parse(`${monday}T00:00:00Z`) - Date.parse(`${FORTNIGHT_ANCHOR}T00:00:00Z`)) / (7 * 86400000));
  return addDaysISO(monday, -7 * (((weeks % 2) + 2) % 2));
}

/** Number of axis slots that fill the chart's width for a zoom (older slots are a scroll away). */
export function weightZoomWindow(zoom: WeightZoom): number {
  return ZOOM_SPEC[zoom].window;
}

export function weightZoomGranularity(zoom: WeightZoom): 'day' | 'week' | 'month' {
  return ZOOM_SPEC[zoom].unit;
}

const monthKey = (iso: string) => iso.slice(0, 7);
const mondayOf = (iso: string) => addDaysISO(iso, -isoMondayIndex(iso));
function nextMonthISO(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}
function monthsBackISO(iso: string, n: number): string {
  const total = Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1 - n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}
const monthLabel = (iso: string) => monthShortLabel(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1);

/** The weight series for the Progress chart at a given zoom: a continuous run of calendar slots (days, weeks or
 * months) from the earliest weigh-in (or the start of the zoom window, whichever is older) up to today. A slot with no
 * weigh-in has a null value (the line runs straight through it); slots with several weigh-ins show their average.
 * `tick` marks the slots whose label is drawn on the x axis. */
export function useZoomWeightSeries(bodyEntries: BodyMetricSnapshot[], zoom: WeightZoom): WeightPoint[] {
  return useMemo<WeightPoint[]>(() => {
    const { unit, window, weeks = 1 } = ZOOM_SPEC[zoom];
    const stepDays = 7 * weeks;
    const today = daysAgoISO(0);
    const firstEntry = bodyEntries.reduce<string | null>((min, e) => (min == null || e.date < min ? e.date : min), null);

    const slotOf = (iso: string) => (unit === 'day' ? iso : unit === 'week' ? (weeks === 2 ? fortnightOf(iso) : mondayOf(iso)) : `${monthKey(iso)}-01`);
    const buckets = new Map<string, { sum: number; count: number }>();
    for (const e of bodyEntries) {
      const key = slotOf(e.date);
      const b = buckets.get(key) ?? { sum: 0, count: 0 };
      b.sum += e.weightKg;
      b.count += 1;
      buckets.set(key, b);
    }

    const lastSlot = slotOf(today);
    const windowStart =
      unit === 'day' ? addDaysISO(lastSlot, -(window - 1)) : unit === 'week' ? addDaysISO(lastSlot, -stepDays * (window - 1)) : monthsBackISO(lastSlot, window - 1);
    let slot = firstEntry != null && slotOf(firstEntry) < windowStart ? slotOf(firstEntry) : windowStart;

    const out: WeightPoint[] = [];
    let prevMonth = '';
    while (slot <= lastSlot) {
      const b = buckets.get(slot);
      const value = b ? Math.round((b.sum / b.count) * 10) / 10 : null;
      let xLabel: string;
      let tick: boolean;
      if (zoom === 'S') {
        xLabel = weekdayShort(slot);
        tick = true;
      } else if (zoom === 'M') {
        xLabel = formatDayMonth(slot).replace('.', '');
        tick = isoMondayIndex(slot) === 0;
      } else if (unit === 'week') {
        // The month the week (or the two weeks) mostly falls in, labelled on the first slot of each month.
        const month = monthKey(addDaysISO(slot, weeks === 2 ? 6 : 3));
        xLabel = monthLabel(`${month}-01`);
        tick = month !== prevMonth;
        prevMonth = month;
      } else {
        xLabel = monthLabel(slot);
        tick = true;
      }
      out.push({ xLabel, value, date: slot, tick });
      slot = unit === 'day' ? addDaysISO(slot, 1) : unit === 'week' ? addDaysISO(slot, stepDays) : nextMonthISO(slot);
    }
    // The first week of a scrolled-back series may start mid-month: never label it as if a month began there.
    if (unit === 'week' && out.length > 0 && isoMondayIndex(out[0].date) === 0 && Number(addDaysISO(out[0].date, 3).slice(8, 10)) > 7) out[0].tick = false;
    return out;
  }, [bodyEntries, zoom]);
}
