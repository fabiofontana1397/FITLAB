import { dayForWeek, weekOfMonth } from '@/lib/planning/training/week';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';

import { openPopup } from '@/lib/open-popup';
import { PressableScale } from '@/components/motion/pressable-scale';
import { Reveal } from '@/components/motion/reveal';
import { ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { DayCalendarModal } from '@/components/ui/day-calendar-modal';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon } from '@/components/ui/icon';
import { TabHeader } from '@/components/tab-header';
import { MonoLabel, StatPill } from '@/components/orra/orra';
import { useCountUp } from '@/components/energy-guide/use-play-value';
import { OrraSessionCard } from '@/components/training/orra-session-card';
import { StickerSharePopup } from '@/components/share/sticker-share-popup';
import { canMakeStickers } from '@/lib/share/share-image';
import { DoneSwitch } from '@/components/training/done-switch';
import { LogActivityModal } from '@/components/training/log-activity-modal';
import { LoggedActivitiesCard } from '@/components/training/logged-activities-card';
import { MissedWorkoutsCard, type MissedWorkout } from '@/components/training/missed-workouts-card';
import { SwapSlide } from '@/components/training/swap-slide';
import { TrainingWeekCard } from '@/components/training/training-week-card';
import { PlanExerciseRow } from '@/components/training/plan-exercise-row';
import { WorkoutSummaryCard } from '@/components/training/workout-summary-card';
import { hapticTap } from '@/lib/haptics';
import { useEnsurePlan } from '@/hooks/use-ensure-plan';
import { useUserContext } from '@/hooks/use-user-context';
import { useTheme } from '@/hooks/use-theme';
import { addDaysISO, currentWeekDates, daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { sessionKcal as plannedSessionKcal, sessionMinutes as plannedSessionMinutes } from '@/domain/energy';
import { OnBrand } from '@/constants/theme';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import type { TrainingDayPlan } from '@/lib/planning/types';
import { useActivityLogStore } from '@/store/activity-log-store';
import { usePlanStore } from '@/store/plan-store';
import { isExerciseCompleted, useTrainingProgressStore } from '@/store/training-progress-store';
import { planIndexFor, useTrainingSwapStore } from '@/store/training-swap-store';
import { appLocale } from '@/lib/i18n/locale';

/** Allenamento: it reminds the day's session and tracks whether it was done. The week on top; the day's box, tapped,
 * unfolds the session's exercises under it (each opens its own sheet); its "Da fare | Fatto" switch marks it done.
 *
 * Set aside for now, kept in the repo unmounted, ready to come back:
 * - "Allenamento veloce" (SpotWorkoutView and its deck), behind a selector at the top;
 * - the live session (WorkoutSessionModal: "Scorri per iniziare", sets, timer, "Riprendi"/"Recupera"), started from
 *   the box (WorkoutSummaryCard onStart/resume/onRecover);
 * - the loads (PlanExerciseRow onAddLoad: last load, trend, "Nuovo carico"). */
export default function TrainingScreen() {
  return <PlanTraining />;
}

function PlanTraining() {
  const theme = useTheme();
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const ctx = useUserContext();
  const completedExercises = useTrainingProgressStore((s) => s.completed);
  const toggleCompleted = useTrainingProgressStore((s) => s.toggleCompleted);
  const addActivityEntry = useActivityLogStore((s) => s.addEntry);
  const [isLogActivityVisible, setLogActivityVisible] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  // The date whose session is being shared as a sticker.
  const [shareDate, setShareDate] = useState<string | null>(null);
  // The session whose exercises are unfolded under its box (one at a time).
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const swaps = useTrainingSwapStore((s) => s.swaps);
  const swapDays = useTrainingSwapStore((s) => s.swapDays);
  // Where each day's section sits, so an exchange can slide the two sessions across; `nonce` re-runs the motion.
  const [sectionY, setSectionY] = useState<Record<string, number>>({});
  const [slide, setSlide] = useState<{ nonce: number; dates: [string, string] | null }>({ nonce: 0, dates: null });

  const today = daysAgoISO(0);
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekOffset, setWeekOffset] = useState(0);

  const viewedWeekDates = useMemo(() => currentWeekDates(new Date(addDaysISO(today, weekOffset * 7))), [today, weekOffset]);

  useEnsurePlan('training');

  // "Avvia" on the iPhone widget opens /training?start=<date>: with the live session set aside, it opens today's
  // session sheet. The link is consumed (params cleared), so a reload doesn't open it again.
  const { start } = useLocalSearchParams<{ start?: string }>();
  useEffect(() => {
    if (!start) return;
    router.setParams({ start: undefined });
    if (start === today || start === 'today') router.push({ pathname: '/workout-detail', params: { date: today } });
  }, [start, today]);

  const monthIndex = trainingPlan ? currentMonthIndex(trainingPlan) : 1;
  const currentMonth = trainingPlan?.months.find((m) => m.monthIndex === monthIndex);
  const weeklySplit = currentMonth?.weeklySplit ?? [];
  const dayPlanOf = (date: string): TrainingDayPlan | undefined =>
    currentMonth && trainingPlan ? dayForWeek(weeklySplit[planIndexFor(date, swaps)], weekOfMonth(trainingPlan, currentMonth.monthIndex, date)) : weeklySplit[planIndexFor(date, swaps)];

  const isDayComplete = (date: string): boolean => {
    const day = dayPlanOf(date);
    if (day?.type !== 'workout') return false;
    const exercises = day.exercises ?? [];
    if (exercises.length === 0) return false;
    return exercises.every((exercise) => isExerciseCompleted(completedExercises, exercise.id, date));
  };

  // Tapping a calendar day's circle directly marks every exercise
  // scheduled that day as done in one go — or undoes all of them if the
  // day was already fully done. No-op for non-workout days and for days
  // still in the future (can't have trained yet).
  const toggleDayComplete = (date: string) => {
    if (date > today) return;
    const day = dayPlanOf(date);
    if (day?.type !== 'workout') return;
    const exercises = day.exercises ?? [];
    if (exercises.length === 0) return;
    const allDone = isDayComplete(date);
    exercises.forEach((exercise) => {
      const done = isExerciseCompleted(completedExercises, exercise.id, date);
      if (allDone || !done) toggleCompleted(exercise.id, date);
    });
  };

  // Whole Monday-to-Monday weeks between the picked date and today — a
  // plain (date-today)/7 day-diff rounds wrong whenever the two dates
  // fall on different weekdays, landing the strip on a week that doesn't
  // even contain the picked date.
  const selectDateFromCalendar = (date: string) => {
    setSelectedDate(date);
    const dateMonday = addDaysISO(date, -isoMondayIndex(date));
    const todayMonday = addDaysISO(today, -isoMondayIndex(today));
    setWeekOffset(Math.round((new Date(dateMonday).getTime() - new Date(todayMonday).getTime()) / (7 * 86400000)));
  };

  const weightKg = ctx.weightKg;

  // Planned workouts of the last week that were not done, newest first (never from before the plan existed).
  const planStart = trainingPlan?.generatedAt.slice(0, 10);
  // A session marked done from "Da recuperare" stays a moment, so the switch can be seen flipping to Fatto, then leaves the card.
  const [recoveredDates, setRecoveredDates] = useState<string[]>([]);
  const recoverTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => {
    const timers = recoverTimers.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);
  const recoverMissed = (date: string) => {
    const wasDone = isDayComplete(date);
    toggleDayComplete(date);
    clearTimeout(recoverTimers.current[date]);
    if (wasDone) {
      // Taken back before it left: back to a normal row.
      setRecoveredDates((d) => d.filter((x) => x !== date));
      return;
    }
    setRecoveredDates((d) => (d.includes(date) ? d : [...d, date]));
    recoverTimers.current[date] = setTimeout(() => {
      setRecoveredDates((d) => d.filter((x) => x !== date));
      delete recoverTimers.current[date];
    }, 900);
  };
  const missedWorkouts: MissedWorkout[] = trainingPlan
    ? Array.from({ length: 7 }, (_, i) => addDaysISO(today, -(i + 1)))
        .filter(
          (date) =>
            (!planStart || date >= planStart) &&
            dayPlanOf(date)?.type === 'workout' &&
            (!isDayComplete(date) || recoveredDates.includes(date))
        )
        .map((date) => {
          const day = dayPlanOf(date);
          return {
            date,
            title: day?.title ?? 'Allenamento',
            minutes: plannedSessionMinutes(day, ctx),
            kcal: plannedSessionKcal(day, ctx),
            done: isDayComplete(date),
          };
        })
    : [];

  // Only the selected day's session: the days ahead are one tap away on the week, and a day still to come can be
  // swapped with today from its own box.
  const viewingPast = selectedDate < today;
  const sectionDates = [selectedDate];

  // Mounted (inside a Reveal) only when there is something to catch up on, so an empty card never leaves a gap in the stack.
  const showMissed = !viewingPast && missedWorkouts.length > 0;

  // Picking a day starts the list at that day: back to the top, where the week is.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const selectDate = (date: string) => {
    setSelectedDate(date);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Brings a day's session to today and today's to that day.
  const swapWithToday = (date: string) => {
    swapDays(date, today);
    setSlide((s) => ({ nonce: s.nonce + 1, dates: [date, today] }));
  };
  const slideFrom = (date: string): number => {
    if (!slide.dates || !slide.dates.includes(date)) return 0;
    const other = slide.dates[0] === date ? slide.dates[1] : slide.dates[0];
    const mine = sectionY[date];
    const theirs = sectionY[other];
    return mine === undefined || theirs === undefined ? 0 : theirs - mine;
  };

  // design-new: the week's sessions done out of planned, and the kcal of the ones done.
  const weekWorkoutDates = viewedWeekDates.filter((d) => dayPlanOf(d)?.type === 'workout');
  const weekPlanned = weekWorkoutDates.length;
  const weekDone = weekWorkoutDates.filter((d) => isDayComplete(d)).length;
  const weekKcal = weekWorkoutDates.filter((d) => isDayComplete(d)).reduce((sum, d) => sum + plannedSessionKcal(dayPlanOf(d)!, ctx), 0);
  // Glides to the new total when a session is marked done, together with the kcal loading in on the card.
  const weekKcalShown = useCountUp(weekKcal, true);

  const headingOf = (date: string) =>
    date === today
      ? 'Allenamento di oggi'
      : (() => {
          const label = new Date(date).toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
          return label.charAt(0).toUpperCase() + label.slice(1);
        })();

  return (
    <>
      {/* The top bar and the week are fixed; the week's sessions scroll under them and fade out. */}
      <ScreenScroll
        ref={scrollRef}
        testID="training-list"
        contentContainerStyle={styles.list}
        header={
          <>
            <TabHeader title="Scheda settimana" breadcrumb="Allenamento" onCalendarPress={() => openPopup(() => setCalendarOpen(true))} />
          </>
        }>
        <Reveal index={0}>
        <TrainingWeekCard
          weekDates={viewedWeekDates}
          selectedDate={selectedDate}
          onSelectDate={selectDate}
          isDayComplete={isDayComplete}
          onToggleDayComplete={toggleDayComplete}
          dayType={(date) => (trainingPlan ? dayPlanOf(date)?.type : undefined)}
        />
        </Reveal>

        {/* The week's sessions done and kcal, right under the days: on rest days too. */}
        <Reveal index={1}>
          <View style={styles.pillsRow}>
            <StatPill icon="timerLine" label="Settimana" value={`${weekDone} / ${weekPlanned}`} />
            <StatPill icon="flame" label="Kcal sett." value={Math.round(weekKcalShown).toLocaleString('it-IT')} />
            <Pressable onPress={() => openPopup(() => setLogActivityVisible(true))} accessibilityRole="button" accessibilityLabel="Registra allenamento" style={[styles.plusButton, { backgroundColor: theme.accent }]}>
              <Icon name="plus" size={22} color="#FFFFFF" />
            </Pressable>
          </View>
        </Reveal>


        {showMissed ? (
          <Reveal index={2}>
            <MissedWorkoutsCard
              workouts={missedWorkouts}
              onRecover={recoverMissed}
              onOpen={(date) => router.push({ pathname: '/workout-detail', params: { date } })}
            />
          </Reveal>
        ) : null}

        {sectionDates.map((date, sectionIndex) => {
          const day = dayPlanOf(date);
          const done = isDayComplete(date);
          return (
            <Reveal
              key={date}
              index={(showMissed ? 3 : 2) + sectionIndex}
              // The two exchanged sections cross over, so they must paint above their neighbours while they move.
              style={slide.dates?.includes(date) ? { zIndex: 1 } : undefined}
              // Measured here, not on the inner View: inside the Reveal its own y is always 0.
              onLayout={(e: LayoutChangeEvent) => {
                const y = e.nativeEvent.layout.y;
                setSectionY((m) => (m[date] === y ? m : { ...m, [date]: y }));
              }}>
            <View testID={`training-day-${date}`} style={styles.daySection}>
              {day?.type === 'workout' && trainingPlan ? null : (
                <View style={styles.dayHeadingRow}>
                  <ThemedText style={styles.sectionTitle} accessibilityRole="header">
                    {headingOf(date)}
                  </ThemedText>
                </View>
              )}

              {/* What was logged that day sits in the day's own section: before the planned session while that is still to do, after it once it is done. */}
              <SwapSlide nonce={slide.dates?.includes(date) ? slide.nonce : 0} from={slideFrom(date)}>
              <View style={styles.dayBody}>
              {done ? null : <LoggedActivitiesCard date={date} inline />}
              {!trainingPlan ? (
                <FlatCard radius={20} style={styles.messageCard}>
                  <ThemedText style={styles.cardTitle}>{ctx.mode === 'diet' ? 'Programma di allenamento non richiesto' : 'Nessun programma generato'}</ThemedText>
                  <ThemedText style={styles.cardBody} themeColor="textSecondary">
                    {ctx.mode === 'diet'
                      ? 'Hai scelto un piano solo alimentare. Per aggiungere l’allenamento rifai il questionario dal Profilo.'
                      : 'Rifai il questionario scegliendo sala pesi o corsa tra le attività per generarne uno.'}
                  </ThemedText>
                </FlatCard>
              ) : day?.type === 'workout' ? (
                // design-new (orra): the session is the orange card — its day, its name, duration and exercises, the
                // segmented progress and the "Da fare | Fatto" switch — with its exercises in a panel under it.
                <View style={styles.orraSession}>
                  <OrraSessionCard
                    heading={date === today ? 'Seduta di oggi' : headingOf(date)}
                    monthIndex={monthIndex}
                    title={day.title}
                    minutes={plannedSessionMinutes(day, ctx)}
                    exerciseCount={(day.exercises ?? []).length}
                    progress={(day.exercises ?? []).length ? (day.exercises ?? []).filter((ex) => isExerciseCompleted(completedExercises, ex.id, date)).length / (day.exercises ?? []).length : 0}
                    done={done}
                    kcal={plannedSessionKcal(day, ctx)}
                    onToggle={date <= today ? (next) => next !== done && toggleDayComplete(date) : undefined}
                    onSwap={date > today ? () => swapWithToday(date) : undefined}
                    onShare={canMakeStickers ? () => openPopup(() => setShareDate(date)) : undefined}
                  />
                  <View style={styles.exercisesHead}>
                    <ThemedText style={styles.exercisesTitle} accessibilityRole="header">
                      Esercizi
                    </ThemedText>
                    <MonoLabel>{`${(day.exercises ?? []).length} · ${day.title}`}</MonoLabel>
                  </View>
                  <View style={styles.exerciseList}>
                    {(day.exercises ?? []).map((exercise, i) => (
                      <PlanExerciseRow
                        key={exercise.id}
                        orra
                        index={i}
                        exercise={exercise}
                        history={[]}
                        latestWeightKg={null}
                        completed={isExerciseCompleted(completedExercises, exercise.id, date)}
                      />
                    ))}
                  </View>
                </View>
              ) : day?.type === 'cardio' ? (
                <PressableScale
                  onPress={() => router.push({ pathname: '/workout-detail', params: { date } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Dettagli: ${day.title}`}
                  scaleTo={0.98}>
                  <FlatCard radius={20} style={styles.messageCard}>
                    <View style={styles.dayIcon}>
                      <Icon name="running" size={30} color={theme.text} />
                    </View>
                    <ThemedText style={styles.cardTitle}>{day.title}</ThemedText>
                    <ThemedText style={styles.cardBody} themeColor="textSecondary">
                      {day.note}
                    </ThemedText>
                  </FlatCard>
                </PressableScale>
              ) : (
                <FlatCard radius={20} style={styles.messageCard}>
                  <View style={styles.dayIcon}>
                    <Icon name="sleep" size={30} color={theme.text} />
                  </View>
                  <ThemedText style={styles.cardTitle}>Giorno di riposo</ThemedText>
                  <ThemedText style={[styles.cardBody, { textAlign: 'center' }]} themeColor="textSecondary">
                    Il recupero fa parte del piano: dormi bene e resta idratato.
                  </ThemedText>
                </FlatCard>
              )}
              {done ? <LoggedActivitiesCard date={date} inline /> : null}
              </View>
              </SwapSlide>
            </View>
            </Reveal>
          );
        })}

      </ScreenScroll>

      <DayCalendarModal
        visible={calendarOpen}
        selectedDate={selectedDate}
        isDayMarked={isDayComplete}
        onSelectDate={selectDateFromCalendar}
        onClose={() => setCalendarOpen(false)}
      />

      {canMakeStickers && trainingPlan ? (
        <StickerSharePopup
          visible={shareDate != null}
          onClose={() => setShareDate(null)}
          subtitle="La seduta fatta, da incollare in una storia."
          fileName={`fitlab-seduta-${shareDate ?? today}`}
          initialStyle="card"
          variants={[
            { id: 'card', label: 'Scheda' },
            { id: 'numbers', label: 'Solo numeri' },
          ]}
          toggles={[{ id: 'week', label: 'Mostra la settimana', initial: true }]}
          build={(variant, t) => {
            const date = shareDate ?? today;
            const day = dayPlanOf(date);
            const label = new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
            return {
              kind: 'workout',
              dateLabel: label.charAt(0).toUpperCase() + label.slice(1),
              title: day?.title ?? 'Allenamento',
              minutes: plannedSessionMinutes(day, ctx),
              kcal: day ? plannedSessionKcal(day, ctx) : 0,
              exercises: (day?.exercises ?? []).length,
              sets: (day?.exercises ?? []).reduce((n, ex) => n + (ex.sets ?? 0), 0),
              weekDone,
              weekPlanned,
              week: viewedWeekDates.map((d) => (dayPlanOf(d)?.type === 'workout' ? (isDayComplete(d) ? 'done' : 'todo') : 'rest')),
              showWeek: t.week,
              numbersOnly: variant === 'numbers',
            };
          }}
        />
      ) : null}

      <LogActivityModal
        visible={isLogActivityVisible}
        weightKg={weightKg}
        onClose={() => setLogActivityVisible(false)}
        // logged on the day picked in the strip (today if it is still to come)
        onSave={(activityType, intensity, durationMinutes) =>
          addActivityEntry(activityType, intensity, durationMinutes, weightKg, selectedDate > today ? today : selectedDate)
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  orraSession: { gap: 12 },
  sessionCard: { gap: 4 },
  sessionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sessionTitle: { marginTop: 10, fontSize: 40, lineHeight: 44, fontWeight: '500', letterSpacing: -1.6, color: '#FFFFFF' },
  sessionBar: { marginTop: 14, marginBottom: 14 },
  sessionFoot: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggle: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 999, padding: 3 },
  toggleItem: { paddingHorizontal: 12, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: '#FFFFFF' },
  toggleText: { fontSize: 12 },
  pillsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  plusButton: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  swapPill: { height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  swapText: { fontSize: 14, fontWeight: '600', color: '#111111' },
  exerciseList: { gap: 8 },
  exercisesHead: { marginTop: 10, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  exercisesTitle: { fontSize: 24, lineHeight: 30, fontWeight: '600', letterSpacing: -0.7 },
  // Tighter than the app's section gap: the week, the button and the days read as one list.
  list: {
    gap: 12,
  },
  daySection: {
    marginBottom: 0,
  },
  dayBody: {
    gap: 12,
  },
  dayHeadingRow: {
    marginTop: 0,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  // Type scale shared with the training plan: page title > section title > card title.
  pageTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sectionRow: {
    marginTop: 24,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // iOS "headline": 17 pt semibold, one step under the page title and above the 15 pt card titles.
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  registerButton: {
    marginTop: 0,
    height: 54,
    borderRadius: 27,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  registerPlus: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerLabel: {
    flex: 1,
    color: OnBrand.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  trendButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageCard: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
  dayIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
