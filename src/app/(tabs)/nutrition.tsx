import { router, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { openPopup } from '@/lib/open-popup';
import { FoodLogExportPopup } from '@/components/nutrition/food-log-export-popup';
import { DayCompleteCard } from '@/components/share/day-complete-card';
import { StickerSharePopup } from '@/components/share/sticker-share-popup';
import { canMakeStickers } from '@/lib/share/share-image';
import { FoodSearchModal } from '@/components/nutrition/food-search-modal';
import { pickMealPhoto, type PickedMealPhoto } from '@/lib/api/meal-photo';
import { MealCard } from '@/components/nutrition/meal-card';
import { MealRecipeSheet } from '@/components/nutrition/meal-recipe-sheet';
import { LinearGradient } from 'expo-linear-gradient';
import { HEADER_LIST_TOP, HERO_PAINTS_ITSELF, ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { DayCalendarModal } from '@/components/ui/day-calendar-modal';
import { Icon } from '@/components/ui/icon';
import { TabHeader } from '@/components/tab-header';
import { ProgressRing } from '@/components/ui/progress-ring';
import { TickProgressBar } from '@/components/ui/tick-progress-bar';
import { useEnsurePlan } from '@/hooks/use-ensure-plan';
import { Layout } from '@/constants/theme';
import { ColorSchemeOverride } from '@/hooks/color-scheme-override';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useIsSelectedTab } from '@/hooks/use-is-selected-tab';
import { useOpenCountUp } from '@/hooks/use-open-count-up';
import { useTheme } from '@/hooks/use-theme';
import { daysAgoISO, isoMondayIndex } from '@/lib/mock/dates';
import { inMealOrder } from '@/lib/planning/meal-slots';
import { currentMonthIndex } from '@/lib/planning/plan-progress';
import type { PlanMeal } from '@/lib/planning/types';
import {
  entriesForSlot,
  MEAL_SLOTS,
  sumMacros,
  useNutritionStore,
  type MealFoodEntry,
  type MealSlot,
} from '@/store/nutrition-store';
import { usePlanStore } from '@/store/plan-store';
import { useUserStore } from '@/store/user-store';
import { hapticSelection, hapticSuccess } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';

const SCREEN_PADDING = Layout.screenGutter;
/** The hero's top: pure black in both schemes, so the box starts black at the top edge of the screen. */
const HERO_LIGHT = '#1D4A4E';
const HERO_DARK = '#1D4A4E';
/** "Brace": the hero starts in pure black at the top and glows into FitLab orange at its bottom edge. */
// Many close stops along an eased curve (black held at the top, orange building toward the bottom), so the ramp
// has no visible kinks or bands; it runs straight down so the top edge meets the header's black with no seam.
// design-new (orra): the green of the "Assunte" card — petrol at the top, through green, to a lime glow at the bottom.
const HERO_EMBER = ['#1D4A4E', '#215450', '#265F53', '#2C6B57', '#33785C', '#3A8663', '#3E9470', '#4FA06F', '#68AE6E', '#86BF6C'] as const;
const HERO_EMBER_LOCATIONS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
/** Brighter macro colours and a light track, so the rings still read where the hero turns orange. */
const HERO_RING_TRACK = 'rgba(255,255,255,0.28)';
const HERO_CALORIE_BAR = '#FFFFFF';
const HERO_PADDING_TOP = 6;
const HERO_PULL_EXTRA = 800;

/** Italian thousands-separated magnitude ("2.254"), hand-rolled for the
 * same reason as Home's: toLocaleString(appLocale()) doesn't reliably group on
 * Hermes / minimal-ICU web builds. */
function formatKcal(n: number): string {
  return Math.round(Math.abs(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Nutrizione: the day's calorie tracking. The FitLab recipe book (Ricette) is parked for now in
 * `components/nutrition/recipes-page.tsx`: kept in the repo, not mounted. */
export default function NutritionScreen() {
  return <CalorieTracking />;
}

function CalorieTracking() {
  const currentUser = useUserStore();
  const entries = useNutritionStore((s) => s.entries);
  const removeEntry = useNutritionStore((s) => s.removeEntry);
  const addEntry = useNutritionStore((s) => s.addEntry);
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const [activeSlot, setActiveSlot] = useState<MealSlot | null>(null);
  const [editingEntry, setEditingEntry] = useState<MealFoodEntry | null>(null);
  /** How "Aggiungi alimento" opens: on the list, on the barcode scanner, or on a photo already taken. */
  const [addStart, setAddStart] = useState<{ scanner?: boolean; photo?: PickedMealPhoto } | null>(null);
  const today = daysAgoISO(0);
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [recipeMeal, setRecipeMeal] = useState<PlanMeal | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const theme = useTheme();
  // Every meal opens showing its foods; tapping a meal's header folds it.
  const [foldedSlots, setFoldedSlots] = useState<MealSlot[]>([]);

  // Scrolling down, the macro rings stay pinned under the header (compact); back at the top the full card,
  // calories included, is the only one showing again. The compact copy comes in just as the card's rings
  // reach the header, so they read as staying put.
  const scrollOffset = useSharedValue(0);
  const ringsTop = useSharedValue(1e9);
  const heroHeight = useSharedValue(0);
  const pinnedProgress = useDerivedValue(() =>
    interpolate(scrollOffset.value, [ringsTop.value - 30, ringsTop.value + 40], [0, 1], 'clamp')
  );

  useEnsurePlan('diet');

  const monthIndex = dietPlan ? currentMonthIndex(dietPlan) : 1;
  const currentMonthData = dietPlan?.months.find((m) => m.monthIndex === monthIndex);

  // The generated plan's own targets for the active month take priority
  // over the static profile defaults — same rule Home follows, so the two
  // screens never show different "obiettivo" numbers.
  // Tracking is opt-in (spec request): a date's totals never populate
  // themselves just from opening it — the user explicitly approves "follow
  // the meal plan for this day" with the switch below.
  const planDayForSelectedDate = currentMonthData?.weeklySplit[isoMondayIndex(selectedDate)];

  // The day's own target (training days eat more than rest days), then the month's average, then the profile.
  const calorieTarget = planDayForSelectedDate?.calorieTarget ?? currentMonthData?.calorieTarget ?? currentUser.dailyCalorieTarget;
  const macroTargets = planDayForSelectedDate?.macroTargetsG ?? currentMonthData?.macroTargetsG ?? currentUser.macroTargetsG;

  // The meals the person actually has (from the plan); a user without a menu (no plan, or only their own calorie and
  // macro targets) sees the six generic slots.
  const mealSlots = planDayForSelectedDate && planDayForSelectedDate.meals.length > 0
    ? inMealOrder(planDayForSelectedDate.meals).map((m) => {
        const meta = MEAL_SLOTS.find((x) => x.id === m.slotId);
        return { id: m.slotId as MealSlot, label: m.label, icon: meta?.icon ?? ('mealSnack' as const) };
      })
    : MEAL_SLOTS;

  // The calorie goal of any day, for the exported PDF: that weekday's plan target, else the profile's.
  const targetFor = (date: string) =>
    currentMonthData?.weeklySplit[isoMondayIndex(date)]?.calorieTarget ?? currentMonthData?.calorieTarget ?? (currentUser.dailyCalorieTarget || null);

  // The iPhone widget's buttons: /nutrition?log=<slot> logs that meal of today's diet as planned (or, for a free
  // meal or one already started, opens its food search); /nutrition?recipe=<slot> opens its recipe. Each link is
  // consumed once the plan is loaded (params cleared), so a reload never logs the meal twice.
  const { log: logParam, recipe: recipeParam } = useLocalSearchParams<{ log?: string; recipe?: string }>();
  const todayPlanDay = currentMonthData?.weeklySplit[isoMondayIndex(today)];
  useEffect(() => {
    if (!logParam && !recipeParam) return;
    if (!todayPlanDay) return; // the plan is still loading
    router.setParams({ log: undefined, recipe: undefined });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a one-off command from the URL, not derived state
    setSelectedDate(today);
    if (recipeParam) {
      const meal = todayPlanDay.meals.find((m) => m.slotId === recipeParam);
      if (meal?.recipe) setRecipeMeal(meal);
      return;
    }
    const slot = logParam as MealSlot;
    const meal = todayPlanDay.meals.find((m) => m.slotId === slot);
    const started = entriesForSlot(useNutritionStore.getState().entries, slot, today).length > 0;
    if (meal && !meal.isFreeMeal && !meal.eatOut && meal.items.length > 0 && !started) {
      meal.items.forEach((item) => addEntry(slot, item.foodId, item.grams, today));
      hapticSuccess();
    } else {
      setEditingEntry(null);
      setActiveSlot(slot);
    }
  }, [logParam, recipeParam, todayPlanDay, today, addEntry]);

  const mealsHeading =
    selectedDate === today
      ? 'Pasti di oggi'
      : `Pasti del ${new Date(selectedDate).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long' })}`;


  const dayEntries = entries.filter((e) => e.date === selectedDate);
  const totals = sumMacros(dayEntries);
  // On opening the page the kcal and then the macros count up from 0, one after the other; the rings and the bar
  // fill with them. Later changes glide from the figure shown.
  const pageOpen = useIsSelectedTab();
  const shownKcal = useOpenCountUp(totals.kcal, pageOpen, 120, 1200);
  const shownProtein = useOpenCountUp(totals.protein, pageOpen, 260);
  const shownCarbs = useOpenCountUp(totals.carbs, pageOpen, 360);
  const shownFats = useOpenCountUp(totals.fats, pageOpen, 460);
  const shownTotals = { ...totals, kcal: shownKcal, protein: shownProtein, carbs: shownCarbs, fats: shownFats };
  const calorieRatio = calorieTarget > 0 ? totals.kcal / calorieTarget : 0;

  // Macro colours from the dark palette: they sit on the black hero in both schemes.
  const macroRings = [
    // design-new: white rings on the green hero, like the bars of the orra cards.
    { key: 'protein' as const, label: 'P', color: '#FFFFFF', target: macroTargets.protein },
    { key: 'carbs' as const, label: 'C', color: '#FFFFFF', target: macroTargets.carbs },
    { key: 'fats' as const, label: 'G', color: '#FFFFFF', target: macroTargets.fats },
  ];
  // The day is complete when the main meals (breakfast, lunch, dinner) all have something logged and the calories are
  // within 10% of the goal; snacks are optional. Then Nutrizione says so and offers the day as a sticker for an Instagram
  // story (web only: the sticker is drawn on a canvas). Any day with food logged can be shared from the meals' header.
  const MAIN_MEALS: MealSlot[] = ['colazione', 'pranzo', 'cena'];
  const mealsDone = mealSlots.map((meta) => entriesForSlot(entries, meta.id, selectedDate).length > 0);
  const mainMeals = mealSlots.filter((meta) => MAIN_MEALS.includes(meta.id));
  const mainDone = mainMeals.length > 0 && mainMeals.every((meta) => entriesForSlot(entries, meta.id, selectedDate).length > 0);
  const dayLogged = mealsDone.some(Boolean);
  const dayComplete = canMakeStickers && selectedDate <= today && mainDone && calorieTarget > 0 && Math.abs(calorieRatio - 1) <= 0.1;
  const canShareDay = canMakeStickers && selectedDate <= today && dayLogged;
  const stickerDate = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '').toUpperCase();
  const appScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const heroColor = appScheme === 'dark' ? HERO_DARK : HERO_LIGHT;
  useHeroStatusBar();

  return (
    <ScreenScroll
      reveal
      header={
        <ColorSchemeOverride.Provider value="dark">
          <TabHeader title="Nutrizione" collapseOn={scrollOffset} actionsScheme={appScheme} onCalendarPress={() => openPopup(() => setCalendarOpen(true))} />
        </ColorSchemeOverride.Provider>
      }
      topSurface={heroColor}
      topSurfaceGradient={{ colors: [heroColor, ...HERO_EMBER], locations: HERO_EMBER_LOCATIONS }}
      heroHeight={heroHeight}
      pinned={
        <ColorSchemeOverride.Provider value="dark">
          <PinnedMacroRings rings={macroRings} totals={shownTotals} calorieTarget={calorieTarget} />
        </ColorSchemeOverride.Provider>
      }
      pinnedProgress={pinnedProgress}
      scrollOffset={scrollOffset}
      contentContainerStyle={styles.page}>
      {/* The day's calories and macros on a full-width black-to-orange hero that runs up under the header to the top edge. */}
      <ColorSchemeOverride.Provider value="dark">
        {/* The hero draws no background: ScreenScroll paints the gradient behind it, as a box that shrinks into the
            pinned strip as the page scrolls. Clipped, so its content never spills past the box's bottom edge. */}
        <View style={styles.heroWrap}>
        {HERO_PAINTS_ITSELF ? (
          // Web: the gradient scrolls with the hero itself, so it never drifts out of step (see HERO_PAINTS_ITSELF).
          <View style={[styles.heroPaint, { backgroundColor: heroColor, pointerEvents: 'none' }]}>
            <LinearGradient colors={[heroColor, ...HERO_EMBER]} locations={HERO_EMBER_LOCATIONS} style={styles.heroPaintGradient} />
          </View>
        ) : null}
        <View style={styles.hero} onLayout={(e) => heroHeight.set(e.nativeEvent.layout.height)}>
          <CalorieHero
            scrollOffset={scrollOffset}
            title={selectedDate === today ? 'Calorie di oggi' : 'Calorie del giorno'}
            totals={shownTotals}
            calorieTarget={calorieTarget}
            calorieRatio={calorieRatio}
            rings={macroRings}
            onRingsLayout={(y) => ringsTop.set(HERO_PADDING_TOP + y)}
          />
        </View>
        </View>
      </ColorSchemeOverride.Provider>

      {dayComplete ? (
        <View style={styles.dayComplete}>
          <DayCompleteCard kcal={totals.kcal} target={calorieTarget} onShare={() => openPopup(() => setShareOpen(true))} />
        </View>
      ) : null}

      <View style={styles.mealsHeader}>
        <ThemedText style={styles.sectionTitle}>{mealsHeading}</ThemedText>
        {canShareDay ? (
          <Pressable
            onPress={() => {
              hapticSelection();
              openPopup(() => setShareOpen(true));
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Condividi la giornata"
            style={({ pressed }) => [styles.downloadButton, styles.shareDayButton, { opacity: pressed ? 0.5 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
            <Icon name="share" size={21} color={theme.text} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => {
            hapticSelection();
            openPopup(() => setExportOpen(true));
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Scarica i pasti in PDF"
          style={({ pressed }) => [styles.downloadButton, { opacity: pressed ? 0.5 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
          <Icon name="download" size={21} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.mealsList}>
        {mealSlots.map((meta) => {
          const slotEntries = entriesForSlot(entries, meta.id, selectedDate);
          return (
            <MealCard
              key={meta.id}
              label={meta.label}
              icon={meta.icon}
              entries={slotEntries}
              totals={sumMacros(slotEntries)}
              expanded={!foldedSlots.includes(meta.id)}
              onToggle={() => {
                hapticSelection();
                setFoldedSlots((folded) => (folded.includes(meta.id) ? folded.filter((id) => id !== meta.id) : [...folded, meta.id]));
              }}
              onEditEntry={(entry) => {
                setEditingEntry(entry);
                setAddStart(null);
                setActiveSlot(meta.id);
              }}
              onDeleteEntry={(entry) => {
                removeEntry(entry.id);
              }}
              onAddFood={(mode) => {
                setEditingEntry(null);
                if (mode === 'photo') {
                  // The camera opens on this very tap (the browser allows it only here); the sheet opens with the photo.
                  pickMealPhoto()
                    .then((photo) => {
                      if (!photo) return;
                      setAddStart({ photo });
                      setActiveSlot(meta.id);
                    })
                    .catch((err) => Alert.alert(err instanceof Error ? err.message : 'Non riesco ad aprire la fotocamera.'));
                  return;
                }
                setAddStart(mode === 'scan' ? { scanner: true } : null);
                setActiveSlot(meta.id);
              }}
            />
          );
        })}
      </View>


      <DayCalendarModal
        visible={calendarOpen}
        selectedDate={selectedDate}
        showGoalStatus
        onSelectDate={setSelectedDate}
        onClose={() => setCalendarOpen(false)}
      />

      <FoodLogExportPopup visible={exportOpen} onClose={() => setExportOpen(false)} selectedDate={selectedDate} targetFor={targetFor} />

      <MealRecipeSheet meal={recipeMeal} onClose={() => setRecipeMeal(null)} />

      {canShareDay ? (
        <StickerSharePopup
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          subtitle={dayComplete ? 'La tua giornata in target, da incollare in una storia.' : 'La tua giornata, da incollare in una storia.'}
          fileName={`fitlab-giornata-${selectedDate}`}
          toggles={[
            { id: 'macros', label: 'Mostra i macro', initial: true },
            { id: 'target', label: 'Mostra l’obiettivo kcal', initial: true },
          ]}
          build={(_, t) => ({
            kind: 'day',
            dateLabel: stickerDate,
            kcal: totals.kcal,
            target: calorieTarget,
            macros: [
              { label: 'Proteine', grams: totals.protein, target: macroTargets.protein },
              { label: 'Carbo', grams: totals.carbs, target: macroTargets.carbs },
              { label: 'Grassi', grams: totals.fats, target: macroTargets.fats },
            ],
            showMacros: t.macros,
            showTarget: t.target,
            complete: dayComplete,
          })}
        />
      ) : null}

      <FoodSearchModal
        visible={activeSlot != null}
        slot={activeSlot}
        date={selectedDate}
        editEntry={editingEntry}
        startWithScanner={!!addStart?.scanner}
        initialPhoto={addStart?.photo ?? null}
        onClose={() => {
          setActiveSlot(null);
          setEditingEntry(null);
          setAddStart(null);
        }}
      />
    </ScreenScroll>
  );
}

type MacroRing = { key: 'protein' | 'carbs' | 'fats'; label: string; color: string; target: number };

/** The three macro rings in a compact strip, pinned under the header while the full card is scrolled away. */
function PinnedMacroRings({
  rings,
  totals,
  calorieTarget,
}: {
  rings: MacroRing[];
  totals: Record<MacroRing['key'] | 'kcal', number>;
  calorieTarget: number;
}) {
  return (
    <View style={styles.pinnedCard}>
      <View style={styles.pinnedKcalRow}>
        <ThemedText style={styles.pinnedKcal}>
          {formatKcal(totals.kcal)}
          <ThemedText style={styles.pinnedKcalTarget} themeColor="textTertiary">
            {' '}/ {formatKcal(calorieTarget)} kcal
          </ThemedText>
        </ThemedText>
        <View style={styles.pinnedKcalBar}>
          <TickProgressBar progress={calorieTarget > 0 ? totals.kcal / calorieTarget : 0} height={7} ticks={false} color={HERO_CALORIE_BAR} />
        </View>
      </View>
      <View style={styles.pinnedRingsRow}>
        {rings.map((macro) => (
          <View key={macro.key} style={styles.pinnedRingCol}>
            <ProgressRing
              size={46}
              strokeWidth={4}
              progress={macro.target > 0 ? totals[macro.key] / macro.target : 0}
              color={macro.color}
              trackColor={HERO_RING_TRACK}>
              <ThemedText style={styles.pinnedRingValue}>{Math.round(totals[macro.key])}</ThemedText>
            </ProgressRing>
            <ThemedText style={styles.pinnedRingLabel}>{macro.label}</ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

/** While Nutrizione is the open tab the status bar is drawn in white, over the black header, in both schemes. */
function useHeroStatusBar() {
  const focused = useIsSelectedTab();
  const scheme = useColorScheme();
  useEffect(() => {
    if (!focused) return;
    setStatusBarStyle('light', true);
    return () => setStatusBarStyle(scheme === 'dark' ? 'light' : 'dark', true);
  }, [focused, scheme]);
}

/**
 * The hero's content, drawn with the dark palette: the day's calories large on the left with the goal beside them,
 * the green bar, and the three macro rings.
 */
function CalorieHero({
  title,
  totals,
  calorieTarget,
  calorieRatio,
  rings,
  onRingsLayout,
  scrollOffset,
}: {
  scrollOffset: SharedValue<number>;
  title: string;
  totals: Record<MacroRing['key'] | 'kcal', number>;
  calorieTarget: number;
  calorieRatio: number;
  rings: MacroRing[];
  onRingsLayout: (y: number) => void;
}) {
  const theme = useTheme();
  // As the page scrolls the content drifts down a little slower than the hero and dims, so it sinks under the
  // header softly instead of being cut by it; pulled past the top it stays put.
  const [height, setHeight] = useState(260);
  const parallaxStyle = useAnimatedStyle(() => {
    const y = Math.max(0, scrollOffset.value);
    return {
      // Gone a little before the box reaches the pinned strip, whose content fades in only after it.
      opacity: interpolate(y, [0, height * 0.45], [1, 0], 'clamp'),
      transform: [{ translateY: y * 0.22 }, { scale: interpolate(y, [0, height], [1, 0.97], 'clamp') }],
    };
  });
  return (
    <Animated.View style={parallaxStyle} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View style={styles.heroHead}>
        <View style={styles.cardTitleRow}>
          <Icon name="flameLine" size={20} color={theme.textSecondary} strokeWidth={1.5} />
          <ThemedText style={styles.heroLabel} themeColor="textSecondary">
            {title}
          </ThemedText>
        </View>
      </View>

      <View style={styles.bigNumberRow}>
        <ThemedText style={styles.bigNumber}>{formatKcal(totals.kcal)}</ThemedText>
        <ThemedText style={styles.bigNumberSuffix} themeColor="textSecondary">
          / {formatKcal(calorieTarget)} kcal
        </ThemedText>
      </View>

      <View style={styles.calorieBar}>
        <TickProgressBar progress={calorieRatio} height={8} ticks={false} color={HERO_CALORIE_BAR} />
      </View>

      <View style={styles.ringsRow} onLayout={(e) => onRingsLayout(e.nativeEvent.layout.y)}>
        {rings.map((macro) => (
          <View key={macro.key} style={styles.ringCol}>
            <ProgressRing
              size={66}
              strokeWidth={5}
              progress={macro.target > 0 ? totals[macro.key] / macro.target : 0}
              color={macro.color}
              trackColor={HERO_RING_TRACK}>
              <ThemedText style={styles.ringValue}>{Math.round(totals[macro.key])} g</ThemedText>
            </ProgressRing>
            <ThemedText style={[styles.ringLabel, { color: '#FFFFFF' }]}>
              {macro.label}{' '}
              <ThemedText style={[styles.ringTarget, { color: 'rgba(255,255,255,0.85)' }]}>
                / {Math.round(macro.target)} g
              </ThemedText>
            </ThemedText>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  // Type scale: page title 28 > section title 19 > card title 15.
  pageTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  // Full width: it steps out of the page gutter and up to meet the header, which shares its colour.
  heroWrap: {
    marginHorizontal: -SCREEN_PADDING,
    marginTop: -HEADER_LIST_TOP,
  },
  // Web only: the hero's gradient, with its top colour running on above it for a pull past the top.
  heroPaint: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: -HERO_PULL_EXTRA,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  heroPaintGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: HERO_PULL_EXTRA,
  },
  hero: {
    paddingHorizontal: SCREEN_PADDING + 4,
    paddingTop: HERO_PADDING_TOP,
    paddingBottom: 22,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  heroHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bigNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 6,
  },
  bigNumber: {
    fontSize: 56,
    lineHeight: 62,
    fontWeight: '800',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  bigNumberSuffix: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  calorieBar: {
    marginTop: 12,
  },
  ringsRow: {
    flexDirection: 'row',
    marginTop: 18,
  },
  ringCol: {
    flex: 1,
    alignItems: 'center',
  },
  ringValue: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
  },
  ringLabel: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
  },
  ringTarget: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
  },
  pinnedCard: {
    paddingHorizontal: 4,
    gap: 8,
  },
  pinnedKcalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pinnedKcal: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '800',
  },
  pinnedKcalTarget: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
  },
  pinnedKcalBar: {
    flex: 1,
  },
  pinnedRingsRow: {
    flexDirection: 'row',
  },
  pinnedRingCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pinnedRingValue: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '800',
  },
  pinnedRingLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
  },
  dayComplete: { marginTop: 18 },
  mealsHeader: {
    marginTop: 18,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  // Beside the download button, at the header's right end.
  shareDayButton: { marginLeft: 'auto', marginRight: 6 },
  downloadButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealsList: {
    gap: 10,
  },
});
