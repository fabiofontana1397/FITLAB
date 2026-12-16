import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { BarcodeScanner } from '@/components/nutrition/barcode-scanner';
import { FoodScoreSheet, useScoreColor } from '@/components/nutrition/food-score-sheet';
import { FoodThumb } from '@/components/nutrition/food-thumb';
import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { AppTextInput } from '@/components/ui/app-text';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { SheetScreen } from '@/components/ui/sheet-screen';
import { HorizontalScrollDefaults, ListDefaults } from '@/constants/scroll';
import { Layout } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { analyzeMealPhoto, pickMealPhoto, type MealPhotoItem, type PickedMealPhoto } from '@/lib/api/meal-photo';
import { instantSearchResults, lookupBarcode, rememberFood, searchFoodDatabase, searchOnlineFoods, warmUpFoodSearch } from '@/lib/api/food-search';
import { hapticSelection, hapticSuccess, hapticToggle } from '@/lib/haptics';
import { FOOD_DATABASE, findFood, searchFood, type FoodItem } from '@/lib/mock/food-database';
import { foodScore } from '@/lib/nutrition/food-score';
import { useFavoriteFoodsStore } from '@/store/favorite-foods-store';
import { useNutritionStore, type MealSlot } from '@/store/nutrition-store';

const PAGE_PADDING = Layout.screenGutter;
/** Shortest query sent to the server (packaged products); shorter ones only search the bundled catalogue. */
const ONLINE_MIN_CHARS = 3;
/** Pause in typing before the server is asked. */
const SEARCH_DEBOUNCE_MS = 90;
/** The browser's black focus ring around a text field: the field's own box is the affordance. */
const webNoOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as object;
/** How far the − and + buttons move the quantity. */
const GRAMS_STEP = 10;
/** The score ring on the detail. */
const SCORE_RING = 54;
/** Below this window height (iPhone SE, mini) the score moves next to the name as a small line, so the page still fits without scrolling. */
const COMPACT_BELOW_HEIGHT = 720;
const SCORE_STROKE = 5;
/** Height of the fade under the chips. */
const FADE_HEIGHT = 22;

/** Shown (in this order) until the user's own history says otherwise. */
const DEFAULT_FAVORITE_IDS = ['chicken-breast', 'cottage-cheese', 'greek-yogurt', 'apple', 'mixed-salad', 'eggs'];

/**
 * Which meals share one Recenti list. Colazione, pranzo and cena each have their own; the three snacks are
 * one list, since a snack is the same kind of food at any hour.
 */
type RecentGroup = 'colazione' | 'pranzo' | 'cena' | 'spuntino';
const RECENT_GROUP: Record<MealSlot, RecentGroup> = {
  colazione: 'colazione',
  spuntinoMattina: 'spuntino',
  pranzo: 'pranzo',
  spuntinoPomeriggio: 'spuntino',
  cena: 'cena',
  spuntinoSera: 'spuntino',
};
/** How the Recenti list names the meal it is for: "Mangiati di recente a colazione". */
const RECENT_GROUP_LABEL: Record<RecentGroup, string> = { colazione: 'a colazione', pranzo: 'a pranzo', cena: 'a cena', spuntino: 'negli spuntini' };
/** Until something has been logged in a meal, its Recenti suggests foods that suit that meal. */
const STARTERS: Record<RecentGroup, string[]> = {
  colazione: ['greek-yogurt', 'oats', 'eggs', 'egg-whites', 'fette-biscottate', 'jam', 'ricotta', 'banana'],
  spuntino: ['greek-yogurt', 'apple', 'banana', 'kiwi', 'almonds', 'walnuts', 'rice-cakes', 'bresaola'],
  pranzo: ['pasta', 'rice-basmati', 'potato', 'chickpeas', 'chicken-breast', 'turkey-breast', 'mixed-salad', 'olive-oil'],
  cena: ['rice-basmati', 'potato', 'lentils', 'salmon', 'cod', 'beef-lean', 'zucchini', 'olive-oil'],
};

type CategoryId = FoodItem['category'];
type ListTab = 'preferiti' | 'recenti';
/** What the list shows: one of the two personal lists, or one category of the catalogue. */
type View_ = { kind: 'tab'; id: ListTab } | { kind: 'category'; id: CategoryId };

/** The chips under the search field: the three macros first, then the other categories ("altro" has no chip: it is only found by search). */
const CATEGORY_CHIPS: { id: CategoryId; label: string; icon: IconName }[] = [
  { id: 'carboidrati', label: 'Carboidrati', icon: 'carbs' },
  { id: 'proteine', label: 'Proteine', icon: 'protein' },
  { id: 'grassi', label: 'Grassi', icon: 'fats' },
  { id: 'latticini', label: 'Latticini', icon: 'categoryDairy' },
  { id: 'frutta', label: 'Frutta', icon: 'nutrition' },
  { id: 'verdura', label: 'Verdura', icon: 'foodVeg' },
  { id: 'legumi', label: 'Legumi', icon: 'categoryLegumes' },
];

const LIST_TABS: { id: ListTab; label: string; icon: IconName }[] = [
  { id: 'preferiti', label: 'Preferiti', icon: 'star' },
  { id: 'recenti', label: 'Recenti', icon: 'clock' },
];

export type FoodSearchModalProps = {
  visible: boolean;
  slot: MealSlot | null;
  date: string;
  /** When set, the screen opens on that logged entry's detail (food +
   * grams) so the user edits it in place instead of adding a new one. */
  editEntry?: { id: string; foodId: string; grams: number } | null;
  onClose: () => void;
  /** Called after a food is saved (not on cancel), e.g. to move to Nutrizione once logged from Home. */
  onSaved?: () => void;
  /** Opens straight on the barcode scanner (the "Codice" button of a meal in Nutrizione). */
  startWithScanner?: boolean;
  /** A photo of the plate already taken (the "Foto" button of a meal): the sheet opens on its analysis. The photo
   * is taken before the sheet opens because the browser only shows its camera sheet right after a tap. */
  initialPhoto?: PickedMealPhoto | null;
};

/** A number with one decimal at most and an Italian comma: 13,4. */
function fmt(n: number): string {
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

/** Wraps the actual flow so it can be given a `key` that changes every time
 * the screen opens (see below) — remounting it is what resets the search,
 * the step and the grams back to defaults (or to the entry being edited) on
 * each open, without syncing that reset through an effect. */
export function FoodSearchModal({ visible, slot, date, editEntry, onClose, onSaved, startWithScanner, initialPhoto }: FoodSearchModalProps) {
  const mode = initialPhoto ? 'photo' : startWithScanner ? 'scan' : 'add';
  return (
    // The sheet animates itself (as Profilo and Promemoria do), so the Modal only has to be transparent.
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <FoodSearchForm
        key={visible ? (editEntry?.id ?? mode) : 'closed'}
        slot={slot}
        date={date}
        editEntry={editEntry}
        onClose={onClose}
        onSaved={onSaved}
        startWithScanner={startWithScanner}
        initialPhoto={initialPhoto}
      />
    </Modal>
  );
}

/**
 * "Aggiungi alimento", a bottom sheet like Profilo and Promemoria, in two steps:
 * 1. the list — the search field with the barcode button, the Preferiti /
 *    Recenti selector, the category chips (Carboidrati, Proteine, Grassi, then
 *    the others) and the foods, which scroll under the chips with a fade; each
 *    food has a star to put it among the Preferiti. A tap on a food opens
 * 2. its detail, on one page without scrolling — the picture beside the name,
 *    the FitLab score, "Quantità" with − / +, the calories and macros for that
 *    quantity, the values per 100 g and "Aggiungi al pasto" (solid orange).
 * Editing a logged food opens straight on step 2.
 */
function FoodSearchForm({ slot, date, editEntry, onClose, onSaved, startWithScanner, initialPhoto }: Omit<FoodSearchModalProps, 'visible'>) {
  const theme = useTheme();
  const compact = useWindowDimensions().height < COMPACT_BELOW_HEIGHT;
  const entries = useNutritionStore((s) => s.entries);
  const addEntry = useNutritionStore((s) => s.addEntry);
  const updateEntry = useNutritionStore((s) => s.updateEntry);
  const removeEntry = useNutritionStore((s) => s.removeEntry);
  const favoriteIds = useFavoriteFoodsStore((s) => s.ids);
  const toggleFavorite = useFavoriteFoodsStore((s) => s.toggle);

  const [query, setQuery] = useState('');
  const [view, setView] = useState<View_>(() => ({ kind: 'tab', id: favoriteIds.length > 0 ? 'preferiti' : 'recenti' }));
  const [hint, setHint] = useState<string | null>(null);
  const [scanning, setScanning] = useState(!!startWithScanner && !editEntry);
  const [lookingUp, setLookingUp] = useState(false);
  /** A photo of the meal: being read, or its foods to check before they are logged. */
  const [photo, setPhoto] = useState<
    | { uri: string; status: 'analyzing' }
    | { uri: string; status: 'review'; dish: string; items: MealPhotoItem[] }
    | null
  >(() => (initialPhoto && !editEntry ? { uri: initialPhoto.uri, status: 'analyzing' } : null));
  const photoRequest = useRef(0);
  /** Packaged products for the current search, from our database (the bundled catalogue answers instantly, these follow as the person types). */
  const [remote, setRemote] = useState<{ query: string; foods: FoodItem[] } | null>(null);
  /** Live Open Food Facts results, asked only with the keyboard's search key (products the database does not have yet). */
  const [online, setOnline] = useState<{ query: string; foods: FoodItem[] } | null>(null);
  /** The query being looked up online right now. */
  const [onlineLoading, setOnlineLoading] = useState<string | null>(null);
  const onlineRequest = useRef(0);
  const [selected, setSelected] = useState<FoodItem | null>(() => (editEntry ? (findFood(editEntry.foodId) ?? null) : null));
  const [grams, setGrams] = useState(() => (editEntry ? String(editEntry.grams) : String(FOOD_DATABASE[0].defaultPortionG)));

  // What the person logs most (for the order inside a category), and what they logged last in this kind of meal
  // (for Recenti): opening Colazione lists the foods of recent breakfasts, the newest first, and so on.
  const group = slot ? RECENT_GROUP[slot] : null;
  const history = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(e.foodId, (counts.get(e.foodId) ?? 0) + 1);
    // Newest day first; within a day, the last logged first.
    const ordered = entries.map((e, i) => ({ e, i })).sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i);
    const recent: string[] = [];
    for (const { e } of ordered) {
      if (group && RECENT_GROUP[e.slot] !== group) continue;
      if (!recent.includes(e.foodId)) recent.push(e.foodId);
    }
    return { counts, recent };
  }, [entries, group]);

  const searching = query.trim().length > 0;
  const toFoods = (ids: string[]) => ids.map((id) => findFood(id)).filter((f): f is FoodItem => !!f);
  /** True when Recenti has nothing to show yet and a starter set stands in for it. */
  const suggesting = !searching && view.kind === 'tab' && view.id === 'recenti' && history.recent.length === 0;
  const trimmedQuery = query.trim();

  // One list: the packaged products in our database are searched as the person types.
  // What is already known shows at once (the cached answer, or the products found for the
  // word typed so far that still match), and the server's answer replaces it a moment later.
  // Failures (offline, signed out) just leave the bundled catalogue's results.
  useEffect(() => {
    warmUpFoodSearch();
  }, []);
  useEffect(() => {
    const q = query.trim();
    if (q.length < ONLINE_MIN_CHARS) return;
    if (instantSearchResults(q)?.exact) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchFoodDatabase(q)
        .then((foods) => !cancelled && setRemote({ query: q, foods }))
        .catch((err) => console.warn('food database search unavailable', err));
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // The keyboard's search key also asks Open Food Facts live, for products not imported yet.
  // Never while typing: they allow few searches per minute and forbid search-as-you-type.
  const searchOnline = async () => {
    const q = query.trim();
    if (q.length < ONLINE_MIN_CHARS || onlineLoading === q || (online && online.query === q)) return;
    const request = ++onlineRequest.current;
    setOnlineLoading(q);
    try {
      const { foods, rateLimited } = await searchOnlineFoods(q);
      if (request !== onlineRequest.current) return;
      if (rateLimited) setHint('Troppe ricerche in questo momento. Riprova tra un minuto.');
      else setOnline({ query: q, foods });
    } catch (err) {
      console.warn('online food search unavailable', err);
      if (request === onlineRequest.current) setHint('Non riesco a cercare tra i prodotti confezionati. Riprova tra poco.');
    } finally {
      if (request === onlineRequest.current) setOnlineLoading(null);
    }
  };

  const list = useMemo(() => {
    if (searching) {
      const local = searchFood(query).slice(0, 40);
      const seen = new Set(local.map((f) => f.id));
      const q = query.trim();
      const extra: FoodItem[] = [];
      // The database's answer for this query, or meanwhile what is already known for it (see instantSearchResults).
      const fromDatabase = remote && remote.query === q ? remote.foods : (instantSearchResults(q)?.foods ?? []);
      const fromOnline = online && online.query === q ? online.foods : [];
      for (const foods of [fromDatabase, fromOnline]) {
        for (const f of foods) {
          if (seen.has(f.id)) continue;
          seen.add(f.id);
          extra.push(f);
        }
      }
      return [...local, ...extra];
    }
    if (view.kind === 'tab') {
      if (view.id === 'preferiti') return toFoods(favoriteIds);
      return toFoods(history.recent.length > 0 ? history.recent.slice(0, 30) : group ? STARTERS[group] : DEFAULT_FAVORITE_IDS);
    }
    // A category: the foods of it the person logs most first, then the catalogue's own order.
    return FOOD_DATABASE.filter((f) => f.category === view.id)
      .map((food, index) => ({ food, index }))
      .sort((a, b) => (history.counts.get(b.food.id) ?? 0) - (history.counts.get(a.food.id) ?? 0) || a.index - b.index)
      .map(({ food }) => food)
      .slice(0, 60);
  }, [searching, query, view, history, favoriteIds, remote, online, group]);

  const gramsNum = parseFloat(grams.replace(',', '.'));
  const validGrams = Number.isFinite(gramsNum) && gramsNum > 0;
  const ratio = validGrams ? gramsNum / 100 : 0;

  const openDetail = (food: FoodItem) => {
    hapticSelection();
    rememberFood(food);
    setSelected(food);
    setGrams(String(food.defaultPortionG));
  };

  const handleScanned = async (code: string) => {
    setLookingUp(true);
    try {
      const result = await lookupBarcode(code);
      setScanning(false);
      if (result.status === 'found') {
        hapticSuccess();
        openDetail(result.food);
      } else if (result.status === 'incomplete') {
        setHint(`Prodotto trovato (${code}) ma senza valori nutrizionali. Prova a cercarlo per nome.`);
      } else if (result.status === 'rateLimited') {
        setHint('Troppe ricerche in questo momento. Riprova tra un minuto.');
      } else {
        setHint(`Prodotto non trovato (${code}). Prova a cercarlo per nome.`);
      }
    } catch (err) {
      console.warn('barcode lookup failed', err);
      setHint('Non riesco a leggere il database alimenti. Riprova tra poco.');
      setScanning(false);
    } finally {
      setLookingUp(false);
    }
  };

  const handlePhoto = async () => {
    setHint(null);
    let picked;
    try {
      picked = await pickMealPhoto();
    } catch (err) {
      setHint(err instanceof Error ? err.message : 'Non riesco ad aprire la fotocamera.');
      return;
    }
    if (!picked) return;
    hapticSelection();
    readPhoto(picked);
  };

  const readPhoto = async (picked: PickedMealPhoto) => {
    const request = ++photoRequest.current;
    setPhoto({ uri: picked.uri, status: 'analyzing' });
    try {
      const ready = await picked.prepare();
      if (request !== photoRequest.current) return;
      const result = await analyzeMealPhoto(ready);
      if (request !== photoRequest.current) return;
      if (result.items.length === 0) {
        setPhoto(null);
        setHint('Non vedo alimenti in questa foto. Riprova inquadrando il piatto dall’alto.');
        return;
      }
      hapticSuccess();
      setPhoto({ uri: picked.uri, status: 'review', dish: result.dish, items: result.items });
    } catch (err) {
      if (request !== photoRequest.current) return;
      setPhoto(null);
      setHint(err instanceof Error ? err.message : 'Non riesco ad analizzare la foto. Riprova tra poco.');
    }
  };

  // Opened from the "Foto" button of a meal: the photo is already taken, read it right away.
  const startedWithPhoto = useRef(false);
  useEffect(() => {
    if (!initialPhoto || startedWithPhoto.current) return;
    startedWithPhoto.current = true;
    readPhoto(initialPhoto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancelPhoto = () => {
    photoRequest.current++;
    setPhoto(null);
  };

  const setPhotoItems = (update: (items: MealPhotoItem[]) => MealPhotoItem[]) =>
    setPhoto((p) => (p && p.status === 'review' ? { ...p, items: update(p.items) } : p));

  const savePhotoMeal = () => {
    if (!slot || !photo || photo.status !== 'review' || photo.items.length === 0) return;
    for (const item of photo.items) {
      rememberFood(item.food);
      addEntry(slot, item.food.id, item.grams, date);
    }
    hapticSuccess();
    onClose();
    onSaved?.();
  };

  const bump = (delta: number) => {
    hapticSelection();
    const base = Number.isFinite(gramsNum) ? gramsNum : 0;
    setGrams(String(Math.max(0, Math.round((base + delta) * 10) / 10)));
  };

  const handleSave = () => {
    if (!slot || !selected || !validGrams) return;
    if (editEntry) updateEntry(editEntry.id, selected.id, gramsNum);
    else addEntry(slot, selected.id, gramsNum, date);
    hapticSuccess();
    onClose();
    onSaved?.();
  };

  const handleDelete = () => {
    if (!editEntry) return;
    removeEntry(editEntry.id);
    onClose();
  };

  // The list scrolls under the search and the chips: a fade there instead of a hard edge, in once it has scrolled.
  const scrolled = useSharedValue(0);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: scrolled.value }));

  const sheetProps = { onClose, scroll: false as const, contentContainerStyle: styles.sheetContent };

  // ── Step 2: the food's detail ────────────────────────────────────────────
  if (selected) {
    const per100 = [
      { key: 'P', value: selected.protein100, color: theme.accent },
      { key: 'C', value: selected.carbs100, color: theme.brandGreen },
      { key: 'G', value: selected.fats100, color: theme.brandYellow },
    ];
    // The app's macro colours (as on Piani and Home); the bar splits by each macro's share of the calories.
    const macros: { label: string; value: number; kcal: number; color: string }[] = [
      { label: 'Proteine', value: selected.protein100 * ratio, kcal: selected.protein100 * ratio * 4, color: theme.accent },
      { label: 'Carboidrati', value: selected.carbs100 * ratio, kcal: selected.carbs100 * ratio * 4, color: theme.brandGreen },
      { label: 'Grassi', value: selected.fats100 * ratio, kcal: selected.fats100 * ratio * 9, color: theme.brandYellow },
    ];
    const macroKcal = macros.reduce((sum, m) => sum + m.kcal, 0);
    const favorite = favoriteIds.includes(selected.id);

    return (
      <SheetScreen title={editEntry ? 'Modifica alimento' : 'Aggiungi alimento'} {...sheetProps}>
        <View style={styles.detailHeader}>
          {editEntry ? (
            <View style={styles.iconButton} />
          ) : (
            <Pressable onPress={() => setSelected(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Indietro" style={styles.iconButton}>
              <Icon name="arrowBack" size={26} color={theme.text} />
            </Pressable>
          )}
          <FavoriteStar active={favorite} name={selected.name} onPress={() => toggleFavorite(selected.id)} />
        </View>

        {/* One page without scrolling: the food, its score, the quantity, the calories and macros, the values per 100 g. */}
        <View style={[styles.detailContent, compact && styles.detailContentCompact]}>
          <View style={styles.hero}>
            <FoodThumb foodId={selected.id} variant="hero" />
            <View style={styles.heroText}>
              <ThemedText style={styles.detailName} numberOfLines={2} accessibilityRole="header">
                {selected.name}
              </ThemedText>
              {selected.brand ? (
                <ThemedText style={styles.detailSub} themeColor="textTertiary" numberOfLines={1}>
                  {selected.brand}
                </ThemedText>
              ) : null}
              {/* The values per 100 g on one line under the name: kcal, then the three macros with their colours. */}
              <View
                style={styles.per100}
                accessible
                accessibilityLabel={`Ogni 100 grammi: ${Math.round(selected.kcal100)} kcal, proteine ${fmt(selected.protein100)} g, carboidrati ${fmt(selected.carbs100)} g, grassi ${fmt(selected.fats100)} g`}>
                <MonoLabel>Per 100 g</MonoLabel>
                <View style={styles.per100Row}>
                  <ThemedText style={styles.per100Kcal}>{Math.round(selected.kcal100)} kcal</ThemedText>
                  {per100.map((m) => (
                    <View key={m.key} style={styles.per100Macro}>
                      <View style={[styles.summaryDot, { backgroundColor: m.color }]} />
                      <ThemedText style={styles.per100Value} themeColor="textSecondary">
                        {m.key} {fmt(m.value)} g
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
              {compact ? <ScoreLine food={selected} /> : null}
            </View>
          </View>

          {compact ? null : <FoodScoreCard food={selected} />}

          <FlatCard radius={20} style={[styles.quantityCard, compact && styles.quantityCardCompact]}>
            <ThemedText style={styles.cardTitle}>Quantità</ThemedText>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => bump(-GRAMS_STEP)}
                disabled={!validGrams}
                accessibilityRole="button"
                accessibilityLabel={`Meno ${GRAMS_STEP} grammi`}
                style={[styles.stepButton, compact && styles.stepButtonCompact, { backgroundColor: theme.text }, !validGrams && styles.disabled]}>
                <Icon name="minusSign" size={20} color={theme.background} />
              </Pressable>
              <View style={styles.gramsWrap}>
                <AppTextInput
                  value={grams}
                  onChangeText={setGrams}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Quantità in grammi"
                  selectTextOnFocus
                  style={[styles.gramsInput, { color: theme.text }]}
                />
                <ThemedText style={styles.gramsUnit}>g</ThemedText>
              </View>
              <Pressable
                onPress={() => bump(GRAMS_STEP)}
                accessibilityRole="button"
                accessibilityLabel={`Più ${GRAMS_STEP} grammi`}
                style={[styles.stepButton, compact && styles.stepButtonCompact, { backgroundColor: theme.text }]}>
                <Icon name="plus" size={20} color={theme.background} />
              </Pressable>
            </View>
          </FlatCard>

          {/* orra: the calories big in ink, the macros as one bar split by colour with name and grams under it. */}
          <FlatCard radius={20} style={[styles.summary, compact && styles.summaryCompact]}>
            <View style={styles.summaryTop}>
              <View>
                <MonoLabel>Calorie</MonoLabel>
                <View style={styles.summaryKcalRow}>
                  <ThemedText style={[styles.summaryKcalValue, compact && styles.summaryKcalValueCompact]}>{Math.round(selected.kcal100 * ratio)}</ThemedText>
                  <ThemedText style={styles.summaryKcalUnit} themeColor="textSecondary">kcal</ThemedText>
                </View>
              </View>
              <MonoLabel style={styles.summaryGrams}>{`${validGrams ? fmt(gramsNum) : 0} g`}</MonoLabel>
            </View>
            <View style={[styles.summaryBar, { backgroundColor: theme.backgroundElement }]}>
              {macroKcal > 0
                ? macros.map((m) => (m.kcal > 0 ? <View key={m.label} style={{ flex: m.kcal, backgroundColor: m.color }} /> : null))
                : null}
            </View>
            <View style={styles.summaryMacros}>
              {macros.map((macro) => (
                <View key={macro.label} style={styles.summaryMacro} accessible accessibilityLabel={`${macro.label} ${Math.round(macro.value)} grammi`}>
                  <View style={styles.summaryMacroLabelRow}>
                    <View style={[styles.summaryDot, { backgroundColor: macro.color }]} />
                    <MonoLabel numberOfLines={1}>{macro.label}</MonoLabel>
                  </View>
                  <ThemedText style={styles.summaryMacroValue}>{Math.round(macro.value)} g</ThemedText>
                </View>
              ))}
            </View>
          </FlatCard>

        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={handleSave}
            disabled={!validGrams}
            accessibilityRole="button"
            style={[styles.cta, { backgroundColor: theme.accent }, !validGrams && styles.disabled]}>
            <ThemedText style={[styles.ctaLabel, { color: theme.onAccent }]}>{editEntry ? 'Salva modifiche' : 'Aggiungi al pasto'}</ThemedText>
          </Pressable>
          {editEntry ? (
            <Pressable onPress={handleDelete} hitSlop={8} accessibilityRole="button" style={styles.deleteLink}>
              <ThemedText style={[styles.deleteText, { color: theme.danger }]}>Elimina alimento</ThemedText>
            </Pressable>
          ) : null}
        </View>
      </SheetScreen>
    );
  }

  // ── Photo of the meal ────────────────────────────────────────────────────
  if (photo?.status === 'analyzing') {
    return (
      <SheetScreen title="Foto del pasto" {...sheetProps}>
        <View style={styles.scanWrap}>
          <PhotoScanning uri={photo.uri} />
          <PhotoStatus />
          <Pressable onPress={cancelPhoto} accessibilityRole="button" style={styles.deleteLink}>
            <ThemedText>Annulla</ThemedText>
          </Pressable>
        </View>
      </SheetScreen>
    );
  }

  if (photo?.status === 'review') {
    return (
      <PhotoReview
        uri={photo.uri}
        dish={photo.dish}
        items={photo.items}
        sheetProps={sheetProps}
        onBack={cancelPhoto}
        onRetake={handlePhoto}
        onChangeGrams={(index, grams) => setPhotoItems((items) => items.map((it, i) => (i === index ? { ...it, grams } : it)))}
        onRemove={(index) => setPhotoItems((items) => items.filter((_, i) => i !== index))}
        onSave={savePhotoMeal}
      />
    );
  }

  // ── Barcode scanner ──────────────────────────────────────────────────────
  if (scanning) {
    return (
      <SheetScreen title="Scansiona codice a barre" {...sheetProps}>
        <View style={styles.scanWrap}>
          <BarcodeScanner busy={lookingUp} onScanned={handleScanned} />
          <ThemedText style={styles.hint} themeColor="textTertiary">
            {lookingUp ? 'Cerco il prodotto...' : 'Inquadra il codice a barre sulla confezione.'}
          </ThemedText>
          <Pressable onPress={() => setScanning(false)} accessibilityRole="button" style={styles.deleteLink}>
            <ThemedText>Annulla</ThemedText>
          </Pressable>
        </View>
      </SheetScreen>
    );
  }

  // ── Step 1: the list ─────────────────────────────────────────────────────
  const emptyText = searching
    ? 'Nessun alimento trovato'
    : view.kind === 'tab' && view.id === 'preferiti'
      ? 'Nessun preferito: tocca la stella accanto a un alimento per aggiungerlo qui.'
      : 'Nessun alimento in questa categoria';

  return (
    <SheetScreen title="Aggiungi alimento" {...sheetProps}>
      <View style={styles.searchRow}>
        <View style={[styles.searchField, { backgroundColor: theme.backgroundElement }]}>
          <Icon name="search" size={20} color={theme.textTertiary} />
          <AppTextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setHint(null);
            }}
            placeholder="Cerca un alimento..."
            placeholderTextColor={theme.textTertiary}
            accessibilityLabel="Cerca un alimento"
            returnKeyType="search"
            onSubmitEditing={searchOnline}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {searching ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cancella la ricerca" style={[styles.clearButton, { backgroundColor: theme.textTertiary }]}>
              <Icon name="close" size={13} color={theme.background} />
            </Pressable>
          ) : null}
        </View>
        {searching ? null : (
          <>
            <Pressable
              onPress={() => {
                setHint(null);
                setScanning(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Scansiona il codice a barre"
              style={[styles.barcodeButton, { backgroundColor: theme.backgroundElement }]}>
              <Icon name="barcode" size={26} color={theme.text} />
            </Pressable>
            <Pressable
              onPress={handlePhoto}
              accessibilityRole="button"
              accessibilityLabel="Fotografa il piatto per stimare calorie e macro"
              style={[styles.barcodeButton, { backgroundColor: theme.backgroundElement }]}>
              <Icon name="mealPhoto" size={24} color={theme.text} />
            </Pressable>
          </>
        )}
      </View>
      {hint ? (
        <ThemedText style={styles.hint} themeColor="textTertiary">
          {hint}
        </ThemedText>
      ) : null}

      {searching ? null : (
        <>
          <View style={[styles.tabsTrack, { backgroundColor: theme.backgroundElement }]} accessibilityRole="tablist">
            {LIST_TABS.map((t) => {
              const active = view.kind === 'tab' && view.id === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    hapticSelection();
                    setView({ kind: 'tab', id: t.id });
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[styles.tab, active && { backgroundColor: theme.success }]}>
                  <Icon name={t.icon} size={15} color={active ? theme.onAccent : theme.textSecondary} />
                  <ThemedText style={[styles.tabLabel, { color: active ? theme.onAccent : theme.textSecondary }]}>{t.label}</ThemedText>
                </Pressable>
              );
            })}
          </View>

          <ScrollView {...HorizontalScrollDefaults} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
            {CATEGORY_CHIPS.map((c) => {
              const active = view.kind === 'category' && view.id === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    hapticSelection();
                    setView({ kind: 'category', id: c.id });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.chip, active ? { backgroundColor: theme.successSoft } : { backgroundColor: theme.backgroundElevated, borderColor: theme.boxEdge, borderWidth: StyleSheet.hairlineWidth }]}>
                  <Icon name={c.icon} size={24} color={active ? theme.success : theme.textSecondary} />
                  <ThemedText style={[styles.chipLabel, { color: active ? theme.success : theme.text }, active && styles.chipLabelActive]} numberOfLines={1}>
                    {c.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}

      <View style={styles.listWrap}>
        <FlatList
          {...ListDefaults}
          testID="food-list"
          data={list}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          onScroll={(e) => {
            // eslint-disable-next-line react-hooks/immutability
            scrolled.value = Math.min(1, Math.max(0, e.nativeEvent.contentOffset.y / FADE_HEIGHT));
          }}
          ListHeaderComponent={
            suggesting ? (
              <ThemedText style={styles.sectionTitle} accessibilityRole="header">
                {group ? `Suggeriti ${RECENT_GROUP_LABEL[group]}` : 'Suggeriti'}
              </ThemedText>
            ) : !searching && view.kind === 'tab' && view.id === 'recenti' && group ? (
              <ThemedText style={styles.sectionTitle} accessibilityRole="header">
                {`Mangiati di recente ${RECENT_GROUP_LABEL[group]}`}
              </ThemedText>
            ) : undefined
          }
          renderItem={({ item }) => (
            <FoodRow food={item} favorite={favoriteIds.includes(item.id)} onOpen={() => openDetail(item)} onToggleFavorite={() => toggleFavorite(item.id)} />
          )}
          ListEmptyComponent={
            <ThemedText style={styles.empty} themeColor="textTertiary">
              {emptyText}
            </ThemedText>
          }
          ListFooterComponent={
            !searching ? undefined : onlineLoading === trimmedQuery ? (
              <ThemedText style={styles.onlineNote} themeColor="textTertiary">
                Cerco altri prodotti...
              </ThemedText>
            ) : list.some((f) => f.source === 'openfoodfacts') ? (
              <ThemedText style={styles.onlineNote} themeColor="textTertiary">
                Prodotti confezionati: dati Open Food Facts
              </ThemedText>
            ) : undefined
          }
        />
        {/* Under the search and the chips the foods dissolve instead of being cut by a hard edge. */}
        <Animated.View testID="food-list-fade" pointerEvents="none" style={[styles.listFade, fadeStyle]}>
          <LinearGradient colors={[theme.background, `${theme.background}00`]} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </SheetScreen>
  );
}

function FoodRow({ food, favorite, onOpen, onToggleFavorite }: { food: FoodItem; favorite: boolean; onOpen: () => void; onToggleFavorite: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${food.name}, ${Math.round(food.kcal100)} kcal ogni 100 g`}>
      <FlatCard radius={20} style={styles.row}>
        <FoodThumb foodId={food.id} variant="hero" />
        <View style={styles.rowText}>
          <ThemedText style={styles.rowName} numberOfLines={2}>
            {food.name}
          </ThemedText>
          <View style={styles.rowSubLine}>
            <ScorePill food={food} />
            <ThemedText style={[styles.rowSub, styles.rowSubText]} themeColor="textTertiary" numberOfLines={1}>
              {food.brand ? `${food.brand} · ` : ''}
              {Math.round(food.kcal100)} kcal / 100 g
            </ThemedText>
          </View>
        </View>
        <FavoriteStar active={favorite} name={food.name} onPress={onToggleFavorite} />
        <View style={[styles.plusCircle, { borderColor: theme.success }]}>
          <Icon name="plus" size={20} color={theme.success} />
        </View>
      </FlatCard>
    </Pressable>
  );
}

/** The FitLab score of a food in a list row: a dot and the number, before its calories. */
function ScorePill({ food }: { food: FoodItem }) {
  const score = useMemo(() => foodScore(food), [food]);
  const color = useScoreColor(score.level);
  return (
    <View style={styles.scorePill} accessible accessibilityLabel={`Score FitLab ${score.value} su 100, ${score.label}`}>
      <View style={[styles.scorePillDot, { backgroundColor: color }]} />
      <ThemedText style={styles.scorePillText}>{score.value}</ThemedText>
    </View>
  );
}

/** The score on short screens: a dot, the number and the verdict on one line under the values per 100 g. */
function ScoreLine({ food }: { food: FoodItem }) {
  const theme = useTheme();
  const score = useMemo(() => foodScore(food), [food]);
  const color = useScoreColor(score.level);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={styles.scoreLine}
        accessibilityRole="button"
        accessibilityLabel={`Score FitLab ${score.value} su 100, ${score.label}. Vedi perché`}>
        <View style={[styles.scorePillDot, { backgroundColor: color }]} />
        <ThemedText style={styles.scorePillText}>{score.value}</ThemedText>
        <ThemedText style={styles.scoreLineLabel} themeColor="textSecondary" numberOfLines={1}>
          {score.label}
        </ThemedText>
        <Icon name="chevronRight" size={14} color={theme.textTertiary} />
      </Pressable>
      <FoodScoreSheet score={score} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * The FitLab score on a food's detail: how healthy it is, 0–100, like Yuka (lib/nutrition/food-score.ts),
 * as a ring with the number, the verdict, the Nutri-Score letter and the main reason; tapped, it opens why (FoodScoreSheet).
 */
function FoodScoreCard({ food }: { food: FoodItem }) {
  const theme = useTheme();
  const score = useMemo(() => foodScore(food), [food]);
  const color = useScoreColor(score.level);
  const [open, setOpen] = useState(false);
  const r = (SCORE_RING - SCORE_STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Score FitLab ${score.value} su 100, ${score.label}${score.reasons.length ? `: ${score.reasons.join(', ')}` : ''}. Vedi perché`}>
        <FlatCard radius={20} style={styles.scoreCard}>
          <View style={styles.scoreRing}>
            <Svg width={SCORE_RING} height={SCORE_RING} style={StyleSheet.absoluteFill}>
              <Circle cx={SCORE_RING / 2} cy={SCORE_RING / 2} r={r} stroke={theme.backgroundElement} strokeWidth={SCORE_STROKE} fill="none" />
              <Circle
                cx={SCORE_RING / 2}
                cy={SCORE_RING / 2}
                r={r}
                stroke={color}
                strokeWidth={SCORE_STROKE}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={circumference * (1 - score.value / 100)}
                transform={`rotate(-90 ${SCORE_RING / 2} ${SCORE_RING / 2})`}
              />
            </Svg>
            <ThemedText style={styles.scoreValue}>{score.value}</ThemedText>
          </View>
          <View style={styles.scoreText} importantForAccessibility="no-hide-descendants">
            <MonoLabel>Score FitLab</MonoLabel>
            <ThemedText style={styles.scoreLabel} numberOfLines={1}>
              {score.label}
            </ThemedText>
            {/* The Nutri-Score letter, then the main reason. */}
            <View style={styles.scoreReasonsRow}>
              {[`Nutri-Score ${score.grade.toUpperCase()}`, ...score.reasons.slice(0, 1)].map((reason, i) => (
                <View key={reason} style={styles.scoreReasonsRow}>
                  {i > 0 ? (
                    <ThemedText style={styles.scoreReasons} themeColor="textTertiary">
                      ·
                    </ThemedText>
                  ) : null}
                  <ThemedText style={styles.scoreReasons} themeColor="textSecondary" numberOfLines={1}>
                    {reason}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
          <Icon name="chevronRight" size={18} color={theme.textTertiary} />
        </FlatCard>
      </Pressable>
      <FoodScoreSheet score={score} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The star that puts a food among the Preferiti (and takes it out again). */
function FavoriteStar({ active, name, onPress }: { active: boolean; name: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => {
        hapticToggle(!active);
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={active ? `Togli ${name} dai preferiti` : `Aggiungi ${name} ai preferiti`}
      style={styles.star}>
      <Icon name={active ? 'star' : 'starOutline'} size={22} color={active ? theme.brandYellow : theme.textTertiary} />
    </Pressable>
  );
}

/** The photo while it is read: rounded, with a soft light line that sweeps down over the plate. */
function PhotoScanning({ uri }: { uri: string }) {
  const theme = useTheme();
  const [height, setHeight] = useState(0);
  const sweep = useSharedValue(0);
  useEffect(() => {
    sweep.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [sweep]);
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * Math.max(0, height - 80) }] }));
  return (
    <View style={[styles.photoFrame, { backgroundColor: theme.backgroundElement }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityIgnoresInvertColors />
      <Animated.View pointerEvents="none" style={[styles.photoSweep, lineStyle]}>
        <LinearGradient colors={['#FFFFFF00', '#FFFFFF59', '#FFFFFF00']} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** What is happening while the photo is read, one step after the other, so the wait never looks stuck. */
const PHOTO_STEPS = [
  { title: 'Carico la foto…', after: 0 },
  { title: 'Riconosco gli alimenti…', after: 1200 },
  { title: 'Stimo i grammi…', after: 3500 },
  { title: 'Calcolo calorie e macro…', after: 6000 },
];

function PhotoStatus() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = PHOTO_STEPS.slice(1).map((s, i) => setTimeout(() => setStep(i + 1), s.after));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <>
      <ThemedText style={styles.photoStatus} accessibilityLiveRegion="polite">
        {PHOTO_STEPS[step].title}
      </ThemedText>
      <ThemedText style={styles.photoStatusSub} themeColor="textTertiary">
        Stimo grammi, calorie e macro di ogni alimento nel piatto.
      </ThemedText>
    </>
  );
}

type PhotoReviewProps = {
  uri: string;
  dish: string;
  items: MealPhotoItem[];
  sheetProps: { onClose: () => void; scroll: false; contentContainerStyle: object };
  onBack: () => void;
  onRetake: () => void;
  onChangeGrams: (index: number, grams: number) => void;
  onRemove: (index: number) => void;
  onSave: () => void;
};

/**
 * What the photo found, to check before it is logged: the plate and the dish's name, its calories and macros
 * (as on a food's detail: kcal big, one bar split by colour), then each food with its grams (− / +) and an ×
 * to drop it, and "Aggiungi al pasto". The totals follow every change.
 */
function PhotoReview({ uri, dish, items, sheetProps, onBack, onRetake, onChangeGrams, onRemove, onSave }: PhotoReviewProps) {
  const theme = useTheme();
  const totals = items.reduce(
    (acc, { food, grams }) => {
      const r = grams / 100;
      return { kcal: acc.kcal + food.kcal100 * r, protein: acc.protein + food.protein100 * r, carbs: acc.carbs + food.carbs100 * r, fats: acc.fats + food.fats100 * r };
    },
    { kcal: 0, protein: 0, carbs: 0, fats: 0 }
  );
  const macros = [
    { label: 'Proteine', value: totals.protein, kcal: totals.protein * 4, color: theme.accent },
    { label: 'Carboidrati', value: totals.carbs, kcal: totals.carbs * 4, color: theme.brandGreen },
    { label: 'Grassi', value: totals.fats, kcal: totals.fats * 9, color: theme.brandYellow },
  ];
  const macroKcal = macros.reduce((sum, m) => sum + m.kcal, 0);
  const totalGrams = items.reduce((sum, i) => sum + i.grams, 0);

  return (
    <SheetScreen title="Foto del pasto" {...sheetProps}>
      <View style={styles.detailHeader}>
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Indietro" style={styles.iconButton}>
          <Icon name="arrowBack" size={26} color={theme.text} />
        </Pressable>
        <Pressable onPress={onRetake} hitSlop={8} accessibilityRole="button" accessibilityLabel="Scatta un'altra foto" style={styles.retake}>
          <Icon name="mealPhoto" size={18} color={theme.text} />
          <ThemedText style={styles.retakeLabel}>Rifai</ThemedText>
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.photoContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={{ uri }} style={[styles.photoThumb, { backgroundColor: theme.backgroundElement }]} contentFit="cover" accessibilityIgnoresInvertColors />
          <View style={styles.heroText}>
            <MonoLabel>Stima da foto</MonoLabel>
            <ThemedText style={styles.detailName} numberOfLines={2} accessibilityRole="header">
              {dish || 'Il tuo pasto'}
            </ThemedText>
            <ThemedText style={styles.detailSub} themeColor="textTertiary" numberOfLines={1}>
              {items.length} {items.length === 1 ? 'alimento' : 'alimenti'} · {Math.round(totalGrams)} g
            </ThemedText>
          </View>
        </View>

        <FlatCard radius={20} style={styles.summary}>
          <View style={styles.summaryTop}>
            <View>
              <MonoLabel>Calorie</MonoLabel>
              <View style={styles.summaryKcalRow}>
                <ThemedText style={styles.summaryKcalValue}>{Math.round(totals.kcal)}</ThemedText>
                <ThemedText style={styles.summaryKcalUnit} themeColor="textSecondary">kcal</ThemedText>
              </View>
            </View>
          </View>
          <View style={[styles.summaryBar, { backgroundColor: theme.backgroundElement }]}>
            {macroKcal > 0 ? macros.map((m) => (m.kcal > 0 ? <View key={m.label} style={{ flex: m.kcal, backgroundColor: m.color }} /> : null)) : null}
          </View>
          <View style={styles.summaryMacros}>
            {macros.map((macro) => (
              <View key={macro.label} style={styles.summaryMacro} accessible accessibilityLabel={`${macro.label} ${Math.round(macro.value)} grammi`}>
                <View style={styles.summaryMacroLabelRow}>
                  <View style={[styles.summaryDot, { backgroundColor: macro.color }]} />
                  <MonoLabel numberOfLines={1}>{macro.label}</MonoLabel>
                </View>
                <ThemedText style={styles.summaryMacroValue}>{Math.round(macro.value)} g</ThemedText>
              </View>
            ))}
          </View>
        </FlatCard>

        <MonoLabel style={styles.photoListLabel}>Alimenti nel piatto</MonoLabel>
        {items.map((item, index) => (
          <FlatCard key={`${item.food.id}-${index}`} radius={20} style={styles.photoRow}>
            <FoodThumb foodId={item.food.id} variant="row" />
            <View style={styles.rowText}>
              <ThemedText style={styles.photoRowName} numberOfLines={2}>
                {item.food.name}
              </ThemedText>
              <ThemedText style={styles.rowSub} themeColor="textTertiary" numberOfLines={1}>
                {Math.round((item.food.kcal100 * item.grams) / 100)} kcal{item.confidence === 'bassa' ? ' · da verificare' : ''}
              </ThemedText>
            </View>
            <View style={styles.photoStepper}>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  onChangeGrams(index, Math.max(GRAMS_STEP, item.grams - GRAMS_STEP));
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${item.food.name}: meno ${GRAMS_STEP} grammi`}
                style={[styles.photoStep, { backgroundColor: theme.text }]}>
                <Icon name="minusSign" size={14} color={theme.background} />
              </Pressable>
              <ThemedText style={styles.photoGrams}>{item.grams} g</ThemedText>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  onChangeGrams(index, item.grams + GRAMS_STEP);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${item.food.name}: più ${GRAMS_STEP} grammi`}
                style={[styles.photoStep, { backgroundColor: theme.text }]}>
                <Icon name="plus" size={14} color={theme.background} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                hapticToggle(false);
                onRemove(index);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Togli ${item.food.name}`}
              style={styles.photoRemove}>
              <Icon name="close" size={16} color={theme.textTertiary} />
            </Pressable>
          </FlatCard>
        ))}
        <ThemedText style={styles.photoNote} themeColor="textTertiary">
          Valori stimati dalla foto: controlla le grammature prima di aggiungere.
        </ThemedText>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onSave}
          disabled={items.length === 0}
          accessibilityRole="button"
          style={[styles.cta, { backgroundColor: theme.accent }, items.length === 0 && styles.disabled]}>
          <ThemedText style={[styles.ctaLabel, { color: theme.onAccent }]}>Aggiungi al pasto</ThemedText>
        </Pressable>
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  // The sheet gives its content no side padding and no gap: the list, the chips and the detail lay themselves out.
  sheetContent: {
    paddingHorizontal: 0,
    gap: 0,
  },
  flex: {
    flex: 1,
  },
  disabled: {
    opacity: 0.45,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: PAGE_PADDING,
  },
  searchField: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    padding: 0,
    ...webNoOutline,
  },
  clearButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanWrap: { flex: 1, paddingHorizontal: PAGE_PADDING, paddingBottom: 24, gap: 12 },
  // Photo of the meal
  photoFrame: { width: '100%', aspectRatio: 4 / 5, maxHeight: 440, alignSelf: 'center', borderRadius: 28, overflow: 'hidden' },
  photoSweep: { position: 'absolute', left: 0, right: 0, top: 0, height: 80 },
  photoStatus: { marginTop: 8, textAlign: 'center', fontSize: 17, fontWeight: '600' },
  photoStatusSub: { textAlign: 'center', fontSize: 13, lineHeight: 18, paddingHorizontal: 24 },
  photoContent: { paddingHorizontal: PAGE_PADDING, paddingBottom: 16, gap: 12 },
  photoThumb: { width: 72, height: 72, borderRadius: 18 },
  photoListLabel: { marginTop: 4 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  photoRowName: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  photoStepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoStep: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  photoGrams: { minWidth: 46, textAlign: 'center', fontSize: 14, fontVariant: ['tabular-nums'] },
  photoRemove: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  photoNote: { fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 2 },
  retake: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 8 },
  retakeLabel: { fontSize: 15, fontWeight: '600' },
  barcodeButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    marginTop: 8,
    paddingHorizontal: PAGE_PADDING,
    fontSize: 13,
  },
  tabsTrack: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    marginHorizontal: PAGE_PADDING,
    marginTop: 14,
    padding: 3,
    borderRadius: 14,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 11,
  },
  tabLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  chipsScroll: {
    flexGrow: 0,
    marginTop: 14,
  },
  chips: {
    paddingHorizontal: PAGE_PADDING,
    gap: 10,
  },
  chip: {
    width: 76,
    height: 76,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
  chipLabelActive: {
    fontWeight: '700',
  },
  listWrap: {
    flex: 1,
    marginTop: 12,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 10,
  },
  listFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: FADE_HEIGHT,
  },
  star: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    // HIG list row: 12 pt between the leading image and the text.
    gap: 12,
    padding: 10,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  rowSubLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowSubText: {
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
  },
  plusCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  empty: {
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
  },
  onlineNote: {
    textAlign: 'center',
    marginTop: 16,
    fontSize: 12,
  },

  // Detail
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAGE_PADDING - 10,
    marginBottom: 4,
  },
  detailContent: {
    flex: 1,
    paddingHorizontal: PAGE_PADDING,
    gap: 10,
  },
  // Short screens (SE, mini): the same page, tighter.
  detailContentCompact: {
    gap: 8,
  },
  quantityCardCompact: {
    paddingVertical: 6,
  },
  stepButtonCompact: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  summaryCompact: {
    paddingVertical: 10,
    gap: 8,
  },
  summaryKcalValueCompact: {
    fontSize: 26,
    lineHeight: 31,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  detailName: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  per100: {
    marginTop: 4,
    gap: 2,
  },
  per100Row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 10,
  },
  per100Kcal: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  per100Macro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  per100Value: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
  detailSub: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  scoreRing: {
    width: SCORE_RING,
    height: SCORE_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreValue: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  scoreText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  scoreLabel: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
  },
  scoreReasonsRow: {
    flexDirection: 'row',
    gap: 6,
    overflow: 'hidden',
  },
  scoreReasons: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
  scoreLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  scoreLineLabel: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scorePillDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  scorePillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  cardTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
  },
  quantityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gramsWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    minWidth: 78,
    gap: 3,
  },
  gramsInput: {
    // A fixed width: on the web a bare input is ~265 px wide and pushes the + out of the card.
    width: 52,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
    textAlign: 'right',
    padding: 0,
    ...webNoOutline,
  },
  gramsUnit: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
  },
  summary: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  summaryKcalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 2,
  },
  summaryKcalValue: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '600',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  summaryKcalUnit: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  summaryGrams: {
    marginBottom: 8,
  },
  summaryBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 3,
  },
  summaryMacros: {
    flexDirection: 'row',
  },
  summaryMacro: {
    flex: 1,
    gap: 3,
  },
  summaryMacroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  summaryMacroValue: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 10,
    gap: 4,
  },
  cta: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaLabel: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  },
  deleteLink: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
