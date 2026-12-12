/**
 * The onboarding flow: the same questions as ever (schema.ts), laid out one
 * per screen instead of one step per screen.
 *
 * Nothing here decides *which* questions exist — `stepsForMode` and
 * `getStepQuestions` still do, so conditional questions (a snack time that
 * only appears once that meal is selected, the home-equipment list, the
 * per-activity frequency/focus questions) appear and disappear exactly as
 * before. This module only flattens them into an ordered list of screens
 * and gives each screen a stable id, so the flow can be rebuilt from the
 * current answers after every change without losing the user's place.
 */
import { getStepQuestions, isAnswered } from '@/lib/questionnaire/step-questions';
import { BASE_STEP_IDS, DIET_ONLY_STEP_IDS, stepsForMode, TRAINING_ONLY_STEP_IDS, type OnboardingMode, type OnboardingStep, type Question } from '@/lib/questionnaire/schema';

export const INTRO_SCREEN_ID = '__intro';
export const SUMMARY_SCREEN_ID = '__summary';
/** The short "preparing your profile" moment right before the summary. */
export const PREPARING_SCREEN_ID = '__preparing';
/** Linking Apple Salute / Health Connect, just before the steps question (only where a health store exists). */
export const HEALTH_SCREEN_ID = '__health';
/** The daily energy needs, revealed once the base questions are answered, before the plan choice. */
export const ENERGY_SCREEN_ID = '__energy';
/** All the meal times on one screen (the separate `time` questions of the eating-habits step). */
export const MEAL_TIMES_SCREEN_ID = '__mealTimes';
/** "What do you usually eat" for every meal on one screen (the `usual*` text questions). */
export const USUAL_MEALS_SCREEN_ID = '__usualMeals';
/** The five favourite-food pickers on one screen, one tab each. */
export const FOOD_PREFS_SCREEN_ID = '__foodPrefs';
/** Yes/no questions whose details open on the same screen after a yes: yes/no id → details id. */
export const YES_NO_TEXT: Record<string, string> = { hasAllergies: 'allergiesIntolerances', hasPain: 'painDetails' };

export type FlowScreen =
  | { id: typeof INTRO_SCREEN_ID; kind: 'intro' }
  | {
      id: string;
      kind: 'question';
      question: Question;
      step: OnboardingStep;
      /** First question of its step: the one screen that carries the step's subtitle/banner. */
      isStepOpener: boolean;
      /** 1-based position of the step inside the chosen mode, for the "Profilo fisico · 1/8" kicker. */
      stepNumber: number;
      stepCount: number;
    }
  | { id: typeof HEALTH_SCREEN_ID; kind: 'health' }
  | { id: typeof ENERGY_SCREEN_ID; kind: 'energy' }
  | { id: typeof MEAL_TIMES_SCREEN_ID; kind: 'mealTimes'; questions: Question[] }
  | { id: typeof USUAL_MEALS_SCREEN_ID; kind: 'usualMeals'; questions: Question[] }
  | { id: typeof FOOD_PREFS_SCREEN_ID; kind: 'foodPrefs'; questions: Question[] }
  | { id: string; kind: 'yesNoText'; question: Question; textId: string }
  | { id: typeof PREPARING_SCREEN_ID; kind: 'preparing' }
  | { id: typeof SUMMARY_SCREEN_ID; kind: 'summary' };

/**
 * Builds the screen list for the chosen mode and the answers given so far.
 * Call it on every render: it is cheap, and rebuilding is what keeps the
 * conditional questions honest (answering "mi alleno a casa" inserts the
 * equipment screen right after the current one, un-answering removes it).
 */
/** The training answers the diet uses too: which sports, and on which days (the calories of each day). */
const DIET_ENERGY_IDS = new Set(['activitiesPracticed', 'weekPlan']);

/**
 * `only`: a plan added from Piani. After the base questions, only that plan's own questions: adding the diet asks
 * nothing about the gym but the sports and the week, which set the calories, when not answered yet (`skip`: the
 * questions already answered when the questionnaire opened). The other way round, nothing about food.
 */
export function buildFlow(
  mode: OnboardingMode | null,
  answers: Record<string, unknown>,
  opts: { health?: boolean; only?: 'diet' | 'training'; skip?: ReadonlySet<string> } = {}
): FlowScreen[] {
  // Base questions first (name, body, goal, daily activity), for everyone; then the plan choice ("intro");
  // then the questions of the chosen plan, and the summary.
  // Adding a plan filters the steps itself (`only`), from the full list: the diet still reaches the week of sport.
  const steps = stepsForMode(opts.only ? 'both' : mode === 'none' ? 'none' : (mode ?? 'both'));
  const screens: FlowScreen[] = [];
  const pushStep = (step: OnboardingStep, index: number, keep?: (q: Question) => boolean) => {
    const questions = keep ? getStepQuestions(step, answers).filter(keep) : getStepQuestions(step, answers);
    const times = questions.filter((q) => q.type === 'time');
    const usual = questions.filter((q) => q.id.startsWith('usual'));
    const pickers = questions.filter((q) => q.type === 'foodPicker');
    questions.forEach((question, questionIndex) => {
      if (question.id === 'dailySteps' && opts.health) screens.push({ id: HEALTH_SCREEN_ID, kind: 'health' });
      if (question.type === 'time') {
        // the first time question stands for all of them: one screen with every meal's time
        if (question === times[0]) screens.push({ id: MEAL_TIMES_SCREEN_ID, kind: 'mealTimes', questions: times });
        return;
      }
      if (YES_NO_TEXT[question.id]) {
        screens.push({ id: `__yn_${question.id}`, kind: 'yesNoText', question, textId: YES_NO_TEXT[question.id] });
        return;
      }
      if (Object.values(YES_NO_TEXT).includes(question.id)) return;
      if (question.type === 'foodPicker') {
        if (question === pickers[0]) screens.push({ id: FOOD_PREFS_SCREEN_ID, kind: 'foodPrefs', questions: pickers });
        return;
      }
      if (question.id.startsWith('usual')) {
        if (question === usual[0]) screens.push({ id: USUAL_MEALS_SCREEN_ID, kind: 'usualMeals', questions: usual });
        return;
      }
      screens.push({
        id: question.id,
        kind: 'question',
        question,
        step,
        isStepOpener: questionIndex === 0,
        stepNumber: index + 1,
        stepCount: steps.length,
      });
    });
  };

  steps.forEach((step, index) => {
    if (BASE_STEP_IDS.has(step.id)) pushStep(step, index);
  });
  screens.push({ id: ENERGY_SCREEN_ID, kind: 'energy' });
  screens.push({ id: INTRO_SCREEN_ID, kind: 'intro' });
  if (!mode) return screens;

  const ownSteps = opts.only === 'diet' ? DIET_ONLY_STEP_IDS : opts.only === 'training' ? TRAINING_ONLY_STEP_IDS : null;
  steps.forEach((step, index) => {
    if (BASE_STEP_IDS.has(step.id)) return;
    if (ownSteps && !ownSteps.has(step.id)) {
      // The diet still needs the person's week of sport: it sets each day's calories (training days burn more).
      // Asked only if it wasn't answered already (`skip`); nothing else about training.
      if (opts.only === 'diet' && step.id === 'training') pushStep(step, index, (q) => DIET_ENERGY_IDS.has(q.id) && !opts.skip?.has(q.id));
      return;
    }
    // The training flow no longer asks which sports: the plan's place (trainingLocation) sets the gym.
    pushStep(step, index, step.id === 'training' ? (q) => q.id !== 'activitiesPracticed' : undefined);
  });
  screens.push({ id: PREPARING_SCREEN_ID, kind: 'preparing' });
  screens.push({ id: SUMMARY_SCREEN_ID, kind: 'summary' });
  return screens;
}

/**
 * Where to open the questionnaire for answers saved earlier: the first
 * mandatory question still unanswered, or the plan choice when there is
 * nothing to resume. Answers are saved one by one (onboarding-store), so an app killed
 * mid-flow — or a second device — comes back with part of the questionnaire
 * filled in; with one question per screen, starting from the top again would
 * mean tapping Continua through two dozen answered screens. A questionnaire
 * that is already complete opens at the intro: there is nothing to resume,
 * and the person is there to review it.
 */
export function resumeIndex(flow: FlowScreen[], answers: Record<string, unknown>): number {
  const firstOpen = flow.findIndex(
    (screen) => screen.kind === 'question' && !screen.question.optional && !isAnswered(screen.question, answers[screen.question.id])
  );
  if (firstOpen !== -1) return firstOpen;
  // Nothing left to answer: open at the plan choice, where a person reviewing the questionnaire starts.
  const intro = flow.findIndex((screen) => screen.kind === 'intro');
  return intro === -1 ? 0 : intro;
}

/**
 * Progress along the path actually being walked. Conditional questions make
 * the total move as answers change, so this is deliberately the share of the
 * *current* flow that is behind you rather than a fixed "step 3 of 8" that
 * would promise a length the questionnaire never had.
 */
export function flowProgress(index: number, total: number): number {
  if (total <= 1) return 0;
  return Math.min(1, Math.max(0, index / (total - 1)));
}

export type FlowPhase = 'base' | 'diet' | 'training';

/** Which part of the questionnaire a screen belongs to: getting to know you, the diet, the training. */
export function screenPhase(screen: FlowScreen): FlowPhase | null {
  switch (screen.kind) {
    case 'intro':
    case 'energy':
    case 'health':
      return 'base';
    case 'mealTimes':
    case 'usualMeals':
    case 'foodPrefs':
      return 'diet';
    case 'yesNoText':
      return screen.question.id === 'hasPain' ? 'training' : 'diet';
    case 'question':
      return DIET_ONLY_STEP_IDS.has(screen.step.id) ? 'diet' : TRAINING_ONLY_STEP_IDS.has(screen.step.id) ? 'training' : 'base';
    default:
      return null; // preparing, summary: they close the last part
  }
}

export type PhaseSegment = { phase: FlowPhase; progress: number };

/**
 * The progress bar in parts: getting to know you, then the diet, then the training — only the parts the chosen plan
 * has. Each part fills along its own screens; the screens before the summary close the last part.
 */
export function phaseSegments(flow: FlowScreen[], index: number): PhaseSegment[] {
  const phases: FlowPhase[] = [];
  const counts: Record<FlowPhase, { first: number; last: number }> = { base: { first: -1, last: -1 }, diet: { first: -1, last: -1 }, training: { first: -1, last: -1 } };
  flow.forEach((screen, i) => {
    const phase = screenPhase(screen) ?? phases[phases.length - 1] ?? 'base';
    if (!phases.includes(phase)) phases.push(phase);
    if (counts[phase].first < 0) counts[phase].first = i;
    counts[phase].last = i;
  });
  return phases.map((phase) => {
    const { first, last } = counts[phase];
    const span = Math.max(1, last - first + 1);
    const progress = index > last ? 1 : index < first ? 0 : (index - first + 1) / span;
    return { phase, progress };
  });
}
