import type { FoodItem } from '@/lib/mock/food-database';

/**
 * FitLab score: 0–100, how well a food suits a diet (satiety per calorie, protein, fibre, how processed it is).
 * It only uses what every food has (kcal and macros per 100 g, category) plus fibre and the source when known,
 * so the same rule scores the FitLab catalogue and the Open Food Facts products alike.
 *
 * - Protein share of the calories: the more, the better (satiety, muscle) — up to +25.
 * - Energy density (kcal per 100 g, dry pasta / rice counted as cooked): low is filling for few calories.
 * - Fibre per 100 kcal, when known — up to +10.
 * - Category: vegetables, fruit and legumes up; oils and nuts (healthy fats, but dense) slightly up;
 *   empty calories (sugar, honey, jam, sauces) down.
 * - Fatty meats and cheeses (fat over 60% of the calories outside the fats category) down,
 *   packaged products slightly down.
 */
export type FoodScoreLevel = 'ottimo' | 'buono' | 'discreto' | 'limitare';

export type FoodScore = {
  value: number;
  level: FoodScoreLevel;
  label: string;
  /** At most two short reasons, most telling first. */
  reasons: string[];
};

const LEVEL_LABEL: Record<FoodScoreLevel, string> = {
  ottimo: 'Ottimo per la dieta',
  buono: 'Buono per la dieta',
  discreto: 'Con moderazione',
  limitare: 'Da limitare',
};

/** Dry pasta, rice and grains weigh about 2.5 times as much once cooked. */
const DRY_TO_COOKED = 2.5;

const CATEGORY_BONUS: Record<FoodItem['category'], number> = {
  verdura: 15,
  frutta: 10,
  legumi: 10,
  grassi: 10,
  proteine: 0,
  latticini: 0,
  carboidrati: 0,
  altro: 0,
};

/** Words in a food's name that mark it as fried, processed meat or a sweet: less suited to a diet than its macros say. */
const FRIED = ['fritt', 'impanat', 'patatine'];
const PROCESSED_MEAT = ['salame', 'salsicc', 'wurstel', 'würstel', 'pancetta', 'mortadella', 'speck', 'bacon', 'coppa', 'salamino', 'prosciutto', 'bresaola'];
const SWEETS = ['cioccolat', 'nutella', 'biscotti', 'biscotto', 'merendin', 'torta', 'gelato', 'caramell', 'zucchero', 'crostat', 'cornetto', 'brioche'];
/** Whole grains, and the fats a diet keeps (olive oil, nuts): better than their energy density says. */
const WHOLE_GRAINS = ['avena', 'integral', 'farro', 'orzo', 'quinoa', 'grano saraceno'];
const GOOD_FATS = ['olio extravergine', 'olio di oliva', 'olio d’oliva', "olio d'oliva", 'mandorl', 'noci', 'nocciol', 'anacard', 'pistacch', 'arachid', 'avocado', 'semi di'];

export function foodScore(food: FoodItem): FoodScore {
  const kcal = Math.max(food.kcal100, 1);
  const proteinShare = (food.protein100 * 4) / kcal;
  const fatShare = (food.fats100 * 9) / kcal;
  const density = food.basis === 'secco' ? kcal / DRY_TO_COOKED : kcal;
  const fiberPer100kcal = food.fiber100 != null ? (food.fiber100 / kcal) * 100 : null;

  const name = food.name.toLowerCase();
  let score = 45;
  score += Math.min(25, proteinShare * 60);
  // Satiety per calorie: +25 for nearly free foods down to −12 from about 400 kcal / 100 g.
  score += Math.min(25, Math.max(-12, 25 - density * 0.093));

  if (fiberPer100kcal != null) score += Math.min(10, fiberPer100kcal * 2.5);
  score += CATEGORY_BONUS[food.category];
  if (fatShare > 0.6 && food.category !== 'grassi') score -= 8;
  if (food.source === 'openfoodfacts' || food.source === 'fatsecret') score -= 4;
  const fried = FRIED.some((k) => name.includes(k));
  const processedMeat = PROCESSED_MEAT.some((k) => name.includes(k));
  const sweet = SWEETS.some((k) => name.includes(k));
  const wholeGrain = WHOLE_GRAINS.some((k) => name.includes(k));
  const goodFat = GOOD_FATS.some((k) => name.includes(k)) && !SWEETS.some((k) => name.includes(k));
  // Sugar, honey, jam, sauces: calories with little protein or fibre.
  const emptyCalories = food.category === 'altro' && proteinShare < 0.1 && density > 150 && (fiberPer100kcal == null || fiberPer100kcal < 3);
  if (emptyCalories) score -= 15;
  if (wholeGrain) score += 10;
  if (goodFat) score += 8;
  if (fried) score -= 12;
  if (processedMeat) score -= 12;
  if (sweet) score -= 12;

  const value = Math.round(Math.min(99, Math.max(5, score)));
  const level: FoodScoreLevel = value >= 80 ? 'ottimo' : value >= 65 ? 'buono' : value >= 45 ? 'discreto' : 'limitare';

  const reasons: string[] = [];
  if (proteinShare >= 0.3) reasons.push('Ricco di proteine');
  if (fiberPer100kcal != null && fiberPer100kcal >= 3) reasons.push('Ricco di fibre');
  if (density <= 100) reasons.push('Poche calorie');
  if (density > 400) reasons.push('Molto calorico');
  if (fatShare > 0.6 && food.category !== 'grassi') reasons.push('Molti grassi');
  if (wholeGrain) reasons.push('Cereale integrale');
  if (goodFat) reasons.unshift('Grassi buoni');
  if (fried) reasons.unshift('Fritto');
  if (processedMeat) reasons.unshift('Carne lavorata');
  if (sweet) reasons.unshift('Dolce');
  if (emptyCalories) reasons.push('Poco nutriente');

  return { value, level, label: LEVEL_LABEL[level], reasons: reasons.slice(0, 2) };
}
