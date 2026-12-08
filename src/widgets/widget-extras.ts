import { inMealOrder } from '@/lib/planning/meal-slots';
import { dishImage } from '@/lib/planning/fitlab/dish-images';
import { exerciseForWeek } from '@/lib/planning/training/week';
import type { DietDayPlan, PlanMeal, TrainingDayPlan } from '@/lib/planning/types';
import type { CalorieWidgetMeal, CalorieWidgetWorkout } from '@/widgets/calorie-widget-types';

/** A meal stays "next" until this long after its time, unless it has been logged. */
const MEAL_GRACE_MINUTES = 60;
/** Exercises listed by name on the widget. */
const LISTED_EXERCISES = 3;

const minutesOf = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};

function mealName(meal: PlanMeal): string {
  if (meal.eatOut) return 'Pasto fuori casa';
  if (meal.isFreeMeal) return 'Pasto libero';
  if (meal.recipe?.name) return meal.recipe.name;
  const names = meal.items.map((i) => i.name);
  return names.length > 0 ? names.join(', ') : meal.label;
}

function toWidgetMeal(meal: PlanMeal, when: 'oggi' | 'domani', tracked: boolean): CalorieWidgetMeal {
  const hasRecipe = !meal.isFreeMeal && !meal.eatOut && meal.recipe != null;
  return {
    slot: meal.slotId,
    label: meal.label,
    time: meal.time,
    when,
    name: mealName(meal),
    kcal: Math.round(meal.totalKcal),
    protein: Math.round(meal.macros?.protein ?? 0),
    carbs: Math.round(meal.macros?.carbs ?? 0),
    fats: Math.round(meal.macros?.fats ?? 0),
    image: hasRecipe ? (dishImage(meal.recipe?.dishId)?.image ?? null) : null,
    hasRecipe,
    tracked,
  };
}

/**
 * The diet's next meal at `hours` (0–24) of `today`: the first one, by time, still to come (or less than an hour past
 * and not logged yet). At 11:00 that is lunch. After the day's last meal, tomorrow's first. Null without a menu.
 */
export function nextMeal({
  today,
  tomorrow,
  hours,
  trackedSlots,
}: {
  today: DietDayPlan | undefined;
  tomorrow: DietDayPlan | undefined;
  hours: number;
  trackedSlots: string[];
}): CalorieWidgetMeal | null {
  const now = hours * 60;
  const byTime = (day: DietDayPlan | undefined) =>
    [...(day?.meals ?? [])].sort((a, b) => minutesOf(a.time) - minutesOf(b.time));
  const pending = byTime(today).find(
    (m) => !trackedSlots.includes(m.slotId) && minutesOf(m.time) + MEAL_GRACE_MINUTES > now
  );
  if (pending) return toWidgetMeal(pending, 'oggi', false);
  const first = inMealOrder(tomorrow?.meals ?? [])[0];
  return first ? toWidgetMeal(first, 'domani', false) : null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The day's session as the widget shows it. `week` is the plan month's week of that date (the week's sets and reps);
 * `nextTitle` names the next session, for a rest day.
 */
export function dayWorkout({
  date,
  planDay,
  week,
  doneCount,
  nextTitle,
  hasPlan,
}: {
  date: string;
  planDay: TrainingDayPlan | null;
  week: number;
  doneCount: number;
  nextTitle: string | null;
  hasPlan: boolean;
}): CalorieWidgetWorkout {
  const base = { exercises: [], more: 0, done: false, date, focus: '' };
  if (!hasPlan || !planDay) {
    return { ...base, kind: 'none', title: 'Nessun piano', detail: 'Crea il tuo piano di allenamento' };
  }
  if (planDay.type === 'rest') {
    return { ...base, kind: 'rest', title: 'Giorno di riposo', detail: nextTitle ? `Prossimo: ${nextTitle}` : 'Recupera bene' };
  }
  if (planDay.type === 'cardio') {
    const minutes = planDay.run?.weeks?.find((w) => w.week === week)?.minutes ?? planDay.run?.minutes ?? planDay.estimatedMinutes;
    return {
      ...base,
      kind: 'cardio',
      title: planDay.title,
      detail: [planDay.run?.intensity, minutes ? `${minutes} min` : null].filter(Boolean).join(' · '),
    };
  }
  const exercises = (planDay.exercises ?? []).map((x) => exerciseForWeek(x, week));
  const detail = [plural(exercises.length, 'esercizio', 'esercizi'), planDay.estimatedMinutes ? `${planDay.estimatedMinutes} min` : null]
    .filter(Boolean)
    .join(' · ');
  return {
    kind: 'workout',
    title: planDay.title,
    focus: planDay.focus ?? '',
    detail,
    exercises: exercises.slice(0, LISTED_EXERCISES).map((x) => ({ name: x.name, sets: `${x.sets} × ${x.reps}` })),
    more: Math.max(0, exercises.length - LISTED_EXERCISES),
    done: exercises.length > 0 && doneCount >= exercises.length,
    date,
  };
}
