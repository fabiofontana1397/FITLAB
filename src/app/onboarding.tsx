import { router, useLocalSearchParams } from 'expo-router';
import { parseWeekPlan } from '@/lib/questionnaire/week-plan';
import { baselineKcal } from '@/domain/energy';
import { ProfilePreparing } from '@/components/onboarding/profile-preparing';
import { EquipmentPicker } from '@/components/onboarding/equipment-picker';
import { WeekPlanner, weekPlanComplete } from '@/components/onboarding/week-planner';
import { YesNoText } from '@/components/onboarding/yes-no-text';
import { SummaryEditPopup, type SummaryEditTarget } from '@/components/onboarding/summary-edit-popup';
import { FoodPrefs } from '@/components/onboarding/food-prefs';
import { UsualMeals } from '@/components/onboarding/usual-meals';
import { MealTimes } from '@/components/onboarding/meal-times';
import { EnergyReveal } from '@/components/onboarding/energy-reveal';
import { HealthConnectScreen } from '@/components/onboarding/health-connect-screen';
import { healthProvider } from '@/lib/health/health-provider';
import { useHealthStore } from '@/store/health-store';
import { HealthSteps } from '@/components/onboarding/health-steps';
import { GoalTimelineBox } from '@/components/onboarding/goal-timeline-box';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';

import { GlassSurface } from '@/components/glass/glass-surface';
import { ChoiceCards } from '@/components/onboarding/choice-cards';
import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { OnboardingShell } from '@/components/onboarding/onboarding-shell';
import { QuestionMedia } from '@/components/onboarding/question-media';
import { QuestionRenderer } from '@/components/onboarding/question-renderer';
import { RevealTitle, titleRevealMs } from '@/components/onboarding/reveal-title';
import { ThemedText } from '@/components/themed-text';
import { FadeInView } from '@/components/ui/fade-in-view';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { initialTargets } from '@/domain/plan-engine';
import { profileFromContext } from '@/domain/profile';
import { buildUserContext, cleanAnswersForMode } from '@/domain/user-context';
import { daysAgoISO } from '@/lib/mock/dates';
import { buildFlow, flowProgress, phaseSegments, resumeIndex } from '@/lib/questionnaire/flow';
import { mediaIcon, screenSubtitle, screenTitle } from '@/lib/questionnaire/presentation';
import {
  practicedActivities,
  findQuestion,
  labelFor,
  type OnboardingMode,
} from '@/lib/questionnaire/schema';
import { isAnswered } from '@/lib/questionnaire/step-questions';
import { useBodyStore } from '@/store/body-store';
import { useOnboardingStore, type AnswerValue } from '@/store/onboarding-store';
import { useAppStore } from '@/store/app-store';
import { playWelcome } from '@/components/motion/welcome-transition';
import { usePlanStore } from '@/store/plan-store';
import { useUserStore } from '@/store/user-store';
import { appLocale, weekdayLetters } from '@/lib/i18n/locale';
import { useTr } from '@/lib/i18n';

// "Entrambi" first and preselected: FitLab's own plan for both is the path it recommends.
const MODE_OPTIONS = [
  { value: 'both', label: 'Dieta e allenamento' },
  { value: 'diet', label: 'Solo dieta' },
  { value: 'training', label: 'Solo allenamento' },
  { value: 'none', label: 'Nessun piano' },
];

/**
 * The questionnaire, one question per screen.
 *
 * Every question, option, dependency and validation rule still comes from
 * `lib/questionnaire/schema.ts` — this screen only walks the flat flow that
 * `lib/questionnaire/flow.ts` builds from it, so a conditional question
 * appears exactly where it always did and the summary still re-validates
 * the whole questionnaire before the profile is submitted.
 */
export default function OnboardingScreen() {
  const answers = useOnboardingStore((s) => s.answers);
  const setAnswer = useOnboardingStore((s) => s.setAnswer);
  const replaceAnswers = useOnboardingStore((s) => s.replaceAnswers);
  const finalizeOnboarding = useUserStore((s) => s.finalizeOnboarding);
  const resetStartingWeight = useBodyStore((s) => s.resetStartingWeight);
  const generatePlans = usePlanStore((s) => s.generatePlans);

  // From Piani ("Genera il tuo piano"): a plan is added to the ones the person has. The mode grows to include it and
  // the questionnaire opens at its first unanswered question; the answers already given stay.
  const { add: addParam } = useLocalSearchParams<{ add?: string }>();
  const add = addParam === 'diet' || addParam === 'training' ? addParam : null;
  const [mode, setMode] = useState<OnboardingMode | null>(() => {
    const saved = (answers.mode as OnboardingMode) ?? null;
    if (!add) return saved;
    return saved == null || saved === 'none' || saved === add ? add : 'both';
  });
  // Adding the diet: the sports and the week already answered are not asked again (fixed when the questionnaire opens,
  // so the screens don't shift while answering).
  const [skip] = useState<ReadonlySet<string>>(
    () => new Set(['activitiesPracticed', 'weekPlan'].filter((id) => answers[id] != null && !(Array.isArray(answers[id]) && (answers[id] as unknown[]).length === 0)))
  );
  useEffect(() => {
    if (add && mode && answers.mode !== mode) setAnswer('mode', mode);
    // Once, when the questionnaire opens to add a plan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apple sign-in already gave us the name: count it as answered so the name screen is skipped.
  useEffect(() => {
    const known = useUserStore.getState().name.trim();
    if (known && !answers.firstName) setAnswer('firstName', known);
    // Only on opening the questionnaire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The three main meals come already ticked (snacks are the person's to add): Continua is on, and a day is never
  // reduced to a lone snack by mistake.
  useEffect(() => {
    if (answers.mode && answers.mealsSelected == null) setAnswer('mealsSelected', ['colazione', 'pranzo', 'cena']);
  }, [answers.mode, answers.mealsSelected, setAnswer]);
  // Answers are saved question by question, so the flow opens where it was
  // left off rather than at the top — see resumeIndex.
  const [cursor, setCursor] = useState(() => {
    const saved = add ? mode : ((answers.mode as OnboardingMode) ?? null);
    const savedFlow = buildFlow(saved, add && saved ? { ...answers, mode: saved } : answers, { health: useHealthStore.getState().provider == null, only: add ?? undefined, skip });
    const start = saved ? resumeIndex(savedFlow, answers) : 0;
    return { id: savedFlow[start].id, index: start };
  });
  const [direction, setDirection] = useState<1 | -1>(1);
  const [submitting, setSubmitting] = useState(false);

  // The health-store screen only where there is one to link (iPhone / Android app) and it isn't linked yet.
  const connectHealth = useHealthStore((s) => s.connect);
  const [healthAvailable, setHealthAvailable] = useState(false);
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthShown] = useState(() => useHealthStore.getState().provider == null);
  useEffect(() => {
    healthProvider.availability().then((a) => setHealthAvailable(a.available)).catch(() => {});
  }, []);
  const flow = useMemo(
    () => buildFlow(mode, answers, { health: healthAvailable && healthShown, only: add ?? undefined, skip }),
    [mode, answers, healthAvailable, healthShown, add, skip]
  );

  // Position is held as the *id* of the screen being shown, with its last
  // known index only as a fallback: answering a question can insert or remove
  // later screens (a snack time, the home-equipment list, the per-activity
  // questions), and an index alone would quietly slide onto a different
  // question when that happens.
  const index = (() => {
    if (flow[cursor.index]?.id === cursor.id) return cursor.index;
    const found = flow.findIndex((item) => item.id === cursor.id);
    return found === -1 ? Math.min(cursor.index, flow.length - 1) : found;
  })();

  const screen = flow[index];
  const isSummary = screen.kind === 'summary';

  const activitiesPracticed = useMemo(() => practicedActivities(answers.activitiesPracticed), [answers.activitiesPracticed]);

  // The single place the questionnaire becomes numbers: the same context and engine the plans will use.
  const results = useMemo(() => {
    if (!isSummary) return null;
    const ctx = buildUserContext(cleanAnswersForMode(answers));
    return { ctx, targets: initialTargets(ctx), issues: ctx.issues };
  }, [isSummary, answers]);

  const blockingIssues = results?.issues.filter((issue) => issue.severity === 'error') ?? [];

  // The summary's "Conferma" doesn't just trust that every earlier "Continua"
  // press already validated its own question — it re-checks every mandatory
  // question across the whole questionnaire, so there's a single real gate on
  // the action that submits the profile and starts generating plans.
  const summaryComplete = useMemo(() => {
    if (!isSummary || !mode) return false;
    return flow.every((item) => item.kind !== 'question' || item.question.optional || isAnswered(item.question, answers[item.question.id]));
  }, [isSummary, mode, flow, answers]);

  const canContinue = (() => {
    if (screen.kind === 'intro') return mode != null;
    if (screen.kind === 'health') return !healthBusy;
    if (screen.kind === 'energy') return true;
    if (screen.kind === 'usualMeals' || screen.kind === 'foodPrefs') return true;
    if (screen.kind === 'yesNoText')
      return answers[screen.question.id] === 'no' || (answers[screen.question.id] === 'yes' && String(answers[screen.textId] ?? '').trim().length > 0);
    if (screen.kind === 'mealTimes') return screen.questions.every((q) => isAnswered(q, answers[q.id]));
    if (screen.kind === 'summary') return summaryComplete && blockingIssues.length === 0 && !submitting;
    if (screen.kind === 'preparing') return true;
    if (screen.question.type === 'weekPlan') return weekPlanComplete(answers.weekPlan, answers.activitiesPracticed);
    return screen.question.optional || isAnswered(screen.question, answers[screen.question.id]);
  })();

  const goNext = () => {
    if (index >= flow.length - 1) return;
    if (backToSummary) {
      const missing = firstNewlyOpen(flow, answers, openBefore, index + 1);
      const to = missing >= 0 ? missing : flow.findIndex((x) => x.kind === 'summary');
      if (missing < 0) setBackToSummary(false);
      if (to >= 0) {
        setDirection(1);
        setCursor({ id: flow[to].id, index: to });
        return;
      }
    }
    setDirection(1);
    setCursor({ id: flow[index + 1].id, index: index + 1 });
  };

  // From the summary an answer is changed in place, in a popup: the person stays on the summary.
  const [editing, setEditing] = useState<SummaryEditTarget | null>(null);
  // Set when a change from the summary opened new questions (a new sport, a day of the week to plan…): only those
  // are asked, one after the other, and then the questionnaire goes straight back to the summary.
  const [backToSummary, setBackToSummary] = useState(false);

  const editQuestion = (questionId: string) => {
    const item = flow.find((x) => (x.kind === 'question' || x.kind === 'yesNoText') && x.question.id === questionId);
    if (!item || (item.kind !== 'question' && item.kind !== 'yesNoText')) return;
    setEditing({ question: item.question, textId: item.kind === 'yesNoText' ? item.textId : undefined });
  };

  // The screens that were already open before the change: never a reason to leave the summary.
  const [openBefore, setOpenBefore] = useState<Set<string>>(new Set());

  /** Whether a mandatory screen still has no answer. */
  const isOpen = (item: (typeof flow)[number], a: Record<string, AnswerValue>) => {
    if (item.kind === 'yesNoText') {
      const has = a[item.question.id];
      return has !== 'no' && !(has === 'yes' && String(a[item.textId] ?? '').trim());
    }
    if (item.kind !== 'question' || item.question.optional) return false;
    return item.question.type === 'weekPlan' ? !weekPlanComplete(a.weekPlan, a.activitiesPracticed) : !isAnswered(item.question, a[item.question.id]);
  };

  /** The first mandatory screen from `from` on that a change from the summary has just opened, if any. */
  const firstNewlyOpen = (list: typeof flow, a: Record<string, AnswerValue>, before: Set<string>, from: number) => {
    for (let i = from; i < list.length; i++) {
      const item = list[i];
      if (item.kind === 'summary') return -1;
      if (!before.has(item.id) && isOpen(item, a)) return i;
    }
    return -1;
  };

  // Salva: the change is applied and the person stays on the summary. Only if it opened new questions (a new sport,
  // a day to plan…) are those asked, one after the other, and then straight back to the summary.
  const saveEdit = (changes: Record<string, AnswerValue>) => {
    setEditing(null);
    if (Object.keys(changes).length === 0) return;
    const before = new Set(flow.filter((x) => isOpen(x, answers)).map((x) => x.id));
    for (const [id, value] of Object.entries(changes)) setAnswer(id, value);
    const next = { ...answers, ...changes };
    const nextFlow = buildFlow(mode, next, { health: healthAvailable && healthShown, only: add ?? undefined, skip });
    const to = firstNewlyOpen(nextFlow, next, before, 0);
    if (to < 0) return;
    setOpenBefore(before);
    setBackToSummary(true);
    setDirection(1);
    setCursor({ id: nextFlow[to].id, index: to });
  };

  const goBack = () => {
    if (index === 0) return;
    if (backToSummary) {
      // the change that opened these questions stays: back means back to the summary, which re-checks everything
      const to = flow.findIndex((x) => x.kind === 'summary');
      setBackToSummary(false);
      if (to >= 0) {
        setDirection(1);
        setCursor({ id: flow[to].id, index: to });
        return;
      }
    }
    setDirection(-1);
    // the "preparing" moment plays only going forward
    const to = flow[index - 1].kind === 'preparing' ? index - 2 : index - 1;
    setCursor({ id: flow[to].id, index: to });
  };

  const selectMode = (value: string) => {
    setMode(value as OnboardingMode);
    setAnswer('mode', value);
  };

  const confirmProfile = () => {
    // Defense in depth: the button is already disabled unless canContinue is
    // true, and `submitting` makes a double tap a no-op rather than a second
    // profile submission and a second plan generation.
    if (!results || !canContinue || submitting) return;
    setSubmitting(true);

    // Stale answers from an earlier questionnaire (other mode) are dropped before anything is computed.
    const cleaned = cleanAnswersForMode(answers);
    replaceAnswers(cleaned as Record<string, AnswerValue>);
    // The name from the first screen goes into the profile with everything else (finalizeOnboarding saves it).
    const firstName = typeof answers.firstName === 'string' ? answers.firstName.trim() : '';
    if (firstName) useUserStore.setState({ name: firstName });
    finalizeOnboarding(profileFromContext(results.ctx, results.targets));
    if (mode === 'none') {
      // No plan: the profile (calories, goal) and straight into the app, to track meals and workouts.
      resetStartingWeight(results.ctx.weightKg, daysAgoISO(0));
      // Into the app with the FitLab transition, as at the end of the roadmap.
      playWelcome(() => {
        useAppStore.getState().completeOnboarding();
        router.replace('/');
      });
      return;
    }
    if (add) {
      // Adding one plan to an app already in use: the starting weight and the other plan stay as they are.
      void generatePlans(cleaned, { only: add });
      router.replace({ pathname: '/onboarding-created', params: { add } });
      return;
    }
    resetStartingWeight(results.ctx.weightKg, daysAgoISO(0));
    // Fire-and-forget: the congratulations/roadmap screens don't need the plan
    // immediately, and the AI strategy call can take a few seconds — onboarding
    // never blocks on it (generatePlans handles every failure itself).
    void generatePlans(cleaned, { trigger: 'onboarding' });
    router.push('/onboarding-created');
  };

  const linkHealth = async () => {
    if (healthBusy) return;
    setHealthBusy(true);
    // whatever the answer (granted, denied, an error), the questionnaire goes on: the steps question is right after
    await connectHealth().catch(() => null);
    setHealthBusy(false);
    goNext();
  };

  const header =
    screen.kind === 'preparing' ? null : index === 0 ? (
      <OnboardingHeader progress={0} />
    ) : (
      <OnboardingHeader
        progress={flowProgress(index, flow.length)}
        // With a plan chosen the bar is in parts: Tu, then Dieta and/or Allenamento.
        segments={mode && mode !== 'none' ? phaseSegments(flow, index) : undefined}
        onBack={goBack}
        onSkip={screen.kind === 'health' ? goNext : undefined}
      />
    );

  const footer = (() => {
    if (screen.kind === 'preparing') return null;
    if (screen.kind === 'intro') return <OnboardingFooter label="Continua" onPress={goNext} disabled={!canContinue} />;
    if (screen.kind === 'energy') return <OnboardingFooter label="Continua" onPress={goNext} />;
    if (screen.kind === 'usualMeals' || screen.kind === 'foodPrefs') return <OnboardingFooter label="Continua" onPress={goNext} />;
    if (screen.kind === 'yesNoText') return <OnboardingFooter label="Continua" onPress={goNext} disabled={!canContinue} />;
    if (screen.kind === 'mealTimes') return <OnboardingFooter label="Continua" onPress={goNext} disabled={!canContinue} />;
    if (screen.kind === 'health') return <OnboardingFooter label={healthBusy ? 'Collego…' : 'Continua'} onPress={linkHealth} disabled={!canContinue} />;
    if (screen.kind === 'summary') {
      return (
        <OnboardingFooter
          label={submitting ? 'Un attimo…' : mode === 'none' ? 'Inizia a usare FitLab' : 'Conferma'}
          onPress={confirmProfile}
          disabled={!canContinue}
          note={blockingIssues.length > 0 ? blockingIssues[0].message : undefined}
        />
      );
    }
    const { question } = screen;
    const answered = isAnswered(question, answers[question.id]);
    return (
      <OnboardingFooter
        label="Continua"
        onPress={goNext}
        disabled={!canContinue}
        secondary={question.optional && !answered ? { label: 'Salta', onPress: goNext } : undefined}
      />
    );
  })();

  return (
    <>
    <OnboardingShell screenKey={screen.id} direction={direction} header={header} footer={footer}>
      {screen.kind === 'preparing' ? (
        <ProfilePreparing
          steps={[
            'Fabbisogno calcolato',
            ...(mode === 'training' || mode === 'both' ? ['Settimana di allenamento'] : []),
            ...(mode === 'diet' || mode === 'both' ? ['Pasti e preferenze'] : []),
            'Profilo pronto',
          ]}
          onDone={goNext}
        />
      ) : screen.kind === 'health' ? (
        <HealthConnectScreen />
      ) : screen.kind === 'energy' ? (
        <EnergyReveal answers={answers} />
      ) : screen.kind === 'yesNoText' ? (
        <View style={styles.questionScreen}>
          <RevealTitle align="left" text={screenTitle(screen.question)} style={styles.questionTitle} />
          <FadeInView delay={titleRevealMs(screenTitle(screen.question).split(/\s+/).length) - 120} style={styles.answers}>
            <YesNoText
              has={answers[screen.question.id]}
              text={answers[screen.textId]}
              onHas={(v) => setAnswer(screen.question.id, v)}
              onText={(v) => setAnswer(screen.textId, v)}
              placeholder={screen.question.id === 'hasPain' ? 'Quali? Es. dolore alla spalla, niente squat' : 'Quali? Es. lattosio, frutta a guscio'}
              textLabel={screen.question.id === 'hasPain' ? 'Quali dolori, infortuni o esercizi' : 'Quali allergie o intolleranze'}
            />
          </FadeInView>
        </View>
      ) : screen.kind === 'foodPrefs' ? (
        <View style={styles.questionScreen}>
          <RevealTitle align="left" text={FOOD_PREFS_TITLE} style={styles.questionTitle} />
          <FadeInView delay={titleRevealMs(FOOD_PREFS_TITLE.split(/\s+/).length) - 120}>
            <FoodPrefs questions={screen.questions} answers={answers} onChange={setAnswer} />
          </FadeInView>
        </View>
      ) : screen.kind === 'usualMeals' ? (
        <View style={styles.questionScreen}>
          <RevealTitle align="left" text={USUAL_MEALS_TITLE} style={styles.questionTitle} />
          <FadeInView delay={titleRevealMs(USUAL_MEALS_TITLE.split(/\s+/).length) - 120} style={styles.answers}>
            <UsualMeals questions={screen.questions} answers={answers} onChange={setAnswer} />
          </FadeInView>
        </View>
      ) : screen.kind === 'mealTimes' ? (
        <View style={styles.questionScreen}>
          <RevealTitle align="left" text={MEAL_TIMES_TITLE} style={styles.questionTitle} />
          <FadeInView delay={titleRevealMs(MEAL_TIMES_TITLE.split(/\s+/).length) - 120} style={styles.answers}>
            <MealTimes questions={screen.questions} answers={answers} onChange={setAnswer} />
          </FadeInView>
        </View>
      ) : screen.kind === 'intro' ? (
        <IntroScreen mode={mode} onSelect={selectMode} />
      ) : screen.kind === 'summary' ? (
        <SummaryScreen answers={answers} mode={mode} activitiesPracticed={activitiesPracticed} issues={blockingIssues} onEdit={editQuestion} />
      ) : (
        <QuestionScreenBody
          key={screen.question.id}
          screen={screen}
          answers={answers}
          onChange={(value) => {
            setAnswer(screen.question.id, value);
            // The plan's place stands for the old "which sports": the program is the gym's, at the gym or at home.
            if (screen.question.id === 'trainingLocation') setAnswer('activitiesPracticed', ['gym']);
          }}
        />
      )}
    </OnboardingShell>
    <SummaryEditPopup target={editing} answers={answers} onClose={() => setEditing(null)} onSave={saveEdit} />
    </>
  );
}

const INTRO_TITLE = 'Quale piano vuoi?';
const MEAL_TIMES_TITLE = 'A che ora mangi?';
const USUAL_MEALS_TITLE = 'Cosa mangi di solito?';
const FOOD_PREFS_TITLE = 'Quali alimenti preferisci?';

function IntroScreen({ mode, onSelect }: { mode: OnboardingMode | null; onSelect: (value: string) => void }) {
  // preselected: the recommended path is already chosen, Continua is on
  useEffect(() => {
    if (!mode) onSelect('both');
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.questionScreen}>
      <RevealTitle align="left" text={INTRO_TITLE} style={styles.questionTitle} />
      <FadeInView delay={titleRevealMs(INTRO_TITLE.split(/\s+/).length) - 120} style={styles.answers}>
        <ChoiceCards questionId="mode" options={MODE_OPTIONS} multi={false} value={mode ?? undefined} onChange={(value) => onSelect(value as string)} />
      </FadeInView>
    </View>
  );
}

type QuestionScreen = Extract<ReturnType<typeof buildFlow>[number], { kind: 'question' }>;

function QuestionScreenBody({
  screen,
  answers,
  onChange,
}: {
  screen: QuestionScreen;
  answers: Record<string, AnswerValue>;
  onChange: (value: AnswerValue) => void;
}) {
  const theme = useTheme();
  const { question, step, isStepOpener } = screen;
  const subtitle = screenSubtitle(question);
  const media = mediaIcon(question);
  const title = screenTitle(question).trim();

  return (
    <View style={styles.questionScreen}>
      {isStepOpener && step.banner ? (
        <GlassSurface level="subtle" radius={Radius.large} style={styles.banner}>
          <Icon name="alert" size={18} color={theme.warning} />
          <ThemedText type="caption" style={{ flex: 1 }}>
            {step.banner}
          </ThemedText>
        </GlassSurface>
      ) : null}

      {/* First the title, appearing left to right; then, as it lands, everything below it. */}
      <View style={{ gap: Spacing.one }}>
        <RevealTitle align="left" text={title} style={styles.questionTitle} />
        {subtitle ? (
          <ThemedText type="default" themeColor="textSecondary" style={{ textAlign: 'center' }}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      {/* Title at the top, answers centred in the space below it. */}
      <FadeInView delay={titleRevealMs(title.split(/\s+/).length) - 120} style={styles.answers}>
        {media ? <QuestionMedia icon={media} /> : null}
        {question.id === 'dailySteps' ? <HealthSteps value={answers[question.id]} onChange={onChange} /> : null}
        {question.type === 'weekPlan' ? (
          <WeekPlanner value={answers.weekPlan} activities={answers.activitiesPracticed} answers={answers} onChange={onChange} />
        ) : question.id === 'equipment' ? (
          <EquipmentPicker question={question} value={answers.equipment} onChange={onChange} />
        ) : (
          <QuestionRenderer question={question} value={answers[question.id]} onChange={onChange} answers={answers} />
        )}
        {question.id === 'targetWeightKg' ? <GoalTimelineBox answers={answers} /> : null}
      </FadeInView>
    </View>
  );
}


function SummaryScreen({
  answers,
  mode,
  activitiesPracticed,
  issues,
  onEdit,
}: {
  answers: Record<string, AnswerValue>;
  mode: OnboardingMode | null;
  activitiesPracticed: string[];
  issues: { message: string }[];
  /** Changes one answer in place, in a popup. */
  onEdit: (questionId: string) => void;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const fill = dark ? theme.backgroundElement : '#FFFFFF';
  const label = (id: string) => labelFor(findQuestion(id), answers[id]);
  const kg = (v: unknown) => (v == null || v === '' ? '–' : `${String(v).replace('.', ',')} kg`);
  const base = useMemo(() => baselineKcal(buildUserContext(answers)).total, [answers]);
  const week = parseWeekPlan(answers.weekPlan);
  const tr = useTr();
  const meals = Array.isArray(answers.mealsSelected) ? answers.mealsSelected.map((m) => tr(labelFor(findQuestion('mealsSelected'), m) ?? m)) : [];

  return (
    <View style={{ gap: Spacing.four }}>
      <View style={{ gap: 2 }}>
        <ThemedText style={styles.summaryTitle}>{answers.firstName ? `Ecco il tuo profilo, ${String(answers.firstName)}` : 'Ecco il tuo profilo'}</ThemedText>
        <ThemedText type="default" themeColor="textSecondary">
          Tocca una riga per cambiarla.
        </ThemedText>
      </View>

      {issues.length > 0 ? (
        <View style={[styles.summaryIssue, { backgroundColor: fill }]}>
          <Icon name="alert" size={18} color={theme.danger} />
          <View style={{ flex: 1, gap: 2 }}>
            {issues.map((issue) => (
              <ThemedText key={issue.message} type="caption">
                {issue.message}
              </ThemedText>
            ))}
          </View>
        </View>
      ) : null}

      {/* hero: where you are, where you are going, what you burn */}
      <FadeInView delay={60} style={[styles.hero, { backgroundColor: fill }]}>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.heroKicker}>
          {(label('goal') ?? '').toUpperCase()}
        </ThemedText>
        <View style={styles.heroRow}>
          <Pressable onPress={() => onEdit('currentWeightKg')} style={styles.heroCell} accessibilityRole="button">
            <ThemedText style={styles.heroNumber}>{kg(answers.currentWeightKg)}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Oggi
            </ThemedText>
          </Pressable>
          <Icon name="chevronRight" size={18} color={theme.textTertiary} />
          <Pressable onPress={() => onEdit('targetWeightKg')} style={styles.heroCell} accessibilityRole="button">
            <ThemedText style={styles.heroNumber}>{kg(answers.targetWeightKg)}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Obiettivo
            </ThemedText>
          </Pressable>
        </View>
        <View style={[styles.heroRule, { backgroundColor: theme.border }]} />
        <View style={styles.infoRow}>
          <ThemedText type="small" themeColor="textSecondary">
            Fabbisogno giornaliero
          </ThemedText>
          <ThemedText type="smallBold" numberOfLines={1}>{base.toLocaleString(appLocale()).replace(/(\d)(?=(\d{3})+$)/, '$1.')} kcal</ThemedText>
        </View>
      </FadeInView>

      <FadeInView delay={140}>
        <Group title="Tu">
          <Row label="Nome" value={String(answers.firstName ?? '–')} onPress={() => onEdit('firstName')} />
          <Row label="Età" value={answers.age ? `${answers.age} anni` : '–'} onPress={() => onEdit('age')} />
          <Row label="Sesso" value={label('sex') ?? '–'} onPress={() => onEdit('sex')} />
          <Row label="Altezza" value={answers.heightCm ? `${answers.heightCm} cm` : '–'} onPress={() => onEdit('heightCm')} />
          <Row label="Lavoro" value={label('jobActivity') ?? '–'} onPress={() => onEdit('jobActivity')} last />
        </Group>
      </FadeInView>

      {mode === 'diet' || mode === 'both' ? (
        <FadeInView delay={220}>
          <Group title="Alimentazione">
            <Row label="Pasti" value={meals.length ? `${meals.length} · ${meals.join(', ')}` : '–'} onPress={() => onEdit('mealsSelected')} />
            <Row label="Fuori casa" value={label('eatingOut') ?? '–'} onPress={() => onEdit('eatingOut')} />
            <Row
              label="Allergie"
              value={answers.hasAllergies === 'yes' && answers.allergiesIntolerances ? String(answers.allergiesIntolerances) : 'Nessuna'}
              onPress={() => onEdit('hasAllergies')}
              last
            />
          </Group>
        </FadeInView>
      ) : null}

      {mode === 'training' || mode === 'both' ? (
        <FadeInView delay={300}>
          <Group title="Allenamento">
            <Row label="Dove" value={label('trainingLocation') ?? '–'} onPress={() => onEdit('trainingLocation')} />
            {answers.gymSkillLevel ? <Row label="Esperienza" value={label('gymSkillLevel') ?? '–'} onPress={() => onEdit('gymSkillLevel')} /> : null}
            {answers.gymSplitPreference ? <Row label="Scheda" value={label('gymSplitPreference') ?? '–'} onPress={() => onEdit('gymSplitPreference')} /> : null}
            {week ? (
              <Pressable onPress={() => onEdit('weekPlan')} accessibilityRole="button" style={[styles.groupRow, styles.weekRow]}>
                <ThemedText type="small" themeColor="textSecondary">
                  Settimana
                </ThemedText>
                <View style={styles.weekStrip}>
                  {weekdayLetters().map((l, d) => {
                    const on = week.gym.includes(d) || week.running.includes(d) || week.sport.includes(d);
                    return (
                      <View key={d} style={[styles.weekDot, { backgroundColor: on ? theme.text : dark ? theme.backgroundSelected : theme.backgroundElement }]}>
                        <ThemedText type="caption" style={{ color: on ? theme.background : theme.textSecondary, fontWeight: '700' }}>
                          {l}
                        </ThemedText>
                      </View>
                    );
                  })}
                </View>
              </Pressable>
            ) : null}
            <Row
              label="Limitazioni"
              value={answers.hasPain === 'yes' && answers.painDetails ? String(answers.painDetails) : 'Nessuna'}
              onPress={() => onEdit('hasPain')}
              last
            />
          </Group>
        </FadeInView>
      ) : null}
    </View>
  );
}

/** An iOS inset grouped list: small caps title, white rounded block, hairlines between rows. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  return (
    <View style={{ gap: 6 }}>
      <ThemedText type="caption" themeColor="textSecondary" style={styles.groupTitle}>
        {title.toUpperCase()}
      </ThemedText>
      <View style={[styles.group, { backgroundColor: dark ? theme.backgroundElement : '#FFFFFF' }]}>{children}</View>
    </View>
  );
}

function Row({ label, value, onPress, last }: { label: string; value: string; onPress: () => void; last?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Modifica`} style={({ pressed }) => [styles.groupRow, { opacity: pressed ? 0.6 : 1 }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" numberOfLines={1} style={styles.rowValue}>
        {value}
      </ThemedText>
      <Icon name="chevronRight" size={14} color={theme.textTertiary} />
      {!last ? <View style={[styles.rowRule, { backgroundColor: theme.border }]} /> : null}
    </Pressable>
  );
}




const styles = StyleSheet.create({
  summaryTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.3 },
  summaryIssue: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.large },
  hero: { borderRadius: 22, padding: Spacing.four, gap: Spacing.three },
  heroKicker: { letterSpacing: 0.8, fontWeight: '600' },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroCell: { gap: 2 },
  heroNumber: { fontSize: 30, lineHeight: 36, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroRule: { height: StyleSheet.hairlineWidth },
  groupTitle: { letterSpacing: 0.6, paddingHorizontal: Spacing.three },
  group: { borderRadius: 16, overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48, paddingHorizontal: Spacing.three, paddingVertical: 10 },
  rowValue: { flex: 1, textAlign: 'right' },
  rowRule: { position: 'absolute', left: Spacing.three, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  weekRow: { justifyContent: 'space-between' },
  weekStrip: { flexDirection: 'row', gap: 4 },
  weekDot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  // A notch below the Large Title: two-line questions plus their answers fit one phone screen without scrolling.
  questionTitle: { textAlign: 'left', fontSize: 40, lineHeight: 44, fontWeight: '500', letterSpacing: -1.6 },
  questionScreen: { flex: 1, gap: Spacing.three, paddingTop: Spacing.four },
  answers: { flex: 1, justifyContent: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
});
