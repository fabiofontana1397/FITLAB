import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';

import { FoodPicker } from '@/components/onboarding/food-picker';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import type { Question } from '@/lib/questionnaire/schema';
import type { AnswerValue } from '@/store/onboarding-store';

const TAB: Record<string, string> = { protein: 'Proteine', carb: 'Carboidrati', fat: 'Grassi', fruit: 'Frutta', veg: 'Verdura' };

/**
 * The five favourite-food pickers on one screen: a tab per group (with how many are ticked), the photo grid under
 * it. All optional — the plan starts from these foods when it can.
 */
export function FoodPrefs({ questions, answers, onChange }: { questions: Question[]; answers: Record<string, unknown>; onChange: (id: string, value: AnswerValue) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [active, setActive] = useState(0);
  const q = questions[active];
  const count = (id: string) => (Array.isArray(answers[id]) ? (answers[id] as unknown[]).length : 0);

  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {questions.map((question, i) => {
          const on = i === active;
          const n = count(question.id);
          const label = TAB[question.component ?? ''] ?? question.label;
          return (
            <Pressable
              key={question.id}
              onPress={() => {
                hapticSelection();
                setActive(i);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={n ? `${label}, ${n} selezionati` : label}
              style={[styles.tab, { backgroundColor: on ? theme.text : dark ? theme.backgroundElement : '#FFFFFF' }]}>
              <ThemedText type="smallBold" style={{ color: on ? theme.background : theme.text }}>
                {label}
                {n ? ` · ${n}` : ''}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>
      {q ? <FoodPicker key={q.id} question={q} value={answers[q.id] as AnswerValue} onChange={(v) => onChange(q.id, v)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.three },
  tabs: { gap: Spacing.two },
  tab: { height: 36, paddingHorizontal: 14, borderRadius: Radius.pill, justifyContent: 'center' },
});
