import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/motion/pressable-scale';
import { DishPhoto, DishPlaceholder } from '@/components/nutrition/dish-photo';
import { usePlanNeverRequested } from '@/components/plans/plan-source-banner';
import { ThemedText } from '@/components/themed-text';
import { BrandMark } from '@/components/ui/brand-mark';
import { FlatCard } from '@/components/ui/flat-card';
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
import { useNutritionStore } from '@/store/nutrition-store';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { nextMeal } from '@/widgets/widget-extras';

/** The dish photo on the left of the card. */
const PHOTO = 104;
/** "Vedi ricetta": as tall as Home's "Inizia". */
const BUTTON = 40;

/**
 * Home: the diet's next meal by the clock (at 11:00 lunch; after dinner, tomorrow's breakfast) in one wide card: the
 * dish photo on the left; on the right the dish, the meal's calories and macros, and "Vedi ricetta", which opens that
 * meal's recipe on Piani → Nutrizione. With no diet made yet, an invitation to create one.
 */
export function PlanTiles() {
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const generating = usePlanStore((s) => s.isGenerating);
  const answers = useOnboardingStore((s) => s.answers);
  const neverRequested = usePlanNeverRequested('diet');
  const entries = useNutritionStore((s) => s.entries);
  const hours = useElapsedHours();
  // A frozen diet, or a questionnaire condition that needs a professional: no meal and no invitation.
  const paused = dietPlan?.supervision != null || (Object.keys(answers).length > 0 && supervisionReasons(buildUserContext(answers)).length > 0);

  if (paused) return null;
  if (!dietPlan) return generating || !neverRequested ? null : <CreateCard />;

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
  return <NextMealCard meal={meal} photo={photo} date={date} />;
}

function NextMealCard({ meal, photo, date }: { meal: NonNullable<ReturnType<typeof nextMeal>>; photo: ReturnType<typeof dishImage>; date: string }) {
  const theme = useTheme();
  const when = meal.when === 'domani' ? `Domani · ${meal.label}` : `${meal.label} · ${meal.time}`;
  // Same colours as the Macro tile and Nutrizione, so a macro reads the same everywhere.
  const macros = [
    { key: 'P', value: meal.protein, color: theme.accent },
    { key: 'C', value: meal.carbs, color: theme.brandGreen },
    { key: 'G', value: meal.fats, color: theme.brandYellow },
  ];
  // Piani → Nutrizione, with the popup of this very meal open on it.
  const openRecipe = () => {
    hapticTap();
    router.navigate({ pathname: '/plans', params: { kind: 'diet', meal: meal.slot, date } } as unknown as Href);
  };

  return (
    <FlatCard radius={Radius.large} style={styles.card}>
      {photo ? <DishPhoto image={photo} size={PHOTO} radius={20} /> : <DishPlaceholder size={PHOTO} radius={20} />}
      <View style={styles.right}>
        <View style={styles.text}>
          <ThemedText style={styles.overline} themeColor="textTertiary" numberOfLines={1}>
            {when}
          </ThemedText>
          <ThemedText style={styles.title} numberOfLines={2}>
            {meal.name}
          </ThemedText>
          <View style={styles.macros} accessible accessibilityLabel={`${formatKcal(meal.kcal)} kcal, proteine ${meal.protein} grammi, carboidrati ${meal.carbs} grammi, grassi ${meal.fats} grammi`}>
            <ThemedText style={styles.kcal}>
              {formatKcal(meal.kcal)}
              <ThemedText style={styles.unit} themeColor="textTertiary">
                {' kcal'}
              </ThemedText>
            </ThemedText>
            {macros.map((m) => (
              <ThemedText key={m.key} style={styles.macro}>
                <ThemedText style={[styles.macroLetter, { color: m.color }]}>{m.key} </ThemedText>
                {m.value}
                <ThemedText style={styles.unit} themeColor="textTertiary">
                  g
                </ThemedText>
              </ThemedText>
            ))}
          </View>
        </View>
        {meal.hasRecipe ? (
          <PressableScale onPress={openRecipe} haptic="press" style={styles.buttonCell} accessibilityRole="button" accessibilityLabel={`Vedi ricetta: ${meal.name}`} testID="home-next-meal-recipe">
            <View style={styles.button}>
              <LinearGradient colors={Brand.successGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <ThemedText style={[styles.buttonText, { color: OnBrand.text }]} numberOfLines={1}>
                Vedi ricetta
              </ThemedText>
            </View>
          </PressableScale>
        ) : null}
      </View>
    </FlatCard>
  );
}

/**
 * No diet yet: the invitation to have one, which opens Piani on Nutrizione with the ways to have it already unfolded.
 * A soft light sweeps the button every few seconds to draw the eye.
 */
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
  wrap: { marginTop: 10 },
  card: { marginTop: 10, padding: 14, flexDirection: 'row', gap: 14 },
  right: { flex: 1, justifyContent: 'space-between', gap: 10 },
  text: { flex: 1, gap: 2 },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.1 },
  title: { fontSize: 16, lineHeight: 20, fontWeight: '800', letterSpacing: -0.3 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, rowGap: 2, marginTop: 4 },
  kcal: { fontSize: 13, lineHeight: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  macro: { fontSize: 13, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  macroLetter: { fontSize: 12, lineHeight: 17, fontWeight: '800' },
  unit: { fontSize: 11, lineHeight: 17, fontWeight: '600' },
  buttonCell: { alignSelf: 'flex-end' },
  button: { height: BUTTON, borderRadius: BUTTON / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  create: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  createSub: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  createButton: { height: BUTTON, borderRadius: BUTTON / 2, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14 },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 50 },
});
