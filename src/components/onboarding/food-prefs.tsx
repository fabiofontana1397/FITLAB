import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';

import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { PhotoTile } from '@/components/ui/photo-tile';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { foodIcon } from '@/lib/nutrition/food-icons';
import { foodPhoto } from '@/lib/nutrition/food-photos';
import { normalizePreferred } from '@/lib/questionnaire/food-preferences';
import type { Question } from '@/lib/questionnaire/schema';
import type { AnswerValue } from '@/store/onboarding-store';

const TAB: Record<string, string> = { protein: 'Proteine', carb: 'Carboidrati', fat: 'Grassi', fruit: 'Frutta', veg: 'Verdura' };
const TILE = 104;
const PHOTO = TILE - Spacing.two * 2;
/** The rows run to the screen's edges: the shell's side padding, given back to the scroll. */
const BLEED = Spacing.four;

/**
 * The five favourite-food pickers on one screen: one row per group (Proteine, Carboidrati, Grassi, Frutta, Verdura),
 * one under the other, each scrolling sideways through its foods. A tap selects a food, a second tap deselects it;
 * each row says how many are ticked. All optional — the plan starts from these foods when it can.
 */
export function FoodPrefs({ questions, answers, onChange }: { questions: Question[]; answers: Record<string, unknown>; onChange: (id: string, value: AnswerValue) => void }) {
  return (
    <View style={styles.root}>
      {questions.map((q) => (
        <FoodRow key={q.id} question={q} value={answers[q.id] as AnswerValue} onChange={(v) => onChange(q.id, v)} />
      ))}
    </View>
  );
}

function FoodRow({ question, value, onChange }: { question: Question; value: AnswerValue; onChange: (value: AnswerValue) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const component = question.component!;
  // Grouped as in the catalogue (e.g. meat, fish, eggs…), in one line.
  const options = useMemo(() => {
    const list = question.options ?? [];
    const order: string[] = [];
    for (const o of list) if (!order.includes(o.group ?? '')) order.push(o.group ?? '');
    return order.flatMap((g) => list.filter((o) => (o.group ?? '') === g));
  }, [question.options]);
  const selected = useMemo(() => new Set(normalizePreferred(component, value)), [component, value]);
  const label = TAB[component] ?? question.label;

  const toggle = (id: string) => {
    hapticSelection();
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next.size > 0 ? [...next] : undefined);
  };

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <ThemedText style={styles.title}>{label}</ThemedText>
        {selected.size > 0 ? (
          <Pressable onPress={() => onChange(undefined)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${label}: deseleziona tutto`}>
            <MonoLabel color={theme.text}>{`${selected.size} ${selected.size === 1 ? 'scelto' : 'scelti'} · azzera`}</MonoLabel>
          </Pressable>
        ) : (
          <MonoLabel>{`${options.length} alimenti`}</MonoLabel>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={TILE + Spacing.two}
        style={styles.bleed}
        contentContainerStyle={styles.row}>
        {options.map((o) => {
          const isSelected = selected.has(o.value);
          return (
            <Pressable
              key={o.value}
              onPress={() => toggle(o.value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${label}: ${o.label}`}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: isSelected ? theme.text : dark ? theme.backgroundElement : '#FFFFFF', transform: [{ scale: pressed ? 0.96 : 1 }] },
              ]}>
              <PhotoTile
                source={foodPhoto(o.value) ?? foodIcon(o.value)}
                width={PHOTO}
                radius={Radius.small}
                background="#FFFFFF"
                recyclingKey={o.value}
                fallback={<Icon name="utensils" size={Math.round(PHOTO * 0.4)} color={theme.textTertiary} />}
              />
              <ThemedText type="caption" numberOfLines={2} style={[styles.tileLabel, isSelected && { color: theme.background, fontWeight: '700' }]}>
                {o.label}
              </ThemedText>
              {isSelected ? (
                <View style={[styles.badge, { backgroundColor: theme.background }]}>
                  <Icon name="check" size={12} color={theme.text} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.four },
  section: { gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.two },
  title: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: -0.4 },
  bleed: { marginHorizontal: -BLEED },
  row: { gap: Spacing.two, paddingHorizontal: BLEED },
  tile: { width: TILE, alignItems: 'center', gap: 6, padding: Spacing.two, borderRadius: Radius.medium },
  // two lines reserved even for short names, so every box has the same height
  tileLabel: { textAlign: 'center', minHeight: 36, fontWeight: '600' },
  badge: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
