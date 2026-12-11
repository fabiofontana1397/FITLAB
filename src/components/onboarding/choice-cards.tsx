import { usePanelColor } from '@/hooks/use-panel-color';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { SpringPressIn, SpringPressOut, TimingQuick } from '@/constants/motion';
import { Orra, Radius, Spacing } from '@/constants/theme';
import { hapticSelection } from '@/lib/haptics';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { optionDescription, optionIcon } from '@/lib/questionnaire/presentation';
import type { QuestionOption } from '@/lib/questionnaire/schema';

export type ChoiceCardsProps = {
  questionId: string;
  options: QuestionOption[];
  multi: boolean;
  value: string | string[] | undefined;
  onChange: (value: string | string[] | undefined) => void;
  /** Options that can't coexist with any other (e.g. equipment's "Nessuna"):
   * picking one clears the rest, picking anything else clears it. */
  exclusiveValues?: string[];
};

/**
 * The questionnaire's single- and multiple-choice questions as full-width
 * cards: icon, label, optional one-liner, and a selection state that is
 * carried by border, fill AND a check mark, never by colour alone.
 */
export function ChoiceCards({ questionId, options, multi, value, onChange, exclusiveValues = [] }: ChoiceCardsProps) {
  const selected = new Set(multi ? ((value as string[] | undefined) ?? []) : value ? [value as string] : []);

  const toggle = (optionValue: string) => {
    hapticSelection();
    if (!multi) {
      onChange(optionValue);
      return;
    }
    const next = new Set(selected);
    if (next.has(optionValue)) next.delete(optionValue);
    else next.add(optionValue);
    if (exclusiveValues.includes(optionValue) && next.has(optionValue)) {
      onChange([optionValue]);
      return;
    }
    for (const exclusive of exclusiveValues) if (next.size > 1) next.delete(exclusive);
    onChange(next.size > 0 ? [...next] : undefined);
  };

  // Long lists are drawn tighter so the question and every option fit on one screen: from 5 options the
  // cards get shorter, and short plain labels ("Manubri", "3x a settimana") go two per row.
  const dense = options.length >= DENSE_FROM;
  const grid =
    options.length >= GRID_FROM &&
    // two columns only for bare labels: with an icon beside it a word gets split
    options.every((o) => o.label.length <= GRID_MAX_LABEL && !optionDescription(questionId, o.value) && !optionIcon(questionId, o.value));

  const card = (option: QuestionOption, index: number) => (
    <ChoiceCard
      key={option.value}
      index={index}
      label={option.label}
      description={optionDescription(questionId, option.value)}
      icon={optionIcon(questionId, option.value)}
      selected={selected.has(option.value)}
      multi={multi}
      dense={dense}
      onPress={() => toggle(option.value)}
    />
  );

  if (grid) {
    const rows: QuestionOption[][] = [];
    for (let i = 0; i < options.length; i += 2) rows.push(options.slice(i, i + 2));
    return (
      <View style={styles.list}>
        {rows.map((row, r) => (
          <View key={row[0].value} style={styles.gridRow}>
            {row.map((option, c) => (
              <View key={option.value} style={styles.gridCell}>
                {card(option, r * 2 + c)}
              </View>
            ))}
            {row.length === 1 ? <View style={styles.gridCell} /> : null}
          </View>
        ))}
      </View>
    );
  }

  return <View style={styles.list}>{options.map(card)}</View>;
}

const DENSE_FROM = 5;
const GRID_FROM = 6;
const GRID_MAX_LABEL = 16;

type ChoiceCardProps = {
  index: number;
  label: string;
  description?: string;
  icon?: IconName;
  selected: boolean;
  multi: boolean;
  /** Shorter card, for long lists. */
  dense?: boolean;
  onPress: () => void;
};

function ChoiceCard({ index, label, description, icon, selected, multi, dense, onPress }: ChoiceCardProps) {
  const panel = usePanelColor();
  const theme = useTheme();
  const scheme = useColorScheme();
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const enter = useSharedValue(reduceMotion ? 1 : 0);

  // Cards drop in one after another: the screen assembles itself rather than
  // appearing all at once, which is what makes a question-per-screen flow
  // feel like a sequence instead of a slideshow.
  useEffect(() => {
    if (reduceMotion) {
      enter.value = 1;
      return;
    }
    enter.value = withDelay(index * 45, withTiming(1, { ...TimingQuick, duration: 260 }));
  }, [enter, index, reduceMotion]);

  const selectedValue = useDerivedValue(
    () => (reduceMotion ? (selected ? 1 : 0) : withTiming(selected ? 1 : 0, { ...TimingQuick, duration: 180 })),
    [selected, reduceMotion]
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: (1 - enter.value) * 14 },
      { scale: (1 - pressed.value * 0.02) * (0.99 + selectedValue.value * 0.01) },
    ],
  }));

  // No outline and no orange: a card is a plain fill (white on the light page, raised grey on the dark one), and the
  // chosen one turns to ink (black on light, white on dark) with its text reversed.
  // design-new (orra): an unchosen card is a light pill row with its icon in a black circle; the chosen one turns
  // into the dark panel, white text, and a white check.
  const fill = scheme === 'dark' ? theme.backgroundElement : '#F7F7F8';
  const ink = selected ? Orra.textOnDark : theme.text;

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => (pressed.value = withSpring(1, SpringPressIn))}
        onPressOut={() => (pressed.value = withSpring(0, SpringPressOut))}
        accessibilityRole={multi ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: selected }}
        accessibilityLabel={description ? `${label}. ${description}` : label}>
        <Animated.View
          style={[
            styles.card,
            dense && styles.cardDense,
            { backgroundColor: selected ? panel : fill },
          ]}>
          {icon ? (
            <View style={[styles.iconWrap, dense && styles.iconWrapDense, { backgroundColor: selected ? Orra.panelLine : panel }]}>
              <Icon name={icon} size={dense ? 17 : 19} color="#FFFFFF" />
            </View>
          ) : null}
          <View style={styles.body}>
            <ThemedText type={dense ? 'small' : 'subtitle'} style={[dense ? styles.labelDense : undefined, { color: ink }]}>
              {label}
            </ThemedText>
            {description ? (
              <ThemedText type="small" style={{ color: ink, opacity: 0.65 }}>
                {description}
              </ThemedText>
            ) : null}
          </View>
          <View
            style={[
              styles.mark,
              multi && styles.markSquare,
              {
                borderColor: selected ? '#FFFFFF' : theme.textTertiary,
                backgroundColor: selected ? '#FFFFFF' : 'transparent',
              },
            ]}>
            {selected ? <Icon name="check" size={14} color="#111111" /> : null}
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 14,
    paddingHorizontal: Spacing.three,
    borderRadius: 24,
    minHeight: 64,
  },
  cardDense: { minHeight: 48, paddingVertical: 10, gap: Spacing.two + 4 },
  iconWrapDense: { width: 34, height: 34, borderRadius: 17 },
  labelDense: { fontWeight: '600' },
  gridRow: { flexDirection: 'row', gap: Spacing.two },
  gridCell: { flex: 1 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  mark: { width: 28, height: 28, borderRadius: Radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  markSquare: { borderRadius: 8 },
});
