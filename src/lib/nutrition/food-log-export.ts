import { addDaysISO, formatDayRange } from '@/lib/mock/dates';
import { findFood } from '@/lib/mock/food-database';
import { macrosForEntry, MEAL_SLOTS, type Macros, type MealFoodEntry } from '@/store/nutrition-store';

// The data behind "Scarica i pasti" on Nutrizione: the foods tracked over a range of days, grouped by day and meal,
// with the totals of each meal and day and the averages of the period. Both PDF builders (native and web) read only
// this, so the two files always say the same thing.

export type FoodLogItem = { name: string; grams: number; macros: Macros };
export type FoodLogMeal = { label: string; items: FoodLogItem[]; totals: Macros };
export type FoodLogDay = { date: string; meals: FoodLogMeal[]; totals: Macros; target: number | null };

export type FoodLogExport = {
  userName: string;
  startDate: string;
  endDate: string;
  /** "1-7 dicembre", "28 novembre - 4 dicembre"… */
  rangeLabel: string;
  /** Every day of the range, oldest first, including those with nothing tracked. */
  days: FoodLogDay[];
  /** Days with at least one food. */
  trackedDays: number;
  /** Average per tracked day (days with nothing logged would drag it toward zero). */
  average: Macros;
  generatedAt: string;
};

const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fats: 0 };

function add(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fats: a.fats + b.fats };
}

/** Every ISO date from `start` to `end`, both included. */
export function datesInRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end && out.length < 400; d = addDaysISO(d, 1)) out.push(d);
  return out;
}

export function buildFoodLogExport(input: {
  entries: MealFoodEntry[];
  startDate: string;
  endDate: string;
  userName: string;
  /** The day's calorie goal, when the person has one. */
  targetFor?: (date: string) => number | null;
}): FoodLogExport {
  const { entries, startDate, endDate } = input;
  const inRange = entries.filter((e) => e.date >= startDate && e.date <= endDate);

  const days: FoodLogDay[] = datesInRange(startDate, endDate).map((date) => {
    const dayEntries = inRange.filter((e) => e.date === date);
    const meals: FoodLogMeal[] = MEAL_SLOTS.map((slot) => {
      const items = dayEntries
        .filter((e) => e.slot === slot.id)
        .map((e) => ({ name: findFood(e.foodId)?.name ?? 'Alimento', grams: e.grams, macros: macrosForEntry(e) }));
      return { label: slot.label, items, totals: items.reduce((acc, i) => add(acc, i.macros), ZERO) };
    }).filter((m) => m.items.length > 0);
    return {
      date,
      meals,
      totals: meals.reduce((acc, m) => add(acc, m.totals), ZERO),
      target: input.targetFor?.(date) ?? null,
    };
  });

  const tracked = days.filter((d) => d.meals.length > 0);
  const sum = tracked.reduce((acc, d) => add(acc, d.totals), ZERO);
  const n = Math.max(1, tracked.length);

  return {
    userName: input.userName,
    startDate,
    endDate,
    rangeLabel: formatDayRange(startDate, endDate),
    days,
    trackedDays: tracked.length,
    average: { kcal: sum.kcal / n, protein: sum.protein / n, carbs: sum.carbs / n, fats: sum.fats / n },
    generatedAt: new Date().toISOString(),
  };
}

/** "2.254" — dot-grouped thousands, hand-rolled (toLocaleString grouping is unreliable on Hermes). */
export function fmtInt(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "Mercoledì 3 dicembre" */
export function dayTitle(iso: string): string {
  const label = new Date(`${iso}T12:00:00`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "Mer 3 dic" — for the overview table. */
export function dayShort(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const wd = d.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
  const mo = d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${d.getDate()} ${mo}`;
}

export function exportFileName(data: FoodLogExport): string {
  return data.startDate === data.endDate ? `fitlab-pasti-${data.startDate}` : `fitlab-pasti-${data.startDate}_${data.endDate}`;
}
