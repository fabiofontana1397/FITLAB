import { foodOptions, PREFERENCE_QUESTION_ID, type FoodComponent } from './food-preferences';

// Bump whenever a question is added/removed/renamed in a way that changes
// how a stored answers blob should be interpreted (spec §3.1/§11, Passo 8)
// — written alongside every answers upsert (see lib/api/onboarding.ts) so
// existing responses can always be traced back to the schema version that
// collected them.
export const QUESTIONNAIRE_VERSION = 7; // v6: firstName asked first; base questions come before the plan choice. v5: excludedFoods/includedFoods no longer asked

export type QuestionType = 'single' | 'multi' | 'foodPicker' | 'scale' | 'number' | 'text' | 'longtext' | 'time' | 'weekPlan';

// HH:MM, 00-23 hours — same format meal-slots.ts's parseTime() already
// expects. Exported so question-field.tsx and onboarding.tsx's isAnswered()
// validate against exactly one definition (spec §13 point 7: previously the
// UI accepted any text and the regex only lived in meal-slots.ts, silently
// discarding an unparseable time downstream instead of flagging it).
export const TIME_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** `group` (optional) is the heading an option is listed under in long pickers. */
export type QuestionOption = { value: string; label: string; group?: string };

/** Shows this question only when another question's answer matches `equals`
 * (array-includes for multi-select answers, strict equality otherwise). */
/** Shown when the answer equals (or, for multi answers, includes) `equals`, or any of `anyOf`. An array = all must hold. */
export type QuestionDependency = { questionId: string; equals?: string; anyOf?: string[] };

export type Question = {
  id: string;
  type: QuestionType;
  label: string;
  helper?: string;
  options?: QuestionOption[];
  /** foodPicker questions: which meal component the catalog foods belong to. */
  component?: FoodComponent;
  min?: number;
  max?: number;
  /** scale questions: captions under the two ends of the scale. */
  minLabel?: string;
  maxLabel?: string;
  unit?: string;
  placeholder?: string;
  optional?: boolean;
  dependsOn?: QuestionDependency | QuestionDependency[];
};

const PICKER_LABEL: Record<FoodComponent, string> = {
  protein: 'Quali proteine preferisci?',
  carb: 'Quali carboidrati preferisci?',
  fat: 'Quali grassi preferisci?',
  fruit: 'Quale frutta preferisci?',
  veg: 'Quale verdura preferisci?',
};

export type OnboardingStep = {
  id: string;
  title: string;
  subtitle?: string;
  banner?: string;
  questions: Question[];
};

/** Looks up a static question by id across the whole schema (used to render answer labels). */
export function findQuestion(id: string): Question | undefined {
  for (const step of ONBOARDING_STEPS) {
    const found = step.questions.find((q) => q.id === id);
    if (found) return found;
  }
  return undefined;
}

/** Resolves a stored answer value to its human-readable option label. */
export function labelFor(question: Question | undefined, value: unknown): string | undefined {
  if (!question?.options || typeof value !== 'string') return undefined;
  return question.options.find((o) => o.value === value)?.label;
}

function dependencyHolds(dep: QuestionDependency, answers: Record<string, unknown>): boolean {
  const value = answers[dep.questionId];
  const wanted = dep.anyOf ?? (dep.equals != null ? [dep.equals] : []);
  if (Array.isArray(value)) return wanted.some((w) => value.includes(w));
  return wanted.includes(value as string);
}

export function isQuestionVisible(question: Question, answers: Record<string, unknown>): boolean {
  if (!question.dependsOn) return true;
  const deps = Array.isArray(question.dependsOn) ? question.dependsOn : [question.dependsOn];
  return deps.every((d) => dependencyHolds(d, answers));
}

/**
 * Options for question `activitiesPracticed`. Gym and running are the two the
 * app builds a program for (TRAINABLE_ACTIVITIES below) and they come with their
 * own follow-up questions; the other sports are just ticked here — no follow-ups,
 * no program — and kept in the profile. Values map onto the app's `Sport` enum via
 * ACTIVITY_TO_SPORT.
 */
const ACTIVITY_OPTIONS: QuestionOption[] = [
  { value: 'gym', label: 'Palestra' },
  { value: 'running', label: 'Corsa' },
  { value: 'functional', label: 'Allenamento funzionale' },
  { value: 'cycling', label: 'Ciclismo' },
  { value: 'swimming', label: 'Nuoto' },
  { value: 'tennis', label: 'Tennis / Padel' },
  { value: 'altro', label: 'Altro sport' },
];

/**
 * The activities of an `activitiesPracticed` answer that are still offered. Answers
 * saved by older questionnaires can hold others (tennis, cycling…): the screen only
 * shows the current options, so those stayed selected out of sight and kept asking
 * their own questions ("how often do you play tennis?").
 */
export function practicedActivities(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const offered = new Set(ACTIVITY_OPTIONS.map((o) => o.value));
  return Array.from(new Set(raw.filter((a): a is string => typeof a === 'string' && offered.has(a))));
}

/** Maps `activitiesPracticed` answer values onto the app's Sport enum. */
export const ACTIVITY_TO_SPORT: Record<string, 'gym' | 'functional' | 'running' | 'swimming' | 'tennis' | 'cycling' | 'other'> = {
  gym: 'gym',
  functional: 'functional',
  running: 'running',
  cycling: 'cycling',
  swimming: 'swimming',
  tennis: 'tennis',
  altro: 'other',
};

/**
 * Activities the app can actually build a training program for — now the
 * same set as ACTIVITY_OPTIONS above (see its comment for why the broader
 * multi-sport list was removed). Kept as its own export since other code
 * (training-planner.ts) checks membership rather than hardcoding these two.
 */
export const TRAINABLE_ACTIVITIES = new Set(['gym', 'running']);

const GYM_SKILL_LEVEL_OPTIONS: QuestionOption[] = [
  { value: 'beginner', label: 'Principiante' },
  { value: 'intermediate', label: 'Intermedio' },
  { value: 'expert', label: 'Esperto' },
];

/** The experience in years each level stands for: one question asks both (gymExperience is filled from it). */
export const SKILL_TO_EXPERIENCE: Record<string, string> = { beginner: 'never', intermediate: '1-3years', expert: '3plusYears' };

/** The gym focus follows the main goal: no separate question. */
export const GOAL_TO_GYM_FOCUS: Record<string, string> = { loseFat: 'fatLoss', gainMuscle: 'hypertrophy', gainStrength: 'strength', improveEndurance: 'muscularEndurance' };



/**
 * Builds the dynamic per-activity questions for the Training step: a
 * frequency question for every selected activity (now only "gym"/"running",
 * see ACTIVITY_OPTIONS), gym-specific questions (experience, skill level,
 * split preference) only for "gym", plus a "what do you want to improve"
 * question with sport-specific options for both.
 */
export function buildActivityQuestions(activities: string[]): Question[] {
  const questions: Question[] = [];
  for (const activity of practicedActivities(activities)) {
    // Other sports are only recorded: nothing to ask, no program to build.
    if (!TRAINABLE_ACTIVITIES.has(activity)) continue;
    if (activity === 'gym') {
      questions.push({
        id: 'gymSkillLevel',
        type: 'single',
        label: 'Che esperienza hai con i pesi?',
        options: GYM_SKILL_LEVEL_OPTIONS,
      });
    }
    // no focus questions: the gym focus follows the main goal (GOAL_TO_GYM_FOCUS), running keeps its default
  }
  // the week: which day for weights, runs, other sports, rest. Gives the sessions per week of each activity and
  // their days (user-context.ts reads it), so no separate "how many times / how many days" questions.
  if (practicedActivities(activities).some((a) => TRAINABLE_ACTIVITIES.has(a)))
    questions.push({ id: 'weekPlan', type: 'weekPlan', label: 'Come è fatta la tua settimana?' });
  return questions;
}

/** 'none': no plan — the base profile only, and the app straight away to track calories and workouts. */
export type OnboardingMode = 'diet' | 'training' | 'both' | 'none';

export const DIET_ONLY_STEP_IDS = new Set(['eatingHabits', 'preferences']);
/** Asked of everyone, before the plan choice: who you are, your body, your goal, how much you move. */
export const BASE_STEP_IDS = new Set(['about', 'physical', 'goal', 'daily']);
export const TRAINING_ONLY_STEP_IDS = new Set(['training', 'availability', 'limitations']);

/** Filters the full step list down to what a given diet/training/both choice should show. */
export function stepsForMode(mode: OnboardingMode): OnboardingStep[] {
  return ONBOARDING_STEPS.filter((step) => {
    if (DIET_ONLY_STEP_IDS.has(step.id)) return mode === 'diet' || mode === 'both';
    if (TRAINING_ONLY_STEP_IDS.has(step.id)) return mode === 'training' || mode === 'both';
    return true;
  });
}

// The 6 meal-slot ids matching meal_entries.slot's check constraint (see
// supabase/migrations/0005_nutrition.sql) — `mealsSelected` lets the user
// pick these directly instead of the old mealsPerDay-count +
// snacks-which-slot pair. src/lib/planning/meal-slots.ts reads this answer
// directly to decide which slots the generated diet plan includes.
export const MEAL_SLOT_OPTIONS: QuestionOption[] = [
  { value: 'colazione', label: 'Colazione' },
  { value: 'spuntinoMattina', label: 'Spuntino mattina' },
  { value: 'pranzo', label: 'Pranzo' },
  { value: 'spuntinoPomeriggio', label: 'Spuntino pomeriggio' },
  { value: 'cena', label: 'Cena' },
  { value: 'spuntinoSera', label: 'Spuntino serale' },
];

const EATING_OUT_OPTIONS: QuestionOption[] = [
  { value: 'rarely', label: 'Quasi mai' },
  { value: '1', label: '1 volta' },
  { value: '2', label: '2 volte' },
  { value: '3', label: '3 volte' },
  { value: '4', label: '4 volte' },
  { value: '5', label: '5 volte' },
  { value: '6', label: '6 volte' },
  { value: 'gt6', label: 'Più di 6 volte' },
];

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'about',
    title: 'Tu',
    questions: [
      // The name is no longer asked at sign-up: Apple sign-in brings it (and then this screen is skipped as already
      // answered), everyone else gives it here.
      { id: 'firstName', type: 'text', label: 'Come ti chiami?', helper: 'Lo useremo per salutarti nell’app.', placeholder: 'Il tuo nome' },
    ],
  },
  {
    id: 'physical',
    title: 'Profilo fisico',
    questions: [
      { id: 'age', type: 'number', label: 'Età', unit: 'anni', min: 18, max: 75, helper: 'FitLab è riservata ai maggiorenni.' },
      {
        id: 'sex',
        type: 'single',
        label: 'Sesso',
        options: [
          { value: 'male', label: 'Uomo' },
          { value: 'female', label: 'Donna' },
        ],
      },
      { id: 'heightCm', type: 'number', label: 'Altezza', unit: 'cm', min: 130, max: 220 },
      { id: 'currentWeightKg', type: 'number', label: 'Peso attuale', unit: 'kg', min: 35, max: 200 },
    ],
  },
  {
    id: 'goal',
    title: 'Obiettivo',
    subtitle: 'Cosa vuoi ottenere con FITLAB?',
    questions: [
      {
        id: 'goal',
        type: 'single',
        label: 'Qual è il tuo obiettivo principale?',
        options: [
          { value: 'loseFat', label: 'Perdere grasso' },
          { value: 'gainMuscle', label: 'Aumentare massa' },
          { value: 'gainStrength', label: 'Più forza' },
          { value: 'improveEndurance', label: 'Più resistenza' },
          { value: 'maintainImprove', label: 'Mantenere la forma' },
          { value: 'generalHealth', label: 'Salute e benessere' },
        ],
      },
      { id: 'targetWeightKg', type: 'number', label: 'Peso obiettivo', unit: 'kg', optional: true, min: 35, max: 200 },
    ],
  },
  {
    id: 'daily',
    title: 'Attività quotidiana',
    questions: [
      {
        id: 'jobActivity',
        type: 'single',
        label: 'Che tipo di lavoro fai?',
        options: [
          { value: 'sedentary', label: 'Sedentario' },
          { value: 'seatedMobile', label: 'Seduto, ma mi muovo spesso' },
          { value: 'standing', label: 'In piedi quasi tutto il giorno' },
          { value: 'active', label: 'Fisicamente attivo' },
          { value: 'veryHeavy', label: 'Molto pesante' },
        ],
      },
      {
        id: 'dailySteps',
        type: 'single',
        label: 'Quanti passi fai mediamente al giorno?',
        options: [
          { value: 'lt3000', label: '<3.000' },
          { value: '3000-5000', label: '3.000–5.000' },
          { value: '5000-8000', label: '5.000–8.000' },
          { value: '8000-12000', label: '8.000–12.000' },
          { value: 'gt12000', label: '>12.000' },
          { value: 'unknown', label: 'Non lo so' },
        ],
      },
      {
        id: 'sleepHoursRange',
        type: 'single',
        label: 'Quanto dormi mediamente?',
        options: [
          { value: 'lt5', label: '<5 ore' },
          { value: '5-6', label: '5–6 ore' },
          { value: '6-7', label: '6–7 ore' },
          { value: '7-8', label: '7–8 ore' },
          { value: 'gt8', label: '>8 ore' },
        ],
      },
    ],
  },
  {
    id: 'eatingHabits',
    title: 'Alimentazione',
    questions: [
      { id: 'mealsSelected', type: 'multi', label: 'Quali pasti preferisci fare al giorno?', options: MEAL_SLOT_OPTIONS },
      { id: 'breakfastTime', type: 'time', label: 'A che ora fai normalmente colazione?', placeholder: '07:30', dependsOn: { questionId: 'mealsSelected', equals: 'colazione' } },
      {
        id: 'morningSnackTime',
        type: 'time',
        label: 'A che ora fai normalmente lo spuntino della mattina?',
        placeholder: '10:30',
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoMattina' },
      },
      { id: 'lunchTime', type: 'time', label: 'A che ora pranzi?', placeholder: '13:00', dependsOn: { questionId: 'mealsSelected', equals: 'pranzo' } },
      {
        id: 'afternoonSnackTime',
        type: 'time',
        label: 'A che ora fai normalmente lo spuntino del pomeriggio?',
        placeholder: '17:30',
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoPomeriggio' },
      },
      { id: 'dinnerTime', type: 'time', label: 'A che ora ceni?', placeholder: '20:00', dependsOn: { questionId: 'mealsSelected', equals: 'cena' } },
      {
        id: 'preSleepSnackTime',
        type: 'time',
        label: 'A che ora fai normalmente lo spuntino pre-nanna?',
        placeholder: '22:30',
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoSera' },
      },
      { id: 'usualBreakfast', type: 'text', label: 'Cosa mangi di solito a colazione?', optional: true, dependsOn: { questionId: 'mealsSelected', equals: 'colazione' } },
      {
        id: 'usualMorningSnack',
        type: 'text',
        label: 'Cosa mangi di solito allo spuntino della mattina?',
        optional: true,
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoMattina' },
      },
      { id: 'usualLunch', type: 'text', label: 'Cosa mangi di solito a pranzo?', optional: true, dependsOn: { questionId: 'mealsSelected', equals: 'pranzo' } },
      {
        id: 'usualAfternoonSnack',
        type: 'text',
        label: 'Cosa mangi di solito allo spuntino del pomeriggio?',
        optional: true,
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoPomeriggio' },
      },
      { id: 'usualDinner', type: 'text', label: 'Cosa mangi di solito a cena?', optional: true, dependsOn: { questionId: 'mealsSelected', equals: 'cena' } },
      {
        id: 'usualPreSleepSnack',
        type: 'text',
        label: 'Cosa mangi di solito allo spuntino pre-nanna?',
        optional: true,
        dependsOn: { questionId: 'mealsSelected', equals: 'spuntinoSera' },
      },
      { id: 'eatingOut', type: 'single', label: 'Quanti pasti consumi mediamente fuori casa ogni settimana?', options: EATING_OUT_OPTIONS },
    ],
  },
  {
    id: 'preferences',
    title: 'Preferenze alimentari',
    questions: [
      // Yes/no first; the text box only after a yes (allergies-answer.tsx shows both on one screen). Pregnancy, medical
      // conditions and eating disorders are covered by the health notice accepted at sign-up (consent).
      {
        id: 'hasAllergies',
        type: 'single',
        label: 'Hai allergie o intolleranze?',
        options: [
          { value: 'yes', label: 'Sì' },
          { value: 'no', label: 'No' },
        ],
      },
      { id: 'allergiesIntolerances', type: 'text', label: 'Quali?', placeholder: 'Es. lattosio, frutta a guscio', dependsOn: { questionId: 'hasAllergies', equals: 'yes' } },
      ...(['protein', 'carb', 'fat', 'fruit', 'veg'] as const).map(
        (component): Question => ({
          id: PREFERENCE_QUESTION_ID[component],
          type: 'foodPicker',
          component,
          label: PICKER_LABEL[component],
          helper: 'Scegli gli alimenti che preferisci: il piano li userà il più possibile, mese dopo mese.',
          options: foodOptions(component),
          optional: true,
        })
      ),
    ],
  },
  {
    id: 'training',
    title: 'Allenamento',
    subtitle: 'Costruiamo un programma vero e proprio per la sala pesi o per casa.',
    questions: [
      // First: where the plan is for. The gym program is built for that place (a home or mixed plan asks the
      // equipment next); no "which sports" question in the training flow any more (activitiesPracticed is set to the
      // gym from this answer, onboarding.tsx).
      {
        id: 'trainingLocation',
        type: 'single',
        label: 'Dove ti allenerai?',
        options: [
          { value: 'gym', label: 'Sala pesi' },
          { value: 'home', label: 'A casa' },
          { value: 'mixed', label: 'Misto: sala pesi e casa' },
        ],
      },
      {
        id: 'activitiesPracticed',
        type: 'multi',
        label: 'Quali attività pratichi?',
        helper: 'Palestra e corsa generano la tua scheda. Gli altri sport li salviamo nel profilo: per contarli nelle calorie registrali da "Registra allenamento".',
        options: ACTIVITY_OPTIONS,
      },
    ],
  },
  {
    id: 'availability',
    title: 'Disponibilità',
    questions: [
      {
        id: 'equipment',
        type: 'multi',
        label: 'Quale attrezzatura hai a disposizione?',
        helper: 'Fuori dalla palestra la scheda usa solo quello che indichi qui.',
        dependsOn: [
          { questionId: 'trainingLocation', anyOf: ['home', 'outdoor', 'mixed'] },
          { questionId: 'activitiesPracticed', equals: 'gym' },
        ],
        options: [
          { value: 'none', label: 'Nessuna' },
          { value: 'dumbbells', label: 'Manubri' },
          { value: 'barbell', label: 'Bilanciere' },
          { value: 'rack', label: 'Rack' },
          { value: 'bench', label: 'Panca' },
          { value: 'machines', label: 'Macchine' },
          { value: 'cables', label: 'Cavi' },
          { value: 'kettlebell', label: 'Kettlebell' },
          { value: 'bands', label: 'Elastici' },
          { value: 'pullupBar', label: 'Sbarra per trazioni' },
          { value: 'dipBars', label: 'Parallele' },
          { value: 'cardioMachine', label: 'Cardio machine' },
        ],
      },
    ],
  },
  {
    id: 'limitations',
    title: 'Limitazioni fisiche',
    // One yes/no with the description after a yes (yes-no-text.tsx). Stored as hasPain/painDetails: the exercise
    // filter reads the text whatever it names (pain, an injury, an exercise to avoid).
    questions: [
      {
        id: 'hasPain',
        type: 'single',
        label: 'Hai dolori, infortuni o esercizi che non puoi fare?',
        options: [
          { value: 'no', label: 'No' },
          { value: 'yes', label: 'Sì' },
        ],
      },
      { id: 'painDetails', type: 'longtext', label: 'Quali?', dependsOn: { questionId: 'hasPain', equals: 'yes' } },
    ],
  },

];
