import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { dayEnergy } from '@/domain/energy';
import { useElapsedHours } from '@/hooks/use-elapsed-hours';
import { useHealthEnergy } from '@/hooks/use-health-energy';
import { useUserContext } from '@/hooks/use-user-context';
import { sumActivityKcalForDate, useWeeklyEnergy } from '@/hooks/use-weekly-energy';
import { addDaysISO, daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import { weekOfMonth } from '@/lib/planning/training/week';
import { useActivityLogStore } from '@/store/activity-log-store';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { useNutritionStore, sumMacros } from '@/store/nutrition-store';
import { usePlanStore } from '@/store/plan-store';
import { isExerciseCompleted, useTrainingProgressStore } from '@/store/training-progress-store';
import { planIndexFor, useTrainingSwapStore } from '@/store/training-swap-store';
import { useUserStore } from '@/store/user-store';
import CalorieWidget from '@/widgets/calorie-widget';
import { EXTRA_WIDGETS } from '@/widgets/extra-widgets';
import { buildCalorieWidgetProps } from '@/widgets/calorie-widget-snapshot';
import { dayWorkout, nextMeal } from '@/widgets/widget-extras';
import { isWidgetOnForAccount, publishWidgetTimeline, type WidgetEntry } from '@/widgets/widget-publish';
import { CALORIE_WIDGET_OFF } from '@/widgets/calorie-widget-types';

/** The widget's timeline steps forward every quarter of an hour, as the burned kcal on Home do (use-elapsed-hours). */
const STEP_MINUTES = 15;

/**
 * Keeps the "Calorie di oggi" widget in step with the app. Mounted once at the root, it rebuilds the widget's content
 * from the same stores and the same energy model as Home whenever anything it reads changes (a meal logged, an
 * exercise ticked, a plan updated…), so the widget changes the moment the app does.
 *
 * Between app launches the burned kcal keep growing through the day: the widget gets a timeline with one entry per
 * quarter of an hour until midnight (the balance recomputed for each), then an empty ring for the new day.
 *
 * Switched off in Impostazioni (or signed out), the widget only asks to be switched on.
 *
 * The same timeline also goes to Supabase (widget_snapshots), where Scriptable reads it: that is the widget for the
 * web version (Safari bookmark), which can't have a native one.
 */
export function WidgetSync() {
  const enabled = useAppStore((s) => s.widgetEnabled);
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const active = enabled && isAuthenticated && hasOnboarded;

  const currentUser = useUserStore();
  const ctx = useUserContext();
  const health = useHealthEnergy();
  const elapsedHours = useElapsedHours();
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const completed = useTrainingProgressStore((s) => s.completed);
  const nutritionEntries = useNutritionStore((s) => s.entries);
  const activityEntries = useActivityLogStore((s) => s.entries);
  const swaps = useTrainingSwapStore((s) => s.swaps);

  const today = daysAgoISO(0);
  const tomorrow = addDaysISO(today, 1);
  const { weeklyGoalKcal } = useWeeklyEnergy();
  const { weeklyGoalKcal: tomorrowWeeklyGoalKcal } = useWeeklyEnergy(tomorrow);

  const lastSent = useRef<string | null>(null);
  const lastPublished = useRef<string | null>(null);

  // The switch lives on this device (a new Safari bookmark or a reinstall starts with it off), but the
  // widget is the account's: if the account's widget is already on, switch it on here too instead of
  // turning it off. Nothing is published to Scriptable until this check is done.
  const setWidgetEnabled = useAppStore((s) => s.setWidgetEnabled);
  const [restoredFor, setRestoredFor] = useState<string | null>(null);
  const restored = !!userId && restoredFor === userId;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    isWidgetOnForAccount(userId)
      .then((on) => {
        if (!cancelled && on && !useAppStore.getState().widgetEnabled) setWidgetEnabled(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRestoredFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, setWidgetEnabled]);

  useEffect(() => {
    let entries: WidgetEntry[];

    if (!active) {
      entries = [{ date: new Date(), props: CALORIE_WIDGET_OFF }];
    } else {
      // The same resolution as Home: that day's own targets, then the month's, then the profile's.
      const dietMonth = dietPlan?.months.find((m) => m.monthIndex === currentMonthIndex(dietPlan));
      const dayDiet = (date: string) => dietMonth?.weeklySplit[isoMondayIndex(date)];
      const calorieTargetFor = (date: string) => dayDiet(date)?.calorieTarget ?? dietMonth?.calorieTarget ?? currentUser.dailyCalorieTarget;
      const macroTargetsFor = (date: string) => dayDiet(date)?.macroTargetsG ?? dietMonth?.macroTargetsG ?? currentUser.macroTargetsG;

      const trainingMonth = trainingPlan?.months.find((m) => m.monthIndex === currentMonthIndex(trainingPlan));
      const planDay = trainingMonth?.weeklySplit[planIndexFor(today, swaps)] ?? null;
      const exercises = planDay?.type === 'workout' ? (planDay.exercises ?? []) : [];
      const done = exercises.filter((ex) => isExerciseCompleted(completed, ex.id, today)).length;
      const completion = exercises.length > 0 ? done / exercises.length : 0;
      const loggedKcal = sumActivityKcalForDate(activityEntries, today);
      const totals = sumMacros(nutritionEntries.filter((e) => e.date === today));

      // The other widget styles (Scriptable's Parameter): the day's session and the diet's next meal.
      const trainingDayFor = (date: string) => trainingMonth?.weeklySplit[planIndexFor(date, swaps)] ?? null;
      const workoutFor = (date: string, doneCount: number) => {
        let nextTitle: string | null = null;
        for (let i = 1; i <= 7 && !nextTitle; i++) {
          const d = trainingDayFor(addDaysISO(date, i));
          if (d && d.type !== 'rest') nextTitle = i === 1 ? `domani, ${d.title}` : d.title;
        }
        return dayWorkout({
          date,
          planDay: trainingDayFor(date),
          week: trainingPlan && trainingMonth ? weekOfMonth(trainingPlan, trainingMonth.monthIndex, date) : 1,
          doneCount,
          nextTitle,
          hasPlan: trainingMonth != null,
        });
      };
      const todayWorkout = workoutFor(today, done);
      const trackedSlots = [...new Set(nutritionEntries.filter((e) => e.date === today).map((e) => e.slot as string))];

      const propsAt = (hours: number) => {
        const burnedKcal = dayEnergy(ctx, planDay, completion, loggedKcal, {
          calibration: health.calibration,
          measured: health.measuredFor(today),
          elapsedHours: hours,
        }).total;
        return {
          ...buildCalorieWidgetProps({
            eatenKcal: totals.kcal,
            burnedKcal,
            dailyGoalKcal: weeklyGoalKcal / 7,
            plannedEatenKcal: calorieTargetFor(today),
            dayComplete: false,
            eaten: totals,
            targets: macroTargetsFor(today),
          }),
          kcal: { eaten: Math.round(totals.kcal), burned: Math.round(burnedKcal), target: Math.round(calorieTargetFor(today)) },
          workout: todayWorkout,
          meal: nextMeal({ today: dayDiet(today), tomorrow: dayDiet(tomorrow), hours, trackedSlots }),
        };
      };

      // Now, then every quarter of an hour until midnight.
      const now = new Date();
      entries = [{ date: now, props: propsAt(elapsedHours) }];
      const next = new Date(now);
      next.setMinutes((Math.floor(now.getMinutes() / STEP_MINUTES) + 1) * STEP_MINUTES, 0, 0);
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      for (const t = next; t < midnight; t.setMinutes(t.getMinutes() + STEP_MINUTES)) {
        entries.push({ date: new Date(t), props: propsAt(t.getHours() + t.getMinutes() / 60) });
      }
      // The new day: nothing logged yet, tomorrow's goal and targets.
      entries.push({
        date: midnight,
        props: {
          ...buildCalorieWidgetProps({
            eatenKcal: 0,
            burnedKcal: 0,
            dailyGoalKcal: tomorrowWeeklyGoalKcal / 7,
            plannedEatenKcal: calorieTargetFor(tomorrow),
            dayComplete: false,
            eaten: { protein: 0, carbs: 0, fats: 0 },
            targets: macroTargetsFor(tomorrow),
          }),
          kcal: { eaten: 0, burned: 0, target: Math.round(calorieTargetFor(tomorrow)) },
          workout: workoutFor(tomorrow, 0),
          meal: nextMeal({ today: dayDiet(tomorrow), tomorrow: dayDiet(addDaysISO(tomorrow, 1)), hours: 0, trackedSlots: [] }),
        },
      });
    }

    // Only reload the widget when what it shows has really changed (WidgetKit budgets reloads).
    const key = JSON.stringify(entries.map((e) => e.props));
    if (Platform.OS === 'ios' && key !== lastSent.current) {
      lastSent.current = key;
      for (const widget of [CalorieWidget, ...EXTRA_WIDGETS]) {
        try {
          widget.updateTimeline(entries);
        } catch {
          // A missing widget extension (e.g. an old dev build) must never break the app.
        }
      }
    }

    // Scriptable's copy, a moment after the last change (logging a meal touches several stores at once).
    if (!userId || !restored || key === lastPublished.current) return;
    const timer = setTimeout(() => {
      publishWidgetTimeline(userId, entries)
        .then(() => {
          lastPublished.current = key;
        })
        .catch(() => {
          // Retried at the next change.
        });
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    userId,
    restored,
    active,
    currentUser,
    ctx,
    health,
    elapsedHours,
    trainingPlan,
    dietPlan,
    completed,
    nutritionEntries,
    activityEntries,
    swaps,
    today,
    tomorrow,
    weeklyGoalKcal,
    tomorrowWeeklyGoalKcal,
  ]);

  return null;
}
