import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/motion/pressable-scale';
import { DishPhoto, DishPlaceholder } from '@/components/nutrition/dish-photo';
import { usePlanNeverRequested } from '@/components/plans/plan-source-banner';
import { ArrowCircle, MonoLabel, OrraPanel, PillRow } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon } from '@/components/ui/icon';
import { Brand, OnBrand, Radius } from '@/constants/theme';
import { supervisionReasons } from '@/domain/nutrition/safety';
import { buildUserContext } from '@/domain/user-context';
import { useElapsedHours } from '@/hooks/use-elapsed-hours';
import { useTheme } from '@/hooks/use-theme';
import { formatKcal } from '@/lib/format-kcal';
import { hapticTap } from '@/lib/haptics';
import { addDaysISO, daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { dishImage } from '@/lib/planning/fitlab/dish-images';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import { MEAL_SLOTS, useNutritionStore } from '@/store/nutrition-store';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { nextMeal } from '@/widgets/widget-extras';

/** "Vedi ricetta": as tall as Home's "Inizia". */
const BUTTON = 40;

/**
 * Home: the diet's next meal by the clock (at 11:00 lunch; after dinner, tomorrow's breakfast) in one wide card: the
 * meal's icon and name on top; the dish photo on the left, the dish with its calories and macros on the right. Tapped,
 * it opens that meal's recipe on Piani → Nutrizione. With no diet made yet, an invitation to create one.
 */
export function PlanTiles({ square = false }: { /** design-new: a square tile beside the workout one. */ square?: boolean } = {}) {
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const generating = usePlanStore((s) => s.isGenerating);
  const answers = useOnboardingStore((s) => s.answers);
  const neverRequested = usePlanNeverRequested('diet');
  const entries = useNutritionStore((s) => s.entries);
  const hours = useElapsedHours();
  // A frozen diet, or a questionnaire condition that needs a professional: no meal and no invitation.
  const paused = dietPlan?.supervision != null || (Object.keys(answers).length > 0 && supervisionReasons(buildUserContext(answers)).length > 0);

  if (paused) return null;
  if (!dietPlan) return generating || !neverRequested ? null : square ? <CreateSquare /> : <CreateCard />;

  const today = daysAgoISO(0);
  const tomorrow = addDaysISO(today, 1);
  // The same resolution as Home and the widgets: the active month, the weekday's day of the plan.
  const dietMonth = dietPlan.months.find((m) => m.monthIndex === currentMonthIndex(dietPlan));
  const dayDiet = (date: string) => dietMonth?.weeklySplit[isoMondayIndex(date)];
  const trackedSlots = [...new Set(entries.filter((e) => e.date === today).map((e) => e.slot as string))];
  const meal = nextMeal({ today: dayDiet(today), tomorrow: dayDiet(tomorrow), hours, trackedSlots });
  // A diet of calorie and macro targets only has no menu: nothing to show here.
  if (!meal) return null;

  const date = meal.when === 'domani' ? tomorrow : today;
  const planMeal = dayDiet(date)?.meals.find((m) => m.slotId === meal.slot);
  const photo = planMeal && meal.hasRecipe ? dishImage(planMeal.recipe?.dishId, planMeal.items.map((i) => i.name)) : undefined;
  return square ? <NextMealSquare meal={meal} photo={photo} date={date} /> : <NextMealCard meal={meal} photo={photo} date={date} />;
}

function NextMealCard({ meal, photo, date }: { meal: NonNullable<ReturnType<typeof nextMeal>>; photo: ReturnType<typeof dishImage>; date: string }) {
  const theme = useTheme();
  const when = meal.when === 'domani' ? `Domani, ${meal.time}` : meal.time;
  // The whole card opens Piani → Nutrizione with this very meal's recipe on it.
  const openRecipe = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: meal.hasRecipe ? { kind: 'diet', meal: meal.slot, date } : { kind: 'diet' } } as unknown as Href);
  };

  // design-new (orra): a grey panel — "Prossimo pasto", the meal and its time, the round arrow — around one white
  // row with the dish photo, the dish in bold and its calories and macros.
  return (
    <PressableScale
      onPress={openRecipe}
      scaleTo={0.98}
      style={styles.wrap}
      accessibilityRole="button"
      accessibilityLabel={`${meal.label}, ${when}: ${meal.name}. ${formatKcal(meal.kcal)} kcal, proteine ${meal.protein} grammi, carboidrati ${meal.carbs} grammi, grassi ${meal.fats} grammi. ${meal.hasRecipe ? 'Vedi ricetta' : 'Apri il piano'}`}
      testID="home-next-meal">
      <OrraPanel title="Prossimo pasto" subtitle={`${meal.label} · ${when}`} right={<ArrowCircle label="Apri il pasto" onPress={openRecipe} icon="chevronRight" />}>
        <PillRow
          white
          leading={photo ? <DishPhoto image={photo} size={56} radius={14} /> : <DishPlaceholder size={56} radius={14} />}
          title={meal.name}
          subtitle={
            <ThemedText style={styles.mealSub} themeColor="textSecondary" numberOfLines={1}>
              <ThemedText style={styles.mealKcal}>{formatKcal(meal.kcal)} kcal</ThemedText>
              {`  |  P ${meal.protein} · C ${meal.carbs} · G ${meal.fats}`}
            </ThemedText>
          }
          trailing={<Icon name="chevronRight" size={14} color={theme.textSecondary} />}
        />
      </OrraPanel>
    </PressableScale>
  );
}

/**
 * No diet yet: the invitation to have one, which opens Piani on Nutrizione with the ways to have it already unfolded.
 * A soft light sweeps the button every few seconds to draw the eye.
 */
/** design-new: the next meal as a square tile — the meal and its time, the dish cut out on the tile, its name, kcal. */
function NextMealSquare({ meal, photo, date }: { meal: NonNullable<ReturnType<typeof nextMeal>>; photo: ReturnType<typeof dishImage>; date: string }) {
  const theme = useTheme();
  const when = meal.time;
  const open = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: meal.hasRecipe ? { kind: 'diet', meal: meal.slot, date } : { kind: 'diet' } } as unknown as Href);
  };
  return (
    <View style={styles.squareWrap}>
      <PressableScale onPress={open} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${meal.label}, ${when}: ${meal.name}`} testID="home-next-meal">
        {/* design-new: "Prossimo pasto" with the meal and its time, the dish, its name under it. */}
        <View style={[styles.square, { backgroundColor: theme.backgroundElevated }]}>
          <ThemedText style={styles.squareHeading} numberOfLines={1}>
            {meal.when === 'domani' ? 'Domani' : 'Prossimo pasto'}
          </ThemedText>
          <MonoLabel style={{ fontSize: 9 }} numberOfLines={1}>{`${meal.label.length > 14 ? meal.label.split(' ')[0] : meal.label} · ${when}`}</MonoLabel>
          <View style={styles.squarePhoto}>{photo ? <DishPhoto image={photo} size={62} radius={31} /> : <MealCircle />}</View>
          <ThemedText style={styles.squareTitle} numberOfLines={1}>
            {meal.name}
          </ThemedText>
          <SquareButton label={meal.hasRecipe ? 'Vedi ricetta' : 'Vedi piano'} onPress={open} />
        </View>
      </PressableScale>
    </View>
  );
}

/** No dish photo: the same black (white on the dark theme) circle as the workout square, with the cutlery. */
function MealCircle() {
  const theme = useTheme();
  return (
    <View style={[styles.mealCircle, { backgroundColor: theme.text }]}>
      <Icon name="utensils" size={22} color={theme.background} />
    </View>
  );
}

/** The ink pill at the foot of a Home square (white on the dark theme), like the icon circle. */
function SquareButton({ label, onPress, mark = false }: { label: string; onPress: () => void; mark?: boolean }) {
  const theme = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={label} style={[styles.squareButton, { backgroundColor: theme.text }]}>
      {mark ? <BrandMark height={9} color={theme.background} /> : null}
      <ThemedText style={[styles.squareButtonText, { color: theme.background }]} numberOfLines={1}>
        {label}
      </ThemedText>
      {mark ? null : <Icon name="chevronRight" size={12} color={theme.background} />}
    </PressableScale>
  );
}

function CreateSquare() {
  const theme = useTheme();
  const open = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: { kind: 'diet', choose: '1' } } as unknown as Href);
  };
  return (
    <View style={styles.squareWrap}>
      <PressableScale onPress={open} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Piano nutrizionale: crea il tuo piano" testID="home-create-diet-plan">
        <View style={[styles.square, { backgroundColor: theme.backgroundElevated }]}>
          <ThemedText style={styles.squareHeading} numberOfLines={1}>
            Prossimo pasto
          </ThemedText>
          <MonoLabel style={{ fontSize: 9 }}>Nessun piano</MonoLabel>
          <View style={styles.squarePhoto}>
            <MealCircle />
          </View>
          <ThemedText style={styles.squareTitle} numberOfLines={1}>
            Il tuo piano nutrizionale
          </ThemedText>
          <SquareButton label="Crea piano" onPress={open} mark />
        </View>
      </PressableScale>
    </View>
  );
}

function CreateCard() {
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(withDelay(900, withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 2600 }), withTiming(0, { duration: 0 })), -1)));
  }, [reduceMotion, sweep]);
  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0,
    transform: [{ translateX: -60 + sweep.value * 220 }, { skewX: '-18deg' }],
  }));
  const open = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: { kind: 'diet', choose: '1' } } as unknown as Href);
  };

  return (
    <PressableScale onPress={open} scaleTo={0.98} haptic="press" style={styles.wrap} accessibilityRole="button" accessibilityLabel="Piano nutrizionale: nessun piano. Crea il tuo piano" testID="home-create-diet-plan">
      <FlatCard radius={Radius.large} style={styles.create}>
        <View style={styles.text}>
          <ThemedText style={styles.title} numberOfLines={1}>
            Il tuo piano nutrizionale
          </ThemedText>
          <ThemedText style={styles.createSub} themeColor="textSecondary" numberOfLines={2}>
            Calorie e pasti su misura per il tuo obiettivo
          </ThemedText>
        </View>
        <View style={styles.createButton}>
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
  squareWrap: { flex: 1 },
  // Same size as the Assunte / Bruciate cards above.
  square: { height: 188, borderRadius: 26, padding: 16, gap: 2 },
  squareButton: { marginTop: 8, height: 34, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10 },
  squareButtonText: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  squareHead: { flexDirection: 'row', alignItems: 'center' },
  squarePhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mealCircle: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  squareHeading: { fontSize: 15, lineHeight: 19, fontWeight: '500' },
  squareTitle: { fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center' },
  squareSub: { fontSize: 11, lineHeight: 14 },
  createPill: { marginTop: 8, height: 34, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  createPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  wrap: {},
  card: { padding: 14, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  headerTime: { fontSize: 13, lineHeight: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  body: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  right: { flex: 1, gap: 6 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 21, fontWeight: '700', letterSpacing: -0.3 },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  kcal: { fontSize: 22, lineHeight: 26, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  kcalUnit: { fontSize: 13, lineHeight: 26, fontWeight: '600' },
  macros: { flexDirection: 'row', gap: 14 },
  macro: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  macroLetter: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  macroValue: { fontSize: 13, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  macroUnit: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
  mealSub: { fontSize: 12, lineHeight: 16 },
  mealKcal: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  buttonText: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  create: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  createSub: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  createButton: { height: BUTTON, borderRadius: BUTTON / 2, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14 },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 50 },
});
