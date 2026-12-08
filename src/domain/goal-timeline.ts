/**
 * How long the goal weight takes at the pace the plan will really use (goalPace / weeksToGoal / planDurationMonths in
 * targets.ts — the same functions that set the calorie target and the plan length), shown under the goal-weight
 * ruler. Three speeds, plus the cases where the number is not a sensible goal.
 */
import { initialTargets } from './plan-engine';
import { weeksToGoal } from './targets';
import { buildUserContext } from './user-context';

export type GoalSpeed = 'fast' | 'medium' | 'slow';

export type GoalTimeline =
  | { kind: 'reachable'; speed: GoalSpeed; monthsMin: number; monthsMax: number; weeklyKg: number }
  /** More than a year away: the plan covers 12 months; `intermediateKg` is where it can get in that time. */
  | { kind: 'tooFar'; intermediateKg: number; weeklyKg: number }
  /** Below a healthy weight for the height (BMI < 18.5): `minKg` is the lowest healthy one. */
  | { kind: 'underweight'; minKg: number }
  /** Same weight as today, or a goal that keeps the weight (maintain, endurance, health). */
  | { kind: 'maintain'; reason: 'sameWeight' | 'goal' }
  /** On the wrong side of today's weight for the goal (e.g. fat loss with a higher weight). */
  | { kind: 'wrongSide'; direction: 'down' | 'up' };

const WEEKS_PER_MONTH = 4.345;
/** The plan's longest horizon (planDurationMonths caps at 12). */
const MAX_MONTHS = 12;
const MIN_HEALTHY_BMI = 18.5;

export function goalTimeline(answers: Record<string, unknown>): GoalTimeline | null {
  const ctx = buildUserContext(answers);
  const target = Number(answers.targetWeightKg);
  if (!ctx.weightKg || !Number.isFinite(target)) return null;
  const delta = target - ctx.weightKg;

  const minKg = Math.ceil(MIN_HEALTHY_BMI * Math.pow(ctx.heightCm / 100, 2) * 10) / 10;
  if (delta < 0 && target < minKg) return { kind: 'underweight', minKg };
  if (Math.abs(delta) < 0.5) return { kind: 'maintain', reason: 'sameWeight' };

  const pace = initialTargets({ ...ctx, targetWeightKg: target }).pace;
  if (pace.weeklyKg === 0) return { kind: 'maintain', reason: 'goal' };
  const weeks = weeksToGoal(ctx.weightKg, target, pace);
  if (weeks == null) return { kind: 'wrongSide', direction: pace.weeklyKg < 0 ? 'down' : 'up' };

  const months = weeks / WEEKS_PER_MONTH;
  if (months > MAX_MONTHS) {
    const intermediateKg = Math.round((ctx.weightKg + pace.weeklyKg * MAX_MONTHS * WEEKS_PER_MONTH) * 2) / 2;
    return { kind: 'tooFar', intermediateKg, weeklyKg: pace.weeklyKg };
  }
  // a range, because the real pace is measured and recalibrated every month
  const monthsMin = Math.max(1, Math.floor(months * 0.85));
  const monthsMax = Math.max(monthsMin + 1, Math.ceil(months * 1.15));
  const speed: GoalSpeed = months <= 3 ? 'fast' : months <= 6 ? 'medium' : 'slow';
  return { kind: 'reachable', speed, monthsMin, monthsMax: Math.min(monthsMax, MAX_MONTHS), weeklyKg: pace.weeklyKg };
}

/** Where the goal-weight ruler starts: a sensible first step in the goal's direction, not today's weight. */
export function goalWeightStart(answers: Record<string, unknown>): number | null {
  const current = Number(answers.currentWeightKg);
  if (!Number.isFinite(current) || current <= 0) return null;
  const goal = answers.goal;
  const factor = goal === 'loseFat' ? 0.95 : goal === 'gainMuscle' || goal === 'gainStrength' ? 1.03 : 1;
  return Math.round(current * factor * 2) / 2;
}
