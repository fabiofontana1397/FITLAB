/**
 * How many gym sessions a week FitLab advises in the questionnaire, from the goal and the experience. Ranges follow
 * the usual evidence: at least two sessions a week for each muscle group (Schoenfeld et al. 2016), two or more
 * resistance days for health (ACSM), more weekly volume — so more sessions — for hypertrophy as experience grows, and
 * three to four for fat loss and strength, where recovery and adherence weigh most.
 *
 * Recovery comes first: with an upper/lower or full-body split, 3–4 sessions already train every muscle twice a
 * week, which is what the hypertrophy evidence asks for. No profile is advised more than 5, beginners never more
 * than 3–4, and always at least 2 rest days in the week.
 */
export type SessionAdvice = { min: number; max: number; best: number };

const ADVICE: Record<string, Record<'beginner' | 'intermediate' | 'expert', SessionAdvice>> = {
  gainMuscle: { beginner: { min: 3, max: 3, best: 3 }, intermediate: { min: 3, max: 4, best: 4 }, expert: { min: 4, max: 5, best: 4 } },
  gainStrength: { beginner: { min: 2, max: 3, best: 3 }, intermediate: { min: 3, max: 4, best: 3 }, expert: { min: 3, max: 4, best: 4 } },
  loseFat: { beginner: { min: 2, max: 3, best: 3 }, intermediate: { min: 3, max: 4, best: 3 }, expert: { min: 3, max: 4, best: 4 } },
  improveEndurance: { beginner: { min: 2, max: 3, best: 2 }, intermediate: { min: 2, max: 3, best: 3 }, expert: { min: 3, max: 4, best: 3 } },
  maintainImprove: { beginner: { min: 2, max: 3, best: 2 }, intermediate: { min: 2, max: 3, best: 3 }, expert: { min: 3, max: 4, best: 3 } },
  generalHealth: { beginner: { min: 2, max: 3, best: 2 }, intermediate: { min: 2, max: 3, best: 3 }, expert: { min: 2, max: 3, best: 3 } },
};

export function recommendedSessions(goal: unknown, level: unknown): SessionAdvice {
  const byGoal = ADVICE[String(goal)] ?? ADVICE.maintainImprove;
  const lvl = level === 'intermediate' || level === 'expert' ? level : 'beginner';
  return byGoal[lvl];
}

/** A well spaced week for each number of sessions (0 = Monday): rest days between, the weekend lighter. */
export const RECOMMENDED_DAYS: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

/** The longest run of training days in a row (Monday to Sunday): four or more leaves no room to recover. */
export function longestStreak(days: boolean[]): number {
  let best = 0;
  let run = 0;
  for (const on of days) {
    run = on ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}
