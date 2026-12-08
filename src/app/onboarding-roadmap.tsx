import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playWelcome } from '@/components/motion/welcome-transition';
import { PlanGenerationScreen } from '@/components/onboarding/plan-generation-screen';
import { ONBOARDING_TITLE_TOP } from '@/components/onboarding/onboarding-shell';
import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { FadeInView } from '@/components/ui/fade-in-view';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Spacing } from '@/constants/theme';
import { goalTimeline } from '@/domain/goal-timeline';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import type { OnboardingMode } from '@/lib/questionnaire/schema';
import { parseWeekPlan } from '@/lib/questionnaire/week-plan';
import { appLocale } from '@/lib/i18n/locale';
import { useAppStore } from '@/store/app-store';
import { useOnboardingStore } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { useUserStore } from '@/store/user-store';

const TITLE = 'Il tuo percorso';
const kg = (n: number) => String(n).replace('.', ',');
const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function monthFromNow(months: number): { m: string; y: number } {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return { m: d.toLocaleDateString(appLocale(), { month: 'long' }), y: d.getFullYear() };
}

/** "tra marzo e maggio 2027" (or "tra dicembre 2026 e febbraio 2027" across the year). */
function dateRange(min: number, max: number): string {
  const a = monthFromNow(min);
  const b = monthFromNow(max);
  if (a.y === b.y) return `tra ${a.m} e ${b.m} ${b.y}`;
  return `tra ${a.m} ${a.y} e ${b.m} ${b.y}`;
}

type Step = { when: string; text: string };

/**
 * The path in four lines, every one true to what the app does: the start (today's numbers), every week (weigh-in
 * and/or loads going up), every month (the check-in that recalibrates calories and the programme), the goal with its
 * date range — the same estimate as under the goal-weight ruler (domain/goal-timeline.ts).
 */
function buildSteps(mode: OnboardingMode, answers: Record<string, unknown>, calories: number): Step[] {
  const diet = mode !== 'training';
  const training = mode !== 'diet';
  const week = parseWeekPlan(answers.weekPlan);
  const days = week ? new Set([...week.gym, ...week.running]).size : 0;
  const steps: Step[] = [];
  steps.push({
    when: 'Da oggi',
    text: [diet && calories > 0 ? `${thousands(calories)} kcal al giorno` : null, training && days ? `${days} ${days === 1 ? 'allenamento' : 'allenamenti'} a settimana` : null]
      .filter(Boolean)
      .join(' · ') || 'Il tuo piano parte da qui',
  });
  steps.push({
    when: 'Ogni settimana',
    text: diet && training ? 'Una pesata e carichi che salgono un poco alla volta' : diet ? 'Una pesata: conta la tendenza, non il singolo giorno' : 'Carichi che salgono un poco alla volta',
  });
  steps.push({ when: 'Ogni mese', text: `Un check-in: ${diet && training ? 'calorie e scheda' : diet ? 'calorie e macro' : 'la scheda'} si aggiornano su come stai andando` });
  const t = goalTimeline(answers);
  if (t?.kind === 'reachable') steps.push({ when: 'Obiettivo', text: `${kg(Number(answers.targetWeightKg))} kg, ${dateRange(t.monthsMin, t.monthsMax)}` });
  else if (t?.kind === 'tooFar') steps.push({ when: 'Primo traguardo', text: `${kg(t.intermediateKg)} kg in circa 12 mesi` });
  else steps.push({ when: 'Obiettivo', text: 'Mantenere il peso e migliorare la forma' });
  return steps;
}

export default function OnboardingRoadmapScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [isFinishing, setIsFinishing] = useState(false);
  const answers = useOnboardingStore((s) => s.answers);
  const calories = useUserStore((s) => s.dailyCalorieTarget);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const isGenerating = usePlanStore((s) => s.isGenerating);
  const dietPlan = usePlanStore((s) => s.dietPlan);
  const trainingPlan = usePlanStore((s) => s.trainingPlan);
  const generatePlans = usePlanStore((s) => s.generatePlans);

  const mode = (answers.mode as OnboardingMode) ?? 'both';
  const steps = useMemo(() => buildSteps(mode, answers, calories), [mode, answers, calories]);
  const start = titleRevealMs(TITLE.split(' ').length);

  // The plans may still be generating (fire-and-forget from onboarding.tsx): "Inizia" waits for them, and offers a
  // retry if the plans the mode asks for did not come out — the answers are saved either way.
  const generationFailed =
    !isGenerating && ((mode !== 'training' && dietPlan == null) || (mode !== 'diet' && trainingPlan == null));

  // Into the app with the FitLab transition: the screen is covered by the logo, Home is swapped in underneath, then
  // the logo opens onto it (components/motion/welcome-transition.tsx).
  const entered = useRef(false);
  const enterApp = () => {
    if (entered.current) return;
    entered.current = true;
    playWelcome(() => {
      completeOnboarding();
      router.replace('/');
    });
  };

  useEffect(() => {
    if (isFinishing && !isGenerating && !generationFailed) enterApp();
    // enterApp only reads stable store actions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFinishing, isGenerating, generationFailed]);

  if (isFinishing) {
    return (
      <PlanGenerationScreen
        isGenerating={isGenerating}
        failed={generationFailed}
        onRetry={() => void generatePlans(answers, { trigger: 'onboarding' })}
        onContinueAnyway={enterApp}
      />
    );
  }

  return (
    <ScreenScroll contentContainerStyle={[styles.root, { paddingTop: insets.top + ONBOARDING_TITLE_TOP, paddingBottom: insets.bottom + Spacing.three }]}>
      <RevealTitle text={TITLE} style={styles.title} />
      <View style={styles.center}>
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          return (
            <FadeInView key={step.when} delay={start + i * 260} style={styles.row}>
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: last ? theme.text : theme.background, borderColor: theme.text }]} />
                {!last ? <View style={[styles.line, { backgroundColor: theme.border }]} /> : null}
              </View>
              <View style={styles.text}>
                <ThemedText type="caption" themeColor="textSecondary">
                  {step.when}
                </ThemedText>
                <ThemedText type={last ? 'subtitle' : 'default'} style={last ? { fontWeight: '700' } : undefined}>
                  {step.text}
                </ThemedText>
              </View>
            </FadeInView>
          );
        })}
      </View>
      <FadeInView delay={start + steps.length * 260 + 200}>
        <PrimaryButton
          label="Inizia"
          onPress={() => {
            hapticSuccess();
            // plans ready: straight into the transition; otherwise wait for them first
            if (!isGenerating && !generationFailed) enterApp();
            else setIsFinishing(true);
          }}
        />
      </FadeInView>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: Spacing.three },
  title: { textAlign: 'center', fontSize: 28, lineHeight: 34, letterSpacing: 0 },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.three, minHeight: 76 },
  rail: { width: 14, alignItems: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, marginTop: 3 },
  line: { width: 2, flex: 1, marginVertical: 4 },
  text: { flex: 1, gap: 2, paddingBottom: Spacing.three },
});
