import { weekEnergy, type SessionLike } from '@/domain/energy';
import { proteinReferenceKg } from '@/domain/targets';
import type { UserContext } from '@/domain/user-context';

import type { DietMonthPlan } from './types';

type Macros = { protein: number; carbs: number; fats: number };

const fmt1 = (n: number) => n.toFixed(1).replace('.', ',');
const round10 = (n: number) => Math.round(n / 10) * 10;
const avg = (xs: number[]) => (xs.length === 0 ? 0 : Math.round(xs.reduce((s, x) => s + x, 0) / xs.length));

/** Why the balance is there, in the words of the goal. */
const PURPOSE: Record<UserContext['goal'], string> = {
  loseFat: 'per perdere grasso preservando la massa muscolare',
  gainMuscle: 'per favorire l’ipertrofia con un accumulo di grasso minimo',
  gainStrength: 'per sostenere carichi pesanti e recupero',
  maintainImprove: 'per migliorare composizione corporea e prestazioni',
  improveEndurance: 'per sostenere volume e qualità degli allenamenti',
  generalHealth: 'per mantenere energia e benessere',
};

/**
 * The month's "Obiettivo", written from the plan's own numbers — never from free text. The balance is the month's
 * calories against the energy model's expenditure for that month's training week; protein in g/kg is the plan's grams
 * over the weight protein is computed on (domain/targets.ts). So the sentence always says what the plan does.
 */
export function dietMonthObjective(
  month: Pick<DietMonthPlan, 'calorieTarget' | 'macroTargetsG' | 'weeklySplit'>,
  ctx: UserContext,
  trainingWeek: (SessionLike | null | undefined)[] | null
): string {
  const expenditure = weekEnergy(ctx, trainingWeek).averageTotal;
  const balance = Math.round(month.calorieTarget - expenditure);
  const purpose = PURPOSE[ctx.goal] ?? PURPOSE.generalHealth;
  const energy =
    balance >= 50
      ? `Surplus di circa ${round10(balance)} kcal al giorno rispetto al dispendio stimato, ${purpose}.`
      : balance <= -50
        ? `Deficit di circa ${round10(-balance)} kcal al giorno rispetto al dispendio stimato, ${purpose}.`
        : `Calorie di mantenimento, ${purpose}.`;

  const days: { isTrainingDay?: boolean; macros: Macros }[] = month.weeklySplit.map((d) => ({ isTrainingDay: d.isTrainingDay, macros: d.macroTargetsG ?? month.macroTargetsG }));
  const proteins = [...new Set(days.map((d) => Math.round(d.macros.protein)))];
  const fats = [...new Set(days.map((d) => Math.round(d.macros.fats)))];
  const protein = proteins.length === 1 ? proteins[0] : Math.round(month.macroTargetsG.protein);
  const perKg = protein / Math.max(1, proteinReferenceKg(ctx));

  const proteinText = `Proteine ${protein} g al giorno (${fmt1(perKg)} g per kg)${proteins.length === 1 ? ', uguali ogni giorno' : ''}`;
  const fatsText = fats.length === 1 ? `grassi ${fats[0]} g` : `grassi circa ${Math.round(month.macroTargetsG.fats)} g`;
  const on = days.filter((d) => d.isTrainingDay).map((d) => d.macros.carbs);
  const off = days.filter((d) => !d.isTrainingDay).map((d) => d.macros.carbs);
  const carbsText =
    on.length > 0 && off.length > 0 && avg(on) !== avg(off)
      ? `i carboidrati salgono nei giorni di allenamento (${avg(on)} g) e scendono in quelli di riposo (${avg(off)} g)`
      : `carboidrati ${Math.round(month.macroTargetsG.carbs)} g`;

  return `${energy} ${proteinText}; ${fatsText}; ${carbsText}.`;
}

/** What a month still to come says instead of numbers: its calories and macros are set by the check-in before it. */
const AHEAD: Record<UserContext['goal'], string> = {
  loseFat: 'Il deficit si adatta ai tuoi progressi',
  gainMuscle: 'Le calorie salgono man mano che il corpo si abitua al surplus',
  gainStrength: 'Le calorie seguono i carichi e i tuoi progressi',
  maintainImprove: 'Le calorie seguono i tuoi progressi',
  improveEndurance: 'Le calorie seguono il volume di allenamento e i tuoi progressi',
  generalHealth: 'Le calorie seguono i tuoi progressi',
};

export function dietMonthAheadObjective(goal: UserContext['goal']): string {
  return `${AHEAD[goal] ?? AHEAD.generalHealth}: calorie e macro di questo mese si definiscono con il check-in di fine mese precedente.`;
}
