import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ONBOARDING_TITLE_TOP } from '@/components/onboarding/onboarding-shell';
import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { FadeInView } from '@/components/ui/fade-in-view';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseWeekPlan } from '@/lib/questionnaire/week-plan';
import type { OnboardingMode } from '@/lib/questionnaire/schema';
import { useOnboardingStore } from '@/store/onboarding-store';
import { useUserStore } from '@/store/user-store';

const TITLE = 'Il tuo piano è pronto';
const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Counts from 0 to `to` (ease-out) after `delay`; the final value straight away with reduce motion. */
function useCountUp(to: number, delay: number, duration = 1100) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (t: number) => {
        if (!start) start = t;
        const k = Math.min(1, (t - start) / duration);
        setValue(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [to, delay, duration, reduce]);
  return reduce ? to : value;
}

/**
 * Right after "Conferma": the numbers the profile was saved with (the same engine the plans use) — daily calories
 * counting up, the three macros under them. A training-only profile sees its week instead. Then the path.
 */
export default function OnboardingCreatedScreen() {
  const theme = useTheme();
  // Reached from Piani to add one plan: "Vedi il tuo piano" goes back there, past the first-run roadmap.
  const { add: addParam } = useLocalSearchParams<{ add?: string }>();
  const add = addParam === 'diet' || addParam === 'training' ? addParam : null;
  const dark = useColorScheme() === 'dark';
  const answers = useOnboardingStore((s) => s.answers);
  const mode = (answers.mode as OnboardingMode | undefined) ?? 'both';
  const calories = useUserStore((s) => s.dailyCalorieTarget);
  const macros = useUserStore((s) => s.macroTargetsG);
  const showDiet = (mode === 'diet' || mode === 'both') && calories > 0;
  const start = titleRevealMs(TITLE.split(' ').length);
  const kcal = useCountUp(showDiet ? calories : 0, start);
  const week = parseWeekPlan(answers.weekPlan);
  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  const insets = useSafeAreaInsets();

  return (
    <ScreenScroll contentContainerStyle={[styles.root, { paddingTop: insets.top + ONBOARDING_TITLE_TOP, paddingBottom: insets.bottom + Spacing.three }]}>
      <RevealTitle text={TITLE} style={styles.title} />
      <View style={styles.center}>
        {showDiet ? (
          <>
            <View style={styles.hero} accessible accessibilityLabel={`${calories} chilocalorie al giorno`}>
              <ThemedText style={styles.number}>{thousands(kcal)}</ThemedText>
              <ThemedText type="default" themeColor="textSecondary">
                kcal al giorno, in media
              </ThemedText>
            </View>
            <FadeInView delay={start + 700} style={[styles.macros, { backgroundColor: fill }]}>
              <Macro label="Proteine" grams={macros.protein} />
              <View style={[styles.split, { backgroundColor: theme.border }]} />
              <Macro label="Carboidrati" grams={macros.carbs} />
              <View style={[styles.split, { backgroundColor: theme.border }]} />
              <Macro label="Grassi" grams={macros.fats} />
            </FadeInView>
          </>
        ) : week ? (
          <View style={styles.hero}>
            <ThemedText style={styles.number}>{week.gym.length + week.running.filter((d) => !week.gym.includes(d)).length}</ThemedText>
            <ThemedText type="default" themeColor="textSecondary">
              giorni di allenamento a settimana
            </ThemedText>
          </View>
        ) : null}
      </View>
      <FadeInView delay={start + 900}>
        <PrimaryButton
          label={add ? 'Vedi il tuo piano' : 'Continua'}
          onPress={() => (add ? router.replace({ pathname: '/plans', params: { kind: add } }) : router.push('/onboarding-roadmap'))}
        />
      </FadeInView>
    </ScreenScroll>
  );
}

function Macro({ label, grams }: { label: string; grams: number }) {
  return (
    <View style={styles.macro}>
      <ThemedText style={styles.macroValue}>{Math.round(grams)} g</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: Spacing.three },
  title: { textAlign: 'center', fontSize: 28, lineHeight: 34, letterSpacing: 0 },
  center: { flex: 1, justifyContent: 'center', gap: Spacing.five },
  hero: { alignItems: 'center' },
  number: { fontSize: 64, lineHeight: 72, fontWeight: '700', fontVariant: ['tabular-nums'] },
  macros: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.large, paddingVertical: Spacing.three },
  macro: { flex: 1, alignItems: 'center', gap: 2 },
  macroValue: { fontSize: 20, lineHeight: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  split: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
});
