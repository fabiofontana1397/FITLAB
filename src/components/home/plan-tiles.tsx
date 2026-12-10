import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/motion/pressable-scale';
import { usePlanNeverRequested } from '@/components/plans/plan-source-banner';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon } from '@/components/ui/icon';
import { Brand, OnBrand, Radius } from '@/constants/theme';
import { sessionMinutes } from '@/domain/energy';
import { supervisionReasons } from '@/domain/nutrition/safety';
import { buildUserContext } from '@/domain/user-context';
import { useElapsedHours } from '@/hooks/use-elapsed-hours';
import { useTheme } from '@/hooks/use-theme';
import { useUserContext } from '@/hooks/use-user-context';
import { formatKcal } from '@/lib/format-kcal';
import { hapticTap } from '@/lib/haptics';
import { addDaysISO, daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import { weekOfMonth } from '@/lib/planning/training/week';
import type { DietPlan, TrainingPlan } from '@/lib/planning/types';
import { useOnboardingStore } from '@/store/onboarding-store';
import { useNutritionStore } from '@/store/nutrition-store';
import { usePlanStore } from '@/store/plan-store';
import { isExerciseCompleted, useTrainingProgressStore } from '@/store/training-progress-store';
import { planIndexFor, useTrainingSwapStore } from '@/store/training-swap-store';
import type { CalorieWidgetMeal, CalorieWidgetWorkout } from '@/widgets/calorie-widget-types';
import { dayWorkout, nextMeal } from '@/widgets/widget-extras';

type Kind = 'diet' | 'training';

const GAP = 10;

const LABEL: Record<Kind, { title: string; plan: string; custom: string; createSub: string; gradient: readonly [string, string] }> = {
  diet: { title: 'Nutrizione', plan: 'Piano nutrizionale', custom: 'La tua dieta', createSub: 'Calorie e pasti su misura per il tuo obiettivo', gradient: Brand.successGradient },
  training: { title: 'Allenamento', plan: 'Piano di allenamento', custom: 'La tua scheda', createSub: 'Una scheda costruita su di te, che evolve ogni mese', gradient: Brand.accentGradientSoft },
};

/** What a tile shows, already resolved from the plans. */
type TileState =
  | { kind: 'today'; overline: string; title: string; done?: boolean; sub?: string }
  | { kind: 'busy'; text: string }
  | { kind: 'create' };

/** The diet's next meal by the clock (at 11:00 lunch; after dinner, tomorrow's breakfast), or the day's target for a diet of goals only. */
function dietToday(meal: CalorieWidgetMeal | null, targetKcal: number | undefined): TileState {
  if (meal) {
    const when = meal.when === 'domani' ? `Domani · ${meal.label}` : `${meal.label} · ${meal.time}`;
    return { kind: 'today', overline: `${when} · ${formatKcal(meal.kcal)} kcal`, title: meal.name };
  }
  return { kind: 'today', overline: 'Obiettivo di oggi', title: targetKcal ? `${formatKcal(targetKcal)} kcal` : 'Traccia i tuoi pasti' };
}

/** The training plan's session of today ("Oggi · 4 esercizi · 51 min", the same minutes as the Oggi tile), a cardio day or a rest day. */
function trainingToday(w: CalorieWidgetWorkout, minutes: number): TileState {
  if (w.kind === 'workout') {
    const count = w.exercises.length + w.more;
    const meta = w.done ? 'Completato' : `${count} ${count === 1 ? 'esercizio' : 'esercizi'}${minutes > 0 ? ` · ${minutes} min` : ''}`;
    return { kind: 'today', overline: `Oggi · ${meta}`, title: w.title, done: w.done };
  }
  if (w.kind === 'cardio') return { kind: 'today', overline: w.detail ? `Oggi · ${w.detail}` : 'Oggi · Cardio', title: w.title };
  const next = w.detail.startsWith('Prossimo: ') ? w.detail.slice('Prossimo: '.length) : undefined;
  return { kind: 'today', overline: 'Oggi', title: 'Riposo', sub: next };
}

/**
 * Home: the nutrition and training plans side by side, each with what it holds right now: the diet's next meal by the
 * clock and today's session. A plan that was never made turns its tile into an invitation to create one, which opens
 * Piani on that plan with the three ways to have it already unfolded. Square, like the other Home tiles.
 */
export function PlanTiles() {
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const generating = usePlanStore((s) => s.isGenerating);
  const answers = useOnboardingStore((s) => s.answers);
  const dietNever = usePlanNeverRequested('diet');
  const trainingNever = usePlanNeverRequested('training');
  const swaps = useTrainingSwapStore((s) => s.swaps);
  const completed = useTrainingProgressStore((s) => s.completed);
  const entries = useNutritionStore((s) => s.entries);
  const hours = useElapsedHours();
  const ctx = useUserContext();
  // A frozen diet, or a questionnaire condition that needs a professional: no invitation to make a plan.
  const dietPaused = dietPlan?.supervision != null || (Object.keys(answers).length > 0 && supervisionReasons(buildUserContext(answers)).length > 0);

  const today = daysAgoISO(0);
  const tomorrow = addDaysISO(today, 1);

  // The same resolution as Home and the widgets: the active month, the weekday's day of the plan.
  const dietMonth = dietPlan?.months.find((m) => m.monthIndex === currentMonthIndex(dietPlan));
  const dayDiet = (date: string) => dietMonth?.weeklySplit[isoMondayIndex(date)];
  const trackedSlots = [...new Set(entries.filter((e) => e.date === today).map((e) => e.slot as string))];
  const meal = nextMeal({ today: dayDiet(today), tomorrow: dayDiet(tomorrow), hours, trackedSlots });

  const trainingMonth = trainingPlan?.months.find((m) => m.monthIndex === currentMonthIndex(trainingPlan));
  const trainingDayFor = (date: string) => trainingMonth?.weeklySplit[planIndexFor(date, swaps)] ?? null;
  const planDay = trainingDayFor(today);
  const exercises = planDay?.type === 'workout' ? (planDay.exercises ?? []) : [];
  let nextTitle: string | null = null;
  for (let i = 1; i <= 7 && !nextTitle; i++) {
    const d = trainingDayFor(addDaysISO(today, i));
    if (d && d.type !== 'rest') nextTitle = i === 1 ? `domani, ${d.title}` : d.title;
  }
  const workout = dayWorkout({
    date: today,
    planDay,
    week: trainingPlan && trainingMonth ? weekOfMonth(trainingPlan, trainingMonth.monthIndex, today) : 1,
    doneCount: exercises.filter((ex) => isExerciseCompleted(completed, ex.id, today)).length,
    nextTitle,
    hasPlan: trainingMonth != null,
  });

  const diet = stateFor(dietPlan, { generating, neverRequested: dietNever, paused: dietPaused }, () => dietToday(meal, dayDiet(today)?.calorieTarget ?? dietMonth?.calorieTarget));
  const training = stateFor(trainingPlan, { generating, neverRequested: trainingNever }, () => trainingToday(workout, sessionMinutes(planDay, ctx)));

  // Square at rest, like Assunte/Bruciate and Macro/Oggi: the row's width sets the tiles' minimum height.
  const [side, setSide] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const next = Math.round((e.nativeEvent.layout.width - GAP) / 2);
    setSide((prev) => (prev === next ? prev : next));
  };

  return (
    <View style={styles.row} onLayout={onLayout}>
      <PlanTile kind="diet" state={diet} index={0} side={side} />
      <PlanTile kind="training" state={training} index={1} side={side} />
    </View>
  );
}

function stateFor(plan: DietPlan | TrainingPlan | null, opts: { generating: boolean; neverRequested: boolean; paused?: boolean }, ready: () => TileState): TileState {
  if (opts.paused) return { kind: 'busy', text: 'In pausa: serve il parere di un professionista' };
  if (!plan) {
    if (opts.generating || !opts.neverRequested) return { kind: 'busy', text: 'Piano in preparazione' };
    return { kind: 'create' };
  }
  return ready();
}

function PlanTile({ kind, state, index, side }: { kind: Kind; state: TileState; index: number; side: number }) {
  const theme = useTheme();
  const label = LABEL[kind];
  const open = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: { kind, ...(state.kind === 'create' ? { choose: '1' } : {}) } } as unknown as Href);
  };

  if (state.kind === 'create') return <CreateTile kind={kind} index={index} side={side} onPress={open} />;

  let body: React.ReactNode;
  let a11y: string;
  if (state.kind === 'today') {
    a11y = `${label.plan}. ${state.overline}: ${state.title}${state.sub ? `, prossimo: ${state.sub}` : ''}. Vedi piano`;
    body = (
      <>
        <View style={styles.today}>
          <View style={styles.metaRow}>
            {state.done ? <Icon name="check" size={11} color={theme.brandGreen} /> : null}
            <ThemedText style={[styles.overline, state.done ? { color: theme.brandGreen } : null]} themeColor="textTertiary" numberOfLines={1}>
              {state.overline}
            </ThemedText>
          </View>
          <ThemedText style={styles.todayTitle} numberOfLines={state.sub ? 1 : 2}>
            {state.title}
          </ThemedText>
          {state.sub ? (
            <ThemedText style={styles.todayMeta} themeColor="textSecondary" numberOfLines={1}>
              Prossimo: {state.sub}
            </ThemedText>
          ) : null}
        </View>
        <PlanButton gradient={label.gradient} />
      </>
    );
  } else {
    a11y = `${label.title}: ${state.text}`;
    body = (
      <View style={styles.busy}>
        {state.text.startsWith('Piano') ? <ActivityIndicator size="small" color={theme.textSecondary} /> : <Icon name="lock" size={18} color={theme.textSecondary} />}
        <ThemedText style={styles.progressLabel} themeColor="textSecondary" numberOfLines={3}>
          {state.text}
        </ThemedText>
      </View>
    );
  }

  return (
    <PressableScale onPress={open} scaleTo={0.97} style={styles.cell} accessibilityRole="button" accessibilityLabel={a11y}>
      <FlatCard radius={Radius.large} style={[styles.tile, { minHeight: side }]}>
        <TileHeader title={label.plan} />
        {body}
      </FlatCard>
    </PressableScale>
  );
}

/** The FitLab "F" and the plan's name (two lines, so both tiles line up): the tile's own button does the pointing, so no chevron. */
function TileHeader({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <BrandMark height={15} style={styles.headerMark} />
      <ThemedText style={styles.headerTitle} numberOfLines={2}>
        {title}
      </ThemedText>
    </View>
  );
}

/** "Vedi piano": green for nutrition, orange for training. The whole tile is the target; this shows where it leads. */
function PlanButton({ gradient }: { gradient: readonly [string, string] }) {
  return (
    <View style={styles.planButton}>
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <ThemedText style={[styles.planButtonText, { color: OnBrand.text }]} numberOfLines={1}>
        Vedi piano
      </ThemedText>
      <Icon name="chevronRight" size={13} color={OnBrand.text} />
    </View>
  );
}

/**
 * The invitation in place of a missing plan: the empty four weeks of a month that hasn't started yet, a line on what the
 * plan does and the one orange button of the tile. A soft light sweeps the button every few seconds to draw the eye.
 */
function CreateTile({ kind, index, side, onPress }: { kind: Kind; index: number; side: number; onPress: () => void }) {
  const label = LABEL[kind];
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(
      withDelay(
        900 + index * 400,
        withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 2600 }), withTiming(0, { duration: 0 })), -1),
      ),
    );
  }, [reduceMotion, index, sweep]);
  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0,
    transform: [{ translateX: -60 + sweep.value * 220 }, { skewX: '-18deg' }],
  }));

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      haptic="press"
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={`${label.title}: nessun piano. Crea il tuo piano`}
      testID={`home-create-${kind}-plan`}>
      <FlatCard radius={Radius.large} style={[styles.tile, { minHeight: side }]}>
        <TileHeader title={label.plan} />
        <View style={styles.hero}>
          <ThemedText style={styles.createTitle} numberOfLines={2}>
            Il tuo piano ti aspetta
          </ThemedText>
          <ThemedText style={styles.heroMeta} themeColor="textSecondary" numberOfLines={3}>
            {label.createSub}
          </ThemedText>
        </View>
        <View style={styles.button}>
          <LinearGradient colors={Brand.accentGradientSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Animated.View pointerEvents="none" style={[styles.sweep, sweepStyle]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <BrandMark height={11} color={OnBrand.text} />
          <ThemedText style={[styles.buttonText, { color: OnBrand.text }]} numberOfLines={1}>
            Crea il tuo piano
          </ThemedText>
        </View>
      </FlatCard>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP, marginTop: 10 },
  cell: { flex: 1 },
  tile: { flex: 1, padding: 14, justifyContent: 'space-between', gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  headerMark: { marginTop: 3 },
  headerTitle: { flex: 1, fontSize: 17, lineHeight: 21, fontWeight: '800', letterSpacing: -0.3 },
  hero: { gap: 2 },
  // As big as Home's "Inizia" workout button.
  planButton: { height: 40, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  heroMeta: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  today: { flex: 1, justifyContent: 'center', gap: 2 },
  overline: { flexShrink: 1, fontSize: 11, lineHeight: 13, fontWeight: '700', letterSpacing: 0.1 },
  todayTitle: { fontSize: 15, lineHeight: 18, fontWeight: '800', letterSpacing: -0.3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  todayMeta: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  progressLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  busy: { flex: 1, justifyContent: 'center', gap: 8 },
  createTitle: { fontSize: 17, lineHeight: 21, fontWeight: '800', letterSpacing: -0.3 },
  button: { height: 38, borderRadius: 19, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  planButtonText: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  buttonText: { fontSize: 13, lineHeight: 17, fontWeight: '700' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 50 },
});
