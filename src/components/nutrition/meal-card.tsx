import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { FoodThumb } from '@/components/nutrition/food-thumb';
import { ThemedText } from '@/components/themed-text';
import { FlatCard } from '@/components/ui/flat-card';
import { IconCircle } from '@/components/orra/orra';
import { Icon, type IconName } from '@/components/ui/icon';
import { SwipeToDelete } from '@/components/ui/swipe-to-delete';
import { useTheme } from '@/hooks/use-theme';
import { hapticTap } from '@/lib/haptics';
import { findFood } from '@/lib/mock/food-database';
import { macrosForEntry, type MealFoodEntry } from '@/store/nutrition-store';

export type AddFoodMode = 'search' | 'scan' | 'photo';

/** The three ways to add a food, side by side and the same size, under the meal's foods. */
const ADD_OPTIONS: { mode: AddFoodMode; icon: IconName; label: string; a11y: string }[] = [
  { mode: 'search', icon: 'search', label: 'Cerca', a11y: 'Cerca un alimento' },
  { mode: 'scan', icon: 'barcode', label: 'Codice', a11y: 'Scansiona il codice a barre' },
  { mode: 'photo', icon: 'mealPhoto', label: 'Foto', a11y: 'Fotografa il piatto per stimare calorie e macro' },
];

type Totals = { kcal: number; protein: number; carbs: number; fats: number };

export type MealCardProps = {
  label: string;
  icon: IconName;
  entries: MealFoodEntry[];
  totals: Totals;
  expanded: boolean;
  onToggle: () => void;
  onEditEntry: (entry: MealFoodEntry) => void;
  /** A food swiped to the left and deleted. */
  onDeleteEntry: (entry: MealFoodEntry) => void;
  /** How to add a food: search the database, scan a barcode or take a photo of the plate. */
  onAddFood: (mode: AddFoodMode) => void;
};

// Opening eases out (quick start, soft landing); closing is shorter and eases in-out so it never feels sluggish.
const OPEN_TIMING = { duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const CLOSE_TIMING = { duration: 240, easing: Easing.bezier(0.4, 0, 0.2, 1) };

/** The meal's macros, each as a thin line glyph and its initial (P · C · G), the same glyphs as everywhere else. */
const MACROS = [
  { key: 'protein', letter: 'P', icon: 'protein', name: 'Proteine' },
  { key: 'carbs', letter: 'C', icon: 'carbs', name: 'Carboidrati' },
  { key: 'fats', letter: 'G', icon: 'fats', name: 'Grassi' },
] as const;

/**
 * One meal of the day on Nutrizione, laid out as in the reference:
 * - a plain icon and the meal's name on the left; its kcal in green on the right;
 * - P / C / G of the meal on one line, each with its line glyph;
 * - the foods, each with its picture, grams, kcal and P · C · G, separated by
 *   hairlines, then three equal buttons to add a food: Cerca, Codice (barcode), Foto (photo of the plate).
 * Tapping the header folds the foods away.
 */
export function MealCard({ label, icon, entries, totals, expanded, onToggle, onEditEntry, onDeleteEntry, onAddFood }: MealCardProps) {
  const theme = useTheme();
  // 0 = folded, 1 = open. The foods stay mounted and the frame's height follows
  // `progress`, so the cards below slide in the same frame instead of jumping.
  const progress = useSharedValue(expanded ? 1 : 0);
  const contentHeight = useSharedValue(-1); // -1 until measured: the frame is auto-sized

  useEffect(() => {
    progress.value = withTiming(expanded ? 1 : 0, expanded ? OPEN_TIMING : CLOSE_TIMING);
  }, [expanded, progress]);

  const frameStyle = useAnimatedStyle(() => {
    if (contentHeight.value < 0) return progress.value === 0 ? { height: 0, opacity: 0 } : {};
    return {
      height: progress.value * contentHeight.value,
      // Fades in over the second part of the opening, out over the first part of the closing.
      opacity: interpolate(progress.value, [0, 0.55, 1], [0, 0, 1]),
    };
  });

  return (
    <FlatCard radius={24} style={styles.card}>
      {/* design-new (orra): the meal as a pill row — black icon circle, name, the macros on one grey line, kcal in green. */}
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${label}, ${Math.round(totals.kcal)} kcal`} style={[styles.header, { backgroundColor: theme.backgroundElement }]}>
        <IconCircle icon={icon} />
        <View style={styles.titleCol}>
          <ThemedText style={styles.name} numberOfLines={1}>
            {label}
          </ThemedText>
          <ThemedText style={styles.macroLine} themeColor="textSecondary" numberOfLines={1}>
            {entries.length === 0 ? 'Da tracciare' : MACROS.map((m) => `${m.letter} ${Math.round(totals[m.key])}`).join(' · ')}
          </ThemedText>
        </View>
        <ThemedText style={[styles.kcal, { color: theme.success }]}>{Math.round(totals.kcal)}</ThemedText>
        <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={14} color={theme.textSecondary} />
      </Pressable>

      <Animated.View style={[styles.frame, frameStyle]} pointerEvents={expanded ? 'auto' : 'none'} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}>
        <View
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0 && h !== contentHeight.value) contentHeight.value = h;
          }}>
          <View style={{ height: 6 }} />
          {entries.map((entry, i) => {
            const food = findFood(entry.foodId);
            const m = macrosForEntry(entry);
            return (
              <View key={entry.id} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.borderStrong }}>
                <SwipeToDelete
                  onPress={() => onEditEntry(entry)}
                  onDelete={() => onDeleteEntry(entry)}
                  accessibilityLabel={`${food?.name ?? entry.foodId}, ${entry.grams} g`}>
                  <View style={styles.foodRow}>
                    <FoodThumb foodId={entry.foodId} variant="row" />
                    <View style={styles.foodText}>
                      <ThemedText style={styles.foodName} numberOfLines={2}>
                        {food?.name ?? entry.foodId}
                      </ThemedText>
                      <ThemedText style={styles.foodGrams} themeColor="textTertiary">
                        {entry.grams} g
                      </ThemedText>
                    </View>
                    <View style={styles.foodRight}>
                      <ThemedText style={styles.foodKcal}>{Math.round(m.kcal)} kcal</ThemedText>
                      <ThemedText style={styles.foodMacros} themeColor="textTertiary">
                        P {Math.round(m.protein)} · C {Math.round(m.carbs)} · G {Math.round(m.fats)}
                      </ThemedText>
                    </View>
                  </View>
                </SwipeToDelete>
              </View>
            );
          })}
          <View style={[styles.addRow, entries.length > 0 && styles.addButtonAfterRows]}>
            {ADD_OPTIONS.map((option) => (
              <Pressable
                key={option.mode}
                onPress={() => {
                  hapticTap();
                  onAddFood(option.mode);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${option.a11y}`}
                style={({ pressed }) => [styles.addButton, { backgroundColor: theme.backgroundSelected }, pressed && styles.addPressed]}>
                <Icon name={option.icon} size={19} color={theme.text} />
                <ThemedText style={styles.addLabel} themeColor="textSecondary" numberOfLines={1}>
                  {option.label}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </View>
      </Animated.View>
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  macroLine: { fontSize: 12, lineHeight: 16 },
  // As tall as the two text lines beside it, so the icon sits centred on them.
  icon: {
    width: 24,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '600',
  },
  kcalCol: {
    alignItems: 'flex-end',
    flexShrink: 1,
  },
  kcal: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '600',
  },
  // Three equal columns, so P, C and G line up from one meal to the next.
  macroRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  macroItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  macro: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
  },
  macroValue: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  frame: {
    overflow: 'hidden',
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginTop: 14,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  foodText: {
    flex: 1,
    minWidth: 0,
  },
  foodName: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '500',
  },
  foodGrams: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
  },
  foodRight: {
    alignItems: 'flex-end',
  },
  foodKcal: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  foodMacros: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    letterSpacing: 0.4,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  addButton: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addPressed: { opacity: 0.6 },
  addButtonAfterRows: {
    marginTop: 6,
  },
  addLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
});
