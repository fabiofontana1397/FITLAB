/**
 * Nutri-Score, 2023 algorithm (Santé publique France, update of the scientific committee for solid foods),
 * for general foods, cheeses, red meat and the "fats, oils, nuts and seeds" group. Drinks are scored as foods.
 * Open Food Facts computes the same thing for its products: when it gives its own score we use that one, and this
 * runs only for the foods it does not cover (the FitLab catalogue, products without a score).
 */
export type NutriKind = 'general' | 'cheese' | 'red-meat' | 'fats';
export type NutriGrade = 'a' | 'b' | 'c' | 'd' | 'e';

export type NutriInput = {
  kcal: number;
  sugars: number;
  satFat: number;
  fat: number;
  salt: number;
  protein: number;
  fiber: number;
  /** Fruit, vegetables, legumes (and, for fats, nuts and olive / rapeseed / walnut oil), in %. */
  fvl: number;
  kind: NutriKind;
};

const steps = (value: number, thresholds: number[]): number => thresholds.filter((t) => value > t).length;

const ENERGY_KJ = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
const SUGARS = [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51];
const SAT_FAT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SALT = [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4];
const PROTEIN = [2.4, 4.8, 7.2, 9.6, 12, 14, 17];
const FIBER = [3, 4.1, 5.2, 6.3, 7.4];
/** Fats group: energy from saturated fat (kJ) and the saturated share of the fat (%). */
const SAT_ENERGY_KJ = [120, 240, 360, 480, 600, 720, 840, 960, 1080, 1200];
const SAT_RATIO = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64];

const fvlPoints = (fvl: number) => (fvl > 80 ? 5 : fvl > 60 ? 2 : fvl > 40 ? 1 : 0);

export function nutriScorePoints(n: NutriInput): number {
  const fats = n.kind === 'fats';
  const energy = fats ? steps(n.satFat * 37, SAT_ENERGY_KJ) : steps(n.kcal * 4.184, ENERGY_KJ);
  const sat = fats ? steps(n.fat > 0 ? (n.satFat / n.fat) * 100 : 0, SAT_RATIO) : steps(n.satFat, SAT_FAT);
  const negative = energy + steps(n.sugars, SUGARS) + sat + steps(n.salt, SALT);

  let protein = steps(n.protein, PROTEIN);
  if (n.kind === 'red-meat') protein = Math.min(protein, 2);
  const fiber = steps(n.fiber, FIBER);
  const fvl = fvlPoints(n.fvl);
  // Protein only counts for foods that are not too poor already (cheeses always).
  const proteinCounts = n.kind === 'cheese' || negative < (fats ? 7 : 11);
  return negative - (fiber + fvl + (proteinCounts ? protein : 0));
}

export function nutriGrade(points: number, kind: NutriKind): NutriGrade {
  if (kind === 'fats') return points <= -6 ? 'a' : points <= 2 ? 'b' : points <= 10 ? 'c' : points <= 18 ? 'd' : 'e';
  return points <= 0 ? 'a' : points <= 2 ? 'b' : points <= 10 ? 'c' : points <= 18 ? 'd' : 'e';
}
