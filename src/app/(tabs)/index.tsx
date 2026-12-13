import { LinearGradient } from 'expo-linear-gradient';
import { openPopup } from '@/lib/open-popup';
import { planIndexFor, useTrainingSwapStore } from '@/store/training-swap-store';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { EnergyDetailsPopup } from '@/components/home/energy-details-popup';
import { goalBandCopy } from '@/components/home/goal-band-copy';
import { GoalRing } from '@/components/home/goal-ring';
import { DayCalendarModal } from '@/components/ui/day-calendar-modal';
import { GrowBar } from '@/components/motion/animated-fill';
import { PressableScale } from '@/components/motion/pressable-scale';
import { ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { type TodayWorkout } from '@/components/home/today-tiles';
import { PlanTiles } from '@/components/home/plan-tiles';
import { WeekStrip, type WeekStripDay } from '@/components/home/week-strip';
import { BalanceStrip } from '@/components/home/balance-strip';
import { SquareDoneSwitch } from '@/components/home/square-done-switch';
import { ArrowCircle, DashedBar, GradientCard, gradientStyle, IconCircle, MonoLabel, OrraBadge, OrraPanel, PillRow, StatPill, ThinBar, orraText } from '@/components/orra/orra';
import { TabHeader } from '@/components/tab-header';
import { useIsSelectedTab } from '@/hooks/use-is-selected-tab';
import { useOpenCountUp } from '@/hooks/use-open-count-up';
import { RevealCountText } from '@/components/motion/reveal-count';
import { LogActivityModal } from '@/components/training/log-activity-modal';
import { WorkoutSessionModal } from '@/components/training/workout-session-modal';
import { InfoPopover } from '@/components/ui/info-popover';
import { FoodSearchModal } from '@/components/nutrition/food-search-modal';
import { MealPickerModal } from '@/components/nutrition/meal-picker-modal';
import { useEnsurePlan } from '@/hooks/use-ensure-plan';
import { useElapsedHours } from '@/hooks/use-elapsed-hours';
import { useHealthEnergy } from '@/hooks/use-health-energy';
import { sumActivityKcalForDate, useWeeklyEnergy } from '@/hooks/use-weekly-energy';
import { useTheme } from '@/hooks/use-theme';
import { addDaysISO, currentWeekDates, dayOfMonth, daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { ConsistencyCard } from '@/components/home/consistency-card';
import { balanceCaption as captionFor, calorieBalance, goalBand, readBalance } from '@/domain/calorie-balance';
import { dayEnergy, sessionMinutes } from '@/domain/energy';
import { Layout, OnBrand, Orra, Radius } from '@/constants/theme';
import { useUserContext } from '@/hooks/use-user-context';
import { formatKcal, formatSignedKcal } from '@/lib/format-kcal';
import { WEEKDAY_LABELS } from '@/lib/planning/exercise-library';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import { useActivityLogStore } from '@/store/activity-log-store';
import { useNutritionStore, sumMacros, type MealSlot } from '@/store/nutrition-store';
import { usePlanStore } from '@/store/plan-store';
import { isExerciseCompleted, useTrainingProgressStore } from '@/store/training-progress-store';
import { useUserStore } from '@/store/user-store';
import { savedElapsedMs, useWorkoutSessionStore } from '@/store/workout-session-store';
import { hapticTap } from '@/lib/haptics';
import { appLocale, weekdayLetters } from '@/lib/i18n/locale';

const SCREEN_PADDING = Layout.screenGutter;
const CARD_RADIUS = Radius.large;

function clamp01(n: number): number {
  return Math.min(Math.max(n, 0), 1);
}

/** Soft colored glow under a filled button, like the Figma's. */
function glow(color: string, alpha: number) {
  return Platform.select({
    web: { boxShadow: '0px 6px 14px ' + color + Math.round(alpha * 255).toString(16).padStart(2, '0') },
    default: { shadowColor: color, shadowOpacity: alpha, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  });
}

type InfoTopic = 'burned' | 'eaten';

/** "12:34" for the workout time of a session in progress. */
function sessionClock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`;
}

export default function HomeScreen() {
  const theme = useTheme();
  const currentUser = useUserStore();
  const ctx = useUserContext();
  const today = daysAgoISO(0);

  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const completedExercises = useTrainingProgressStore((s) => s.completed);
  const toggleCompleted = useTrainingProgressStore((s) => s.toggleCompleted);
  const nutritionEntries = useNutritionStore((s) => s.entries);
  const activityLogEntries = useActivityLogStore((s) => s.entries);
  const addActivityEntry = useActivityLogStore((s) => s.addEntry);
  const [logActivityOpen, setLogActivityOpen] = useState(false);
  // The guided session ("Inizia allenamento"), started from the day's tile; one left with the X resumes from there.
  const [sessionOpen, setSessionOpen] = useState(false);
  const activeSession = useWorkoutSessionStore((s) => s.active);
  const [registerMealOpen, setRegisterMealOpen] = useState(false);
  const [mealSlot, setMealSlot] = useState<MealSlot | null>(null);
  // Home's energy figures read both plans, so it builds a missing or outdated plan itself instead of waiting
  // for the person to open Allenamento, Nutrizione or Piani.
  useEnsurePlan('training');
  useEnsurePlan('diet');

  // On iOS a Modal can't present (or navigation run) while another is still dismissing.
  const afterModal = (fn: () => void) => (Platform.OS === 'ios' ? setTimeout(fn, 350) : fn());
  // "Registra pasto": pick the meal, then the food; once saved, land on Nutrizione where it shows up.
  const pickMeal = (slot: MealSlot) => {
    setRegisterMealOpen(false);
    afterModal(() => setMealSlot(slot));
  };

  const [infoTopic, setInfoTopic] = useState<InfoTopic | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [detailsFocus, setDetailsFocus] = useState<'day' | 'week' | null>(null);
  const [viewDate, setViewDate] = useState(today);
  // The calorie card (gauge and its "Dettagli") opens the chart guide: a sheet like Profilo and Notifiche.
  const openGuide = () => {
    hapticTap();
    router.push('/energy-guide' as Href);
  };

  // The active month's weekly split: the same weekday-indexed lookup the
  // Training tab uses, so Home and Training agree on what's planned.
  const trainingMonth = trainingPlan?.months.find((m) => m.monthIndex === currentMonthIndex(trainingPlan));
  const weeklySplit = trainingMonth?.weeklySplit ?? [];
  const swaps = useTrainingSwapStore((s) => s.swaps);
  const exercisesOn = (date: string) => {
    const planDay = weeklySplit[planIndexFor(date, swaps)];
    return planDay?.type === 'workout' ? (planDay.exercises ?? []) : [];
  };
  // The "Oggi" card follows the day picked with the calendar icon (today by
  // default). 0 on any non-workout day — only a real workout earns exercise
  // calories.
  const viewExercises = exercisesOn(viewDate);
  const viewDoneCount = viewExercises.filter((ex) => isExerciseCompleted(completedExercises, ex.id, viewDate)).length;
  const viewExerciseCompletionFraction = viewExercises.length > 0 ? viewDoneCount / viewExercises.length : 0;

  // The generated diet plan's own calorie target for the active month
  // (it can differ month to month) takes priority over the static profile.
  const dietMonth = dietPlan?.months.find((m) => m.monthIndex === currentMonthIndex(dietPlan));
  const health = useHealthEnergy();
  const elapsedHours = useElapsedHours();
  // That day's own target (training days eat more than rest days), then the month's average, then the profile.
  const calorieTarget = dietMonth?.weeklySplit[isoMondayIndex(viewDate)]?.calorieTarget ?? dietMonth?.calorieTarget ?? currentUser.dailyCalorieTarget;
  const todaysTotals = sumMacros(nutritionEntries.filter((e) => e.date === viewDate));
  // The day's macro targets, resolved like the Nutrizione tab does: the day's own, then the month's, then the profile's.
  const macroTargets = dietMonth?.weeklySplit[isoMondayIndex(viewDate)]?.macroTargetsG ?? dietMonth?.macroTargetsG ?? currentUser.macroTargetsG;

  // What the training plan holds for the day shown. Only today's session starts from Home (as on Allenamento).
  const viewPlanDay = weeklySplit[planIndexFor(viewDate, swaps)];
  const viewWorkoutDone = viewExercises.length > 0 && viewDoneCount >= viewExercises.length;
  // The workout square's "Da fare | Fatto": marks every exercise of the day done, or undoes them all (as on Allenamento).
  const setViewWorkoutDone = (next: boolean) => {
    if (viewDate > today || next === viewWorkoutDone) return;
    viewExercises.forEach((ex) => {
      const done = isExerciseCompleted(completedExercises, ex.id, viewDate);
      if (next ? !done : done) toggleCompleted(ex.id, viewDate);
    });
  };
  const sessionInProgress = activeSession != null && activeSession.date === viewDate && !viewWorkoutDone;
  const todayWorkout: TodayWorkout = !trainingPlan
    ? { kind: 'none' }
    : viewPlanDay?.type === 'workout'
      ? {
          kind: 'workout',
          title: viewPlanDay.title,
          minutes: sessionMinutes(viewPlanDay, ctx),
          exercisesDone: viewDoneCount,
          exercisesTotal: viewExercises.length,
          resumeLabel: sessionInProgress ? sessionClock(savedElapsedMs(activeSession)) : undefined,
          onStart: viewDate === today && !viewWorkoutDone ? () => setSessionOpen(true) : undefined,
        }
      : viewPlanDay?.type === 'cardio'
        ? { kind: 'cardio', title: viewPlanDay.title }
        : { kind: 'rest' };

  // The shown day's estimated expenditure from the unified energy model: resting + everyday activity
  // + the planned session scaled by how much was done + manually logged activities.
  const energy = dayEnergy(ctx, weeklySplit[planIndexFor(viewDate, swaps)] ?? null, viewExerciseCompletionFraction, sumActivityKcalForDate(activityLogEntries, viewDate), {
    calibration: health.calibration,
    measured: health.measuredFor(viewDate),
    // Today the resting + everyday kcal accrue hour by hour; past days are complete.
    elapsedHours: viewDate === today ? elapsedHours : undefined,
  });
  // The same day lived to its end with the planned session done: what the burned bar fills towards.
  const fullDay = dayEnergy(ctx, weeklySplit[planIndexFor(viewDate, swaps)] ?? null, 1, sumActivityKcalForDate(activityLogEntries, viewDate), {
    calibration: health.calibration,
    measured: health.measuredFor(viewDate),
  });
  const basalKcal = energy.resting + energy.everyday;
  const trainingBurnKcal = energy.exercise;
  const burnedKcal = energy.total;
  const eatenKcal = todaysTotals.kcal;
  const balanceKcal = calorieBalance(eatenKcal, burnedKcal);
  // A day that hasn't happened yet has nothing to read: the gauge stays grey and every figure empty.
  const isFutureDay = viewDate > today;

  // Current calendar week (Mon–Sun) from the shared pipeline, so Home,
  // Progressi and Nutrizione can never disagree on the numbers.
  const { weekDaysWithActivity, weekEstimatedExpenditureSoFar, weeklyGoalKcal } = useWeeklyEnergy();
  const weekDates = currentWeekDates(new Date());
  // The day strip follows the day picked (with the strip itself or the calendar), so it shows that day's week; the cards around keep the current one.
  const { weekDaysWithActivity: stripWeek } = useWeeklyEnergy(viewDate);

  const eatenSoFarThisWeek = weekDaysWithActivity.filter((d) => d.hasHappened).reduce((sum, d) => sum + d.eatenKcal, 0);
  const weeklySoFarKcal = eatenSoFarThisWeek - weekEstimatedExpenditureSoFar;
  const weeklyProgress = weeklyGoalKcal !== 0 ? clamp01(weeklySoFarKcal / weeklyGoalKcal) : 0;

  const dayBalances = weekDaysWithActivity.map((d) => {
    const tracked = d.hasHappened && (d.eatenKcal > 0 || d.estimatedExpenditureKcal > 0);
    return { date: d.date, isToday: d.isToday, balance: tracked ? d.eatenKcal - d.estimatedExpenditureKcal : null };
  });
  const maxAbsBalance = Math.max(1, ...dayBalances.map((d) => (d.balance == null ? 0 : Math.abs(d.balance))));
  const trackedBalances = dayBalances.filter((d) => d.balance != null).map((d) => d.balance as number);
  const averageBalance = trackedBalances.length > 0 ? trackedBalances.reduce((a, b) => a + b, 0) / trackedBalances.length : 0;
  const monthLabel = (() => {
    const label = new Date(weekDates[3]).toLocaleDateString(appLocale(), { month: 'long' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  })();


  // The month's consistency: a day counts when something was done for the plan — a meal tracked, the session
  // completed or an activity logged. Today joins the count once it is active, so the figure doesn't drop at breakfast.
  const activityDays = new Set(activityLogEntries.map((e) => e.date));
  const mealDays = new Set(nutritionEntries.map((e) => e.date));
  const isActiveDay = (date: string) => {
    if (mealDays.has(date) || activityDays.has(date)) return true;
    const ex = exercisesOn(date);
    return ex.length > 0 && ex.every((e) => isExerciseCompleted(completedExercises, e.id, date));
  };
  const monthDates = (first: string) => {
    const out: string[] = [];
    for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDaysISO(d, 1)) out.push(d);
    return out;
  };
  const consistencyOf = (dates: string[]) => {
    const counted = dates.filter((d) => d < today || (d === today && isActiveDay(d)));
    const active = counted.filter(isActiveDay).length;
    return { active, percent: counted.length ? Math.round((active / counted.length) * 100) : 0 };
  };
  const thisMonthFirst = `${today.slice(0, 7)}-01`;
  const thisMonth = monthDates(thisMonthFirst);
  const lastMonth = monthDates(`${addDaysISO(thisMonthFirst, -1).slice(0, 7)}-01`);
  const consistency = consistencyOf(thisMonth);
  const lastConsistency = consistencyOf(lastMonth);
  const consistencyState = (date: string) => (isActiveDay(date) ? 'active' : date === today ? 'open' : 'idle') as 'active' | 'open' | 'idle';
  // The consistency box takes the weekly goal box's height, so the two read as a pair.
  const [weekPanelHeight, setWeekPanelHeight] = useState<number | undefined>(undefined);

  const infoContent: Record<InfoTopic, { icon: IconName; title: string; body: string }> = {
    burned: {
      icon: 'flame',
      title: 'Calorie bruciate',
      body: `Una stima delle calorie che il tuo corpo ha bruciato oggi: metabolismo basale (BMR) più attività quotidiana (${formatKcal(basalKcal)} kcal), a cui si aggiungono l'allenamento svolto e le attività registrate (${formatKcal(trainingBurnKcal)} kcal). Basale e attività quotidiana si sommano un po' alla volta dall'ora della tua colazione a quella della cena: a cena trovi il conto della giornata intera. Insieme alle calorie assunte determina il tuo bilancio energetico verso l'obiettivo.`,
    },
    eaten: {
      icon: 'utensils',
      title: 'Calorie assunte',
      body: `Il totale delle calorie registrate oggi tra i pasti, rispetto all'obiettivo di ${formatKcal(calorieTarget)} kcal del tuo piano alimentare. Restare vicino a questo obiettivo è ciò che determina se sei in deficit, surplus o mantenimento.`,
    },
  };

  const viewDateObj = new Date(viewDate);
  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const viewDateLabel = capitalize(new Date(viewDate).toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long' }));
  const stripDays: WeekStripDay[] = stripWeek.map((d, i) => ({
    date: d.date,
    label: weekdayLetters()[i],
    dayOfMonth: dayOfMonth(d.date),
    isToday: d.isToday,
    hasHappened: d.date <= today,
    burnedKcal: d.estimatedExpenditureKcal,
    eatenKcal: d.eatenKcal,
    targetKcal: d.targetKcal,
    fullDayBurnedKcal: d.fullDayExpenditureKcal,
  }));
  const dailyGoalKcal = weeklyGoalKcal / 7;
  // The gauge's semi-ring reads today's balance against the same daily goal the "Obiettivo" column shows.
  const balanceReading = readBalance({ eatenKcal: isFutureDay ? 0 : eatenKcal, burnedKcal: isFutureDay ? 0 : burnedKcal, goalKcal: dailyGoalKcal });
  const balanceCaption = captionFor(balanceReading);
  // The goal bar reads the same balance against the goal itself; the gap from the plan splits into intake (vs. the day's calorie target) and burned.
  const band = goalBand({
    reading: balanceReading,
    eatenKcal: isFutureDay ? 0 : eatenKcal,
    burnedKcal: isFutureDay ? 0 : burnedKcal,
    plannedEatenKcal: calorieTarget,
    dayComplete: viewDate < today,
  });
  const bandCopy = goalBandCopy(band, { hasMeals: eatenKcal > 0, future: isFutureDay });
  const balanceA11y = isFutureDay
    ? 'Giorno non ancora iniziato: nessun dato.'
    : balanceReading.status === 'missing'
      ? `Nessun pasto registrato. Bruciate ${formatKcal(burnedKcal)} kcal. Obiettivo ${formatSignedKcal(dailyGoalKcal)} kcal.`
      : `Bilancio ${formatSignedKcal(balanceKcal)} kcal, ${balanceCaption}. Obiettivo ${formatSignedKcal(dailyGoalKcal)} kcal. Bruciate ${formatKcal(burnedKcal)}, assunte ${formatKcal(eatenKcal)} kcal.`;

  // design-new (orra) figures for the top of the page.
  const dayIsOn = viewPlanDay?.type === 'workout' || viewPlanDay?.type === 'cardio';
  const trackedDays = new Set(nutritionEntries.map((e) => e.date));
  const streakDays = (() => {
    let n = 0;
    const d = new Date(viewDate);
    // Today still open counts from yesterday when nothing is logged yet, so the streak doesn't drop at breakfast.
    if (viewDate === today && !trackedDays.has(viewDate)) d.setDate(d.getDate() - 1);
    while (trackedDays.has(d.toISOString().slice(0, 10))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  })();
  const shortDate = capitalize(viewDateObj.toLocaleDateString(appLocale(), { weekday: 'short', day: 'numeric', month: 'short' }));
  const eatenTarget = calorieTarget > 0 ? calorieTarget : fullDay.total;
  const eatenLeft = Math.max(0, eatenTarget - eatenKcal);
  const eatenBadge = isFutureDay ? '—' : eatenKcal === 0 ? 'Da iniziare' : eatenKcal <= eatenTarget * 1.05 ? 'In linea' : 'Oltre';
  const openWorkout = () =>
    todayWorkout.kind === 'none'
      ? router.navigate('/plans')
      : todayWorkout.kind === 'rest'
        ? router.navigate('/training')
        : router.push({ pathname: '/workout-detail', params: { date: viewDate } });
  const workoutButtonLabel =
    todayWorkout.kind === 'workout'
      ? todayWorkout.onStart
        ? (todayWorkout.resumeLabel ? `Riprendi · ${todayWorkout.resumeLabel}` : 'Inizia allenamento')
        : 'Vedi allenamento'
      : todayWorkout.kind === 'cardio'
        ? 'Vedi seduta'
        : todayWorkout.kind === 'rest'
          ? 'Vedi settimana'
          : 'Crea piano';
  const burnBadge = todayWorkout.kind === 'workout' ? (viewWorkoutDone ? 'Fatto' : 'Attivo') : todayWorkout.kind === 'cardio' ? 'Cardio' : 'Riposo';
  const burnFoot =
    todayWorkout.kind === 'workout'
      ? `${todayWorkout.title} · ${todayWorkout.minutes} min`
      : todayWorkout.kind === 'cardio'
        ? todayWorkout.title
        : todayWorkout.kind === 'rest'
          ? 'Giorno di riposo'
          : 'Metabolismo e attività';
  // Every time Home is opened its figures count up from 0, one after the other — the green and orange cards, then the
  // macros. The week and Costanza, further down, play when they are scrolled into view — and their bars fill with them. Later changes glide from the figure shown.
  const homeOpen = useIsSelectedTab();
  const shownEaten = useOpenCountUp(eatenKcal, homeOpen, 120, 1200);
  const shownEatenLeft = useOpenCountUp(eatenLeft, homeOpen, 120, 1200);
  const shownBurned = useOpenCountUp(burnedKcal, homeOpen, 200, 1200);
  const shownProtein = useOpenCountUp(todaysTotals.protein, homeOpen, 340);
  const shownCarbs = useOpenCountUp(todaysTotals.carbs, homeOpen, 420);
  const shownFats = useOpenCountUp(todaysTotals.fats, homeOpen, 500);
  const macroCols = [
    { key: 'protein' as const, label: 'Proteine', eaten: shownProtein, target: macroTargets.protein },
    { key: 'carbs' as const, label: 'Carbo', eaten: shownCarbs, target: macroTargets.carbs },
    { key: 'fats' as const, label: 'Grassi', eaten: shownFats, target: macroTargets.fats },
  ];

  return (
    <ScreenScroll reveal header={<TabHeader title={`Ciao ${currentUser.name}`} breadcrumb={viewDateLabel} onCalendarPress={() => openPopup(() => setCalendarOpen(true))} />} contentContainerStyle={styles.page}>
      <WeekStrip days={stripDays} selectedDate={viewDate} goalKcal={dailyGoalKcal} onSelect={setViewDate} />

      <View style={styles.pillsRow}>
        <StatPill icon="scale" label="Peso" value={ctx.weightKg ? ctx.weightKg.toLocaleString(appLocale(), { maximumFractionDigits: 1 }) : '—'} unit="kg" />
        <StatPill icon="flame" label="BMR" value={formatKcal(fullDay.resting)} />
        {/* The streak: days in a row, up to the day shown, with at least one meal tracked. */}
        <StatPill icon="checkCircle" label="Serie" value={String(streakDays)} unit={streakDays === 1 ? 'giorno' : 'giorni'} />
      </View>

      {/* The day's balance, laid flat: a row of strips from surplus to deficit with a marker where the day stands. */}
      <BalanceStrip
        title={viewDate === today ? 'Bilancio di oggi' : `Bilancio del ${viewDateObj.getDate()} ${viewDateObj.toLocaleDateString(appLocale(), { month: 'long' })}`}
        band={band}
        copy={bandCopy}
        inactive={isFutureDay}
        value={isFutureDay ? '—' : formatSignedKcal(balanceKcal)}
        goalText={isFutureDay ? '—' : `${formatSignedKcal(dailyGoalKcal)} kcal`}
        onPress={openGuide}
        onGoalPress={() => setDetailsFocus('day')}
        accessibilityLabel={balanceA11y}
      />

      <View style={styles.cardsRow}>
        <GradientCard tone="eat" style={styles.energyCard} onPress={() => setInfoTopic('eaten')} accessibilityLabel={`Assunte ${formatKcal(eatenKcal)} su ${formatKcal(eatenTarget)} kcal`}>
          <View style={styles.cardTop}>
            <ThemedText style={orraText.cardTitle}>Assunte</ThemedText>
            <OrraBadge label={eatenBadge} />
          </View>
          <ThemedText style={[orraText.cardFigure, styles.cardFigure]} numberOfLines={1} adjustsFontSizeToFit>
            {isFutureDay ? '—' : formatKcal(shownEaten)}
          </ThemedText>
          <ThemedText style={orraText.cardSub}>/ {formatKcal(eatenTarget)} kcal</ThemedText>
          <View style={styles.cardFootRow}>
            <ThemedText style={[orraText.cardFoot, { flex: 1 }]} numberOfLines={1}>
              {isFutureDay ? 'Giorno non iniziato' : `${formatKcal(shownEatenLeft)} kcal rimanenti`}
            </ThemedText>
            <Pressable onPress={() => openPopup(() => setRegisterMealOpen(true))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Registra pasto" style={styles.cardPlus}>
              <Icon name="plus" size={16} color={Orra.eat.base} />
            </Pressable>
          </View>
          <View style={styles.cardTrack}>
            <View style={[styles.cardFill, { width: `${Math.round(clamp01(isFutureDay ? 0 : shownEaten / Math.max(1, eatenTarget)) * 100)}%` }]} />
          </View>
        </GradientCard>

        <GradientCard tone="burn" style={styles.energyCard} onPress={() => setInfoTopic('burned')} accessibilityLabel={`Bruciate ${formatKcal(burnedKcal)} kcal`}>
          <View style={styles.cardTop}>
            <ThemedText style={orraText.cardTitle}>Bruciate</ThemedText>
            <OrraBadge label={burnBadge} />
          </View>
          <ThemedText style={[orraText.cardFigure, styles.cardFigure]} numberOfLines={1} adjustsFontSizeToFit>
            {isFutureDay ? '—' : formatKcal(shownBurned)}
          </ThemedText>
          <ThemedText style={orraText.cardSub}>kcal {viewDate === today ? 'oggi' : 'nel giorno'}</ThemedText>
          <View style={styles.cardFootRow}>
            <ThemedText style={[orraText.cardFoot, { flex: 1 }]} numberOfLines={1}>
              {burnFoot}
            </ThemedText>
            <Pressable onPress={() => openPopup(() => setLogActivityOpen(true))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Registra allenamento" style={styles.cardPlus}>
              <Icon name="plus" size={16} color={Orra.burn.base} />
            </Pressable>
          </View>
          <DashedBar progress={isFutureDay ? 0 : shownBurned / Math.max(1, fullDay.total)} segments={12} />
        </GradientCard>
      </View>

      <Pressable onPress={() => router.navigate('/nutrition')} accessibilityRole="button" accessibilityLabel="Macro di oggi, apri Nutrizione">
        <OrraPanel title="Macro" style={styles.macroPanel}>
          <View style={styles.macroGrid}>
            {macroCols.map((m) => (
              <View key={m.key} style={styles.macroCol}>
                <MonoLabel style={{ fontSize: 9 }}>{m.label}</MonoLabel>
                <ThemedText style={styles.macroValue}>
                  {isFutureDay ? '—' : Math.round(m.eaten)}
                  <ThemedText style={styles.macroUnit} themeColor="textSecondary">{` / ${Math.round(m.target)} g`}</ThemedText>
                </ThemedText>
                <ThinBar progress={isFutureDay ? 0 : m.eaten / Math.max(1, m.target)} />
              </View>
            ))}
          </View>
        </OrraPanel>
      </Pressable>

      {/* Next meal and today's session, side by side as two squares. */}
      <View style={styles.squaresRow}>
        <PlanTiles square />
        <View style={styles.squareCol}>
          <Pressable
            onPress={openWorkout}
            accessibilityRole="button"
            accessibilityLabel={todayWorkout.kind === 'workout' ? `Allenamento: ${todayWorkout.title}` : 'Allenamento'}
            style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
            <View style={[styles.square, { backgroundColor: theme.backgroundElevated }]}>
              <ThemedText style={styles.squareHeading} numberOfLines={1}>
                Allenamento
              </ThemedText>
              <MonoLabel style={{ fontSize: 9 }}>{viewDate === today ? 'Oggi' : shortDate}</MonoLabel>
              <View style={styles.squareIconWrap}>
                {/* Black on the light page, white on the black one, with the glyph in the opposite colour. */}
                <View style={[styles.squareIcon, { backgroundColor: theme.text }]}>
                  <Icon name={todayWorkout.kind === 'rest' ? 'moon' : todayWorkout.kind === 'cardio' ? 'running' : 'dumbbellFill'} size={24} color={theme.background} />
                </View>
              </View>
              <ThemedText style={styles.squareTitle} numberOfLines={1}>
                {todayWorkout.kind === 'workout' || todayWorkout.kind === 'cardio' ? todayWorkout.title : todayWorkout.kind === 'rest' ? 'Riposo' : 'Nessun piano'}
              </ThemedText>
              {todayWorkout.kind === 'workout' ? (
                <ThemedText style={styles.squareSub} themeColor="textSecondary" numberOfLines={1}>
                  {todayWorkout.minutes} min · {todayWorkout.exercisesDone}/{todayWorkout.exercisesTotal} esercizi
                </ThemedText>
              ) : null}
              {todayWorkout.kind === 'workout' ? (
                <SquareDoneSwitch done={viewWorkoutDone} onChange={setViewWorkoutDone} title={todayWorkout.title} disabled={viewDate > today} />
              ) : (
                <Pressable
                  onPress={openWorkout}
                  accessibilityRole="button"
                  accessibilityLabel={workoutButtonLabel}
                  style={({ pressed }) => [styles.squareButton, gradientStyle('burn'), { opacity: pressed ? 0.85 : 1 }]}>
                  <ThemedText style={[styles.squareButtonText, { color: '#FFFFFF' }]} numberOfLines={1}>{workoutButtonLabel}</ThemedText>
                  <Icon name="chevronRight" size={12} color="#FFFFFF" />
                </Pressable>
              )}
            </View>
          </Pressable>
        </View>
      </View>


      {/* design-new (orra): the week's balance as capsule bars — each day a light capsule filled in ink from the
          bottom by how far it went, today in orange — under the running total against the week's goal. */}
      <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h !== weekPanelHeight) setWeekPanelHeight(h); }}>
      <OrraPanel
        title={`Obiettivo ${weeklyGoalKcal >= 0 ? 'surplus' : 'deficit'} settimanale`}
        subtitle={monthLabel}
        right={<ArrowCircle label="Dettagli: come leggere il grafico della settimana" onPress={() => router.push('/weekly-guide' as Href)} />}
        style={styles.weekPanel}>
        <View style={styles.weekGoalRow}>
          <RevealCountText style={styles.weekFigure} value={weeklySoFarKcal} format={formatSignedKcal} delay={150} />
          <ThemedText style={styles.weekGoalUnit} themeColor="textSecondary">
            / {formatSignedKcal(weeklyGoalKcal)} kcal
          </ThemedText>
        </View>
        <View style={styles.capsRow}>
          {dayBalances.map((d, i) => {
            const tracked = d.balance != null;
            const fill = tracked ? Math.max(0.12, Math.abs(d.balance as number) / maxAbsBalance) : 0;
            return (
              <View key={d.date} style={styles.capCol}>
                <ThemedText style={[styles.capValue, { color: tracked ? theme.text : 'transparent' }]} numberOfLines={1}>
                  {tracked ? formatSignedKcal(d.balance as number) : '·'}
                </ThemedText>
                <View style={[styles.capTrack, { backgroundColor: theme.backgroundElement }]}>
                  <GrowBar height={Math.round(fill * 96)} delay={200 + i * 45} style={[styles.capFill, { backgroundColor: d.isToday ? theme.accent : theme.text }]} />
                </View>
                <MonoLabel style={{ fontSize: 9 }} color={d.isToday ? theme.text : theme.textSecondary}>
                  {`${WEEKDAY_LABELS[i]}`}
                </MonoLabel>
              </View>
            );
          })}
        </View>
      </OrraPanel>
      </View>

      {/* Consistency: the month's figure and the last weeks' squares, as tall as the weekly goal box. */}
      <ConsistencyCard
        today={today}
        dayState={consistencyState}
        percent={consistency.percent}
        deltaPoints={lastConsistency.active > 0 ? consistency.percent - lastConsistency.percent : null}
        height={weekPanelHeight}
      />


      {sessionOpen && viewPlanDay?.type === 'workout' ? (
        <WorkoutSessionModal visible onClose={() => setSessionOpen(false)} title={viewPlanDay.title} exercises={viewPlanDay.exercises ?? []} date={today} />
      ) : null}

      <LogActivityModal
        visible={logActivityOpen}
        weightKg={ctx.weightKg}
        onClose={() => setLogActivityOpen(false)}
        // logged on the day shown on Home (today if a future day is picked)
        onSave={(activityType, intensity, durationMinutes) => {
          addActivityEntry(activityType, intensity, durationMinutes, ctx.weightKg, viewDate > today ? today : viewDate);
          // Once logged, land on Training where the workout shows up.
          afterModal(() => router.navigate('/training'));
        }}
      />

      <MealPickerModal visible={registerMealOpen} date={viewDate} onClose={() => setRegisterMealOpen(false)} onPick={pickMeal} />
      <FoodSearchModal
        visible={mealSlot != null}
        slot={mealSlot}
        date={viewDate}
        onClose={() => setMealSlot(null)}
        onSaved={() => afterModal(() => router.navigate('/nutrition'))}
      />

      <EnergyDetailsPopup
        visible={detailsFocus != null}
        focus={detailsFocus ?? 'day'}
        onClose={() => setDetailsFocus(null)}
        goal={currentUser.goal}
        planPhaseTitle={dietMonth?.title}
        calorieTarget={calorieTarget}
        burnedKcal={isFutureDay ? 0 : burnedKcal}
        eatenKcal={isFutureDay ? 0 : eatenKcal}
        balanceKcal={isFutureDay ? 0 : balanceKcal}
        weeklyGoalKcal={weeklyGoalKcal}
        weeklySoFarKcal={weeklySoFarKcal}
        weeklyProgress={weeklyProgress}
        averageBalanceKcal={averageBalance}
        trackedDays={trackedBalances.length}
        daysLeft={weekDaysWithActivity.filter((d) => !d.hasHappened && !d.isToday).length}
        isToday={viewDate === today}
      />

      <InfoPopover
        visible={infoTopic != null}
        icon={infoTopic ? infoContent[infoTopic].icon : 'info'}
        title={infoTopic ? infoContent[infoTopic].title : ''}
        body={infoTopic ? infoContent[infoTopic].body : ''}
        onClose={() => setInfoTopic(null)}
      />

      <DayCalendarModal
        visible={calendarOpen}
        selectedDate={viewDate}
        showGoalStatus
        onSelectDate={setViewDate}
        onClose={() => setCalendarOpen(false)}
      />
    </ScreenScroll>
  );
}

function withAlpha(hex: string, alpha: number): string {
  if (!/^#([0-9a-f]{6})$/i.test(hex)) return hex;
  return `${hex}${Math.round(Math.min(Math.max(alpha, 0), 1) * 255).toString(16).padStart(2, '0')}`;
}

/** One of the two big gradient buttons under the calorie card: white icon
 * tile, two-line label, chevron. */
function ActionTile({
  colors,
  glowColor,
  icon,
  label,
  onPress,
}: {
  colors: readonly [string, string];
  glowColor: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  // On the narrowest phones the chevron makes way so the two-line label keeps its room.
  const narrow = useWindowDimensions().width < 360;
  return (
    <PressableScale onPress={onPress} haptic="press" accessibilityRole="button" style={[styles.actionWrap, glow(glowColor, 0.28)]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionTile}>
        <View style={styles.actionIcon}>
          <Icon name={icon} size={24} color={OnBrand.text} />
        </View>
        <ThemedText style={[styles.actionLabel, narrow && { fontSize: 12 }]}>{label}</ThemedText>
        {narrow ? null : <Icon name="chevronRight" size={15} color={OnBrand.text} />}
      </LinearGradient>
    </PressableScale>
  );
}

/** One column of the weekly stats card, as in the reference: icon, grey
 * label, bold colored value and a bar underneath. The bar is either plain
 * progress (workouts, tracked meals) or, for the average deficit, a track
 * with the plan's daily target at its centre and a marker for where the
 * actual average sits relative to it. */
const styles = StyleSheet.create({
  pillsRow: { flexDirection: 'row', gap: 8 },
  weekPanel: { paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  weekFigure: { fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: -1 },
  capsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  capCol: { flex: 1, alignItems: 'center', gap: 6 },
  capValue: { fontSize: 9, lineHeight: 12 },
  capTrack: { width: '100%', maxWidth: 34, height: 96, borderRadius: 999, justifyContent: 'flex-end', overflow: 'hidden' },
  capFill: { width: '100%', borderRadius: 999 },
  squaresRow: { flexDirection: 'row', gap: 12 },
  // Same size as the Assunte / Bruciate cards above.
  squareCol: { flex: 1 },
  square: { height: 188, borderRadius: 26, padding: 16, gap: 2 },
  squareHeading: { fontSize: 15, lineHeight: 19, fontWeight: '500' },
  squareIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  squareIconWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  squareTitle: { fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center' },
  squareSub: { fontSize: 11, lineHeight: 14, textAlign: 'center' },
  squareButton: { marginTop: 8, height: 40, overflow: 'hidden', borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10 },
  squareButtonText: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  datePill: { flex: 1, height: 50, borderRadius: 999, justifyContent: 'center', paddingHorizontal: 14 },
  datePillTitle: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  datePillSub: { fontSize: 11, lineHeight: 14 },
  cardsRow: { flexDirection: 'row', gap: 12 },
  energyCard: { flex: 1, minHeight: 188 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  cardFigure: { marginTop: 14 },
  cardFootRow: { marginTop: 'auto', paddingTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  cardPlus: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  cardTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  cardFill: { height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  macroPanel: { paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  macroGrid: { flexDirection: 'row', gap: 14 },
  macroCol: { flex: 1, gap: 6 },
  macroValue: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
  macroUnit: { fontSize: 11, fontWeight: '400' },
  startButton: { height: 34, borderRadius: 17, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  startText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  page: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: {
    flex: 1,
    marginHorizontal: 12,
  },
  weekStrip: {
    // Tucked up under the header: the day cells carry their own vertical padding.
    marginTop: -6,
    marginBottom: 0,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  greeting: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
  },
  sectionRow: {
    marginTop: 24,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  linkText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
  },
  oggiCard: {
    marginTop: 10,
    paddingTop: 14,
    paddingBottom: 14,
    paddingHorizontal: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  // Pill-shaped: a short bar whose ends are half circles (radius = half the height), with a round icon disc at its start.
  actionWrap: {
    flex: 1,
    borderRadius: 26,
  },
  actionTile: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 12,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    flex: 1,
    color: OnBrand.text,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
  },
  weekCard: {
    marginTop: 0,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
  },
  weekTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weekTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  weekHero: {
    marginTop: 12,
    marginBottom: 4,
    gap: 2,
  },
  weekGoalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  weekGoalValue: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  weekGoalUnit: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 88,
    marginTop: 12,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  barValue: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bar: {
    width: 22,
    borderRadius: 5,
  },
  dayLabelsRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  dayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  chartMonth: {
    marginTop: 4,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
});
