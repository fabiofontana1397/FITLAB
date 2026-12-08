import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/motion/pressable-scale';
import { useRevealedValue } from '@/components/motion/reveal';
import { usePlanNeverRequested } from '@/components/plans/plan-source-banner';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { Brand, OnBrand, Radius } from '@/constants/theme';
import { supervisionReasons } from '@/domain/nutrition/safety';
import { buildUserContext } from '@/domain/user-context';
import { useTheme } from '@/hooks/use-theme';
import { hapticTap } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';
import { dietPlanSource, trainingPlanSource } from '@/lib/planning/plan-source';
import { currentMonthIndex, currentMonthProgress, planMonthCalendar } from '@/lib/planning/plan-progress';
import type { DietPlan, TrainingPlan } from '@/lib/planning/types';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';

type Kind = 'diet' | 'training';

const DAY_MS = 86_400_000;
const GAP = 10;

const LABEL: Record<Kind, { title: string; icon: IconName; custom: string; createSub: string }> = {
  diet: { title: 'Nutrizione', icon: 'nutrition', custom: 'La tua dieta', createSub: 'Calorie e pasti su misura per il tuo obiettivo' },
  training: { title: 'Allenamento', icon: 'barbell', custom: 'La tua scheda', createSub: 'Una scheda costruita su di te, che evolve ogni mese' },
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What a tile shows, already resolved from the plan. */
type TileState =
  | { kind: 'months'; monthName: string; monthTitle: string; daysElapsed: number }
  | { kind: 'weeks'; weeks: number; startLabel: string }
  | { kind: 'busy'; text: string }
  | { kind: 'create' };

function stateFor(plan: DietPlan | TrainingPlan | null, source: ReturnType<typeof dietPlanSource>, opts: { generating: boolean; neverRequested: boolean; paused?: boolean }): TileState {
  if (opts.paused) return { kind: 'busy', text: 'In pausa: serve il parere di un professionista' };
  if (!plan) {
    if (opts.generating || !opts.neverRequested) return { kind: 'busy', text: 'Piano in preparazione' };
    return { kind: 'create' };
  }
  // A card or diet loaded as written has no months: only how long it has been followed.
  if (source === 'file') {
    const start = new Date(plan.generatedAt).getTime();
    return {
      kind: 'weeks',
      weeks: Math.floor(Math.max(0, Date.now() - start) / (7 * DAY_MS)),
      startLabel: new Date(start).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long' }),
    };
  }
  const monthIndex = currentMonthIndex(plan);
  const month = plan.months.find((m) => m.monthIndex === monthIndex) ?? plan.months[0];
  return {
    kind: 'months',
    monthName: planMonthCalendar(plan.generatedAt, monthIndex).toLocaleDateString(appLocale(), { month: 'long' }),
    monthTitle: capitalize((month?.title ?? '').replace(/^Mese \d+\s*·\s*/, '').trim() || 'Piano del mese'),
    daysElapsed: Math.round(currentMonthProgress(plan).fraction * 30),
  };
}

/**
 * Home: the training and nutrition plans side by side, each with where it stands (the month being lived and its four
 * weeks filling up, or the weeks since a loaded card started). A plan that was never made turns its tile into an
 * invitation to create one, which opens Piani on that plan with the three ways to have it already unfolded.
 */
export function PlanTiles() {
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const generating = usePlanStore((s) => s.isGenerating);
  const answers = useOnboardingStore((s) => s.answers);
  const dietNever = usePlanNeverRequested('diet');
  const trainingNever = usePlanNeverRequested('training');
  // A frozen diet, or a questionnaire condition that needs a professional: no invitation to make a plan.
  const dietPaused = dietPlan?.supervision != null || (Object.keys(answers).length > 0 && supervisionReasons(buildUserContext(answers)).length > 0);

  const diet = stateFor(dietPlan, dietPlanSource(dietPlan), { generating, neverRequested: dietNever, paused: dietPaused });
  const training = stateFor(trainingPlan, trainingPlanSource(trainingPlan), { generating, neverRequested: trainingNever });

  return (
    <View style={styles.row}>
      <PlanTile kind="diet" state={diet} index={0} />
      <PlanTile kind="training" state={training} index={1} />
    </View>
  );
}

function PlanTile({ kind, state, index }: { kind: Kind; state: TileState; index: number }) {
  const theme = useTheme();
  const label = LABEL[kind];
  const open = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: { kind, ...(state.kind === 'create' ? { choose: '1' } : {}) } } as unknown as Href);
  };

  if (state.kind === 'create') return <CreateTile kind={kind} index={index} onPress={open} />;

  let body: React.ReactNode;
  let a11y: string;
  if (state.kind === 'months') {
    const week = Math.min(4, Math.floor(state.daysElapsed / 7) + 1);
    a11y = `${label.title}: piano di ${state.monthName}, ${state.monthTitle}, settimana ${week} di 4. Apri Piani`;
    body = (
      <>
        <View style={styles.hero}>
          <ThemedText style={styles.heroMeta} themeColor="textTertiary" numberOfLines={1}>
            {`Piano di ${state.monthName}`}
          </ThemedText>
          <ThemedText style={styles.monthTitle} numberOfLines={2}>
            {state.monthTitle}
          </ThemedText>
        </View>
        <View style={styles.progress}>
          <MonthBars daysElapsed={state.daysElapsed} />
          <ThemedText style={styles.progressLabel} themeColor="textSecondary" numberOfLines={1}>
            {`Settimana ${week} di 4`}
          </ThemedText>
        </View>
      </>
    );
  } else if (state.kind === 'weeks') {
    a11y = `${label.title}: ${label.custom}, settimana ${state.weeks + 1}, iniziata il ${state.startLabel}. Apri Piani`;
    body = (
      <>
        <View style={styles.hero}>
          <ThemedText style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
            {`Settimana ${state.weeks + 1}`}
          </ThemedText>
          <ThemedText style={styles.heroMeta} themeColor="textTertiary" numberOfLines={1}>
            {label.custom}
          </ThemedText>
        </View>
        <View style={styles.progress}>
          <WeekDots weeks={state.weeks} />
          <ThemedText style={styles.progressLabel} themeColor="textSecondary" numberOfLines={1}>
            {`Iniziata il ${state.startLabel}`}
          </ThemedText>
        </View>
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
      <FlatCard radius={Radius.large} style={styles.tile}>
        <TileHeader icon={label.icon} title={label.title} />
        {body}
      </FlatCard>
    </PressableScale>
  );
}

function TileHeader({ icon, title }: { icon: IconName; title: string }) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <Icon name={icon} size={16} color={theme.text} />
      <ThemedText style={styles.headerTitle} numberOfLines={1}>
        {title}
      </ThemedText>
      <Icon name="chevronRight" size={14} color={theme.textTertiary} />
    </View>
  );
}

/** Where weeks of the month start (the fourth runs to day 30, as in Piani). */
const WEEK_STARTS = [0, 7, 14, 21, 30];

/**
 * The month's four weeks as thick bars: weeks behind full, the one being lived filling up to today (with a light
 * sweeping it), the ones ahead empty. They grow in one after the other when Home comes into view.
 */
function MonthBars({ daysElapsed }: { daysElapsed: number }) {
  return (
    <View style={styles.bars} accessible={false}>
      {[0, 1, 2, 3].map((i) => {
        const span = WEEK_STARTS[i + 1] - WEEK_STARTS[i];
        const fill = Math.max(0, Math.min(1, (daysElapsed + 1 - WEEK_STARTS[i]) / span));
        const running = fill > 0 && fill < 1;
        return <PlanBar key={i} fill={running ? Math.max(0.08, fill) : fill} running={running} index={i} />;
      })}
    </View>
  );
}

function PlanBar({ fill, running, index }: { fill: number; running: boolean; index: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const value = useRevealedValue(fill, 150 + index * 120);
  const [width, setWidth] = useState(0);
  const fillStyle = useAnimatedStyle(() => ({ width: (reduceMotion ? fill : value.value) * width }));
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (!running || reduceMotion) return;
    sweep.set(withDelay(1200, withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1600 }), withTiming(0, { duration: 0 })), -1)));
  }, [running, reduceMotion, sweep]);
  const sweepStyle = useAnimatedStyle(() => ({ opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0, transform: [{ translateX: -40 + sweep.value * (value.value * width + 40) }] }));
  return (
    <View style={[styles.bar, { backgroundColor: theme.backgroundElement }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.barFill, fillStyle]}>
        <LinearGradient colors={Brand.accentGradientSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        {running ? (
          <Animated.View pointerEvents="none" style={[styles.barSweep, sweepStyle]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** A loaded plan has no end: the last eight weeks as dots, the ones lived filled. */
function WeekDots({ weeks }: { weeks: number }) {
  const theme = useTheme();
  const lived = Math.min(8, weeks + 1);
  return (
    <View style={styles.dots}>
      {Array.from({ length: 8 }, (_, i) => (
        <View
          key={i}
          style={[styles.dot, { backgroundColor: i < lived - 1 ? Brand.accentGradient[1] : i === lived - 1 ? theme.text : theme.backgroundElement }]}
        />
      ))}
    </View>
  );
}

/**
 * The invitation in place of a missing plan: the empty four weeks of a month that hasn't started yet, a line on what the
 * plan does and the one orange button of the tile. A soft light sweeps the button every few seconds to draw the eye.
 */
function CreateTile({ kind, index, onPress }: { kind: Kind; index: number; onPress: () => void }) {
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
      <FlatCard radius={Radius.large} style={styles.tile}>
        <TileHeader icon={label.icon} title={label.title} />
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
  tile: { flex: 1, minHeight: 184, padding: 14, justifyContent: 'space-between', gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  hero: { gap: 2 },
  heroValue: { fontSize: 24, lineHeight: 29, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  bars: { flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, overflow: 'hidden' },
  barSweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 40 },
  monthTitle: { fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.4 },
  heroMeta: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  progress: { gap: 7 },
  progressLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 12, borderRadius: 6 },
  busy: { flex: 1, justifyContent: 'center', gap: 8 },
  createTitle: { fontSize: 17, lineHeight: 21, fontWeight: '800', letterSpacing: -0.3 },
  button: { height: 38, borderRadius: 19, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  buttonText: { fontSize: 13, lineHeight: 17, fontWeight: '700' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 50 },
});
