import type { FoodItem } from '@/lib/mock/food-database';
import { additiveLabel, additiveRisk, type AdditiveRisk } from '@/lib/nutrition/additives';
import { nutriGrade, nutriScorePoints, type NutriGrade, type NutriKind } from '@/lib/nutrition/nutri-score';

/**
 * FitLab score: 0–100, how healthy a food is — built like Yuka's:
 *  - 60 points of nutritional quality, from the Nutri-Score (Open Food Facts' own when it has one, else computed);
 *  - 30 points for the additives: none or risk-free 30, each limited-risk −3, each moderate −10;
 *    one high-risk additive and the food cannot score above 49;
 *  - 10 points if it is organic.
 * Nutri-Score D cannot go above 49 and E above 24 (10–24 by how poor it is), whatever the rest.
 * Levels as Yuka's: 75+ Eccellente, 50+ Buono, 25+ Mediocre, below Scarso.
 *
 * Products from Open Food Facts carry their sugars, saturated fat, salt, additives and labels. The FitLab catalogue
 * (raw and generic foods, no additives) has only kcal, macros and fibre: sugars, saturated fat and salt are
 * estimated from the kind of food (estimateNutrients below).
 */
export type FoodScoreLevel = 'eccellente' | 'buono' | 'mediocre' | 'scarso';

export type FoodScore = {
  value: number;
  level: FoodScoreLevel;
  label: string;
  grade: NutriGrade;
  /** At most two short reasons: the main weakness first, then the main strength. */
  reasons: string[];
  /** Why that score, for the explanation popup. */
  detail: FoodScoreDetail;
};

export type Tone = 'good' | 'ok' | 'bad';
export type ScoreFact = { label: string; value: string; tone: Tone };

export type FoodScoreDetail = {
  /** The three parts and their maximum: 60 nutrition, 30 additives, 10 organic. */
  nutrition: number;
  additives: number;
  organic: number;
  /** Set when a rule held the total down (Nutri-Score D or E, a high-risk additive). */
  cap: string | null;
  /** Weak points (sugars, salt…) and strong ones (fibre, protein…), per 100 g, most telling first. */
  defects: ScoreFact[];
  qualities: ScoreFact[];
  /** null: the product's ingredient list is not known. */
  additiveList: { label: string; risk: AdditiveRisk }[] | null;
  /** The sugars, saturated fat and salt are estimated from the kind of food (FitLab catalogue). */
  estimated: boolean;
  /** The Nutri-Score is Open Food Facts' own. */
  fromOpenFoodFacts: boolean;
};

const fmtG = (n: number) => `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} g`.replace('.', ',');

const LEVEL_LABEL: Record<FoodScoreLevel, string> = {
  eccellente: 'Eccellente',
  buono: 'Buono',
  mediocre: 'Mediocre',
  scarso: 'Scarso',
};

type Nutrients = { sugars: number; satFat: number; salt: number; fiber: number; fvl: number; kind: NutriKind };

const has = (name: string, words: string[]) => words.some((w) => name.includes(w));

const CHEESE = ['formagg', 'parmigiano', 'grana', 'mozzarella', 'ricotta', 'feta', 'stracchino', 'scamorza', 'provola', 'pecorino', 'gorgonzola', 'emmental', 'fontina', 'asiago', 'brie', 'caciotta', 'fiocchi di latte', 'philadelphia', 'mascarpone'];
const RED_MEAT = ['manzo', 'vitello', 'maiale', 'suino', 'lonza', 'agnello', 'capretto', 'cavallo', 'bovino', 'bresaola', 'prosciutto', 'salame', 'salsicc', 'speck', 'pancetta', 'mortadella', 'coppa', 'wurstel', 'würstel', 'bacon', 'roast beef'];
const CURED = ['bresaola', 'prosciutto', 'salame', 'salsicc', 'speck', 'pancetta', 'mortadella', 'coppa', 'wurstel', 'würstel', 'bacon', 'affettat', 'affumicat'];
const FISH = ['salmone', 'tonno', 'merluzzo', 'orata', 'branzino', 'spigola', 'sgombro', 'sardin', 'alici', 'acciugh', 'gamber', 'pesce', 'trota', 'sogliola', 'calamar', 'polpo', 'cozze', 'vongole', 'platessa', 'nasello'];
const NUT_OILS = ['olio extravergine', 'olio di oliva', 'olio d’oliva', "olio d'oliva", 'olio di colza', 'olio di noci', 'mandorl', 'noci', 'nocciol', 'anacard', 'pistacch', 'arachid', 'semi di', 'pinoli'];
const SWEETS = ['cioccolat', 'nutella', 'biscott', 'merendin', 'torta', 'gelato', 'caramell', 'zucchero', 'crostat', 'cornetto', 'brioche', 'miele', 'marmellat', 'confettura', 'sciroppo', 'budino', 'latte condensato', 'crema spalmabile', 'wafer', 'dolce'];

/** Per 100 g, against the thresholds Yuka shows for solid foods (good / moderate / high). */
function nutrientFacts(food: FoodItem, n: Nutrients): { defects: ScoreFact[]; qualities: ScoreFact[] } {
  // weight: how far over (defects) or how strong (qualities), to put the most telling first.
  const facts: (ScoreFact & { weight: number })[] = [];
  const tone = (v: number, good: number, ok: number): Tone => (v <= good ? 'good' : v <= ok ? 'ok' : 'bad');

  facts.push({ label: 'Calorie', value: `${Math.round(food.kcal100)} kcal`, tone: tone(food.kcal100, 160, 360), weight: food.kcal100 / 56 });
  facts.push({ label: 'Zuccheri', value: fmtG(n.sugars), tone: tone(n.sugars, 9, 18), weight: n.sugars / 3.1 });
  if (n.kind === 'fats') {
    const ratio = food.fats100 > 0 ? (n.satFat / food.fats100) * 100 : 0;
    facts.push({ label: 'Grassi saturi', value: `${Math.round(ratio)}% dei grassi`, tone: tone(ratio, 16, 34), weight: ratio / 6.4 });
  } else {
    facts.push({ label: 'Grassi saturi', value: fmtG(n.satFat), tone: tone(n.satFat, 2, 4), weight: n.satFat });
  }
  facts.push({ label: 'Sale', value: fmtG(n.salt), tone: tone(n.salt, 0.46, 0.92), weight: n.salt * 6 });
  if (food.protein100 >= 8) facts.push({ label: 'Proteine', value: fmtG(food.protein100), tone: 'good', weight: 8 });
  if (n.fiber >= 3.5) facts.push({ label: 'Fibre', value: fmtG(n.fiber), tone: 'good', weight: 7 });
  if (n.fvl > 40) facts.push({ label: 'Frutta, verdura, legumi', value: `${Math.round(n.fvl)}%`, tone: 'good', weight: 6 });

  const strip = ({ label, value, tone: t }: ScoreFact): ScoreFact => ({ label, value, tone: t });
  const defects = facts
    .filter((f) => f.tone !== 'good')
    .sort((a, b) => (a.tone === b.tone ? b.weight - a.weight : a.tone === 'bad' ? -1 : 1))
    .map(strip);
  const qualities = facts.filter((f) => f.tone === 'good').map(strip);
  return { defects, qualities };
}

/** Sugars, saturated fat and salt of a catalogue food, from what kind of food it is (typical CREA / USDA shares). */
function estimateNutrients(food: FoodItem): Nutrients {
  const name = food.name.toLowerCase();
  const c = food.carbs100;
  const f = food.fats100;
  const cheese = has(name, CHEESE);
  const cured = has(name, CURED);
  const sweet = has(name, SWEETS) && !name.includes('fette biscottate');
  const nutOil = has(name, NUT_OILS) && !sweet;
  const kind: NutriKind = kindOf(food);

  let sugarShare = 0.05;
  let satShare = 0.3;
  let salt = 0.1;
  let fvl = 0;
  switch (food.category) {
    case 'verdura':
      sugarShare = 0.55; satShare = 0.15; salt = 0.05; fvl = 100;
      break;
    case 'frutta':
      sugarShare = 0.9; satShare = 0.15; salt = 0; fvl = name.includes('succo') ? 0 : 100;
      break;
    case 'legumi':
      sugarShare = 0.1; satShare = 0.15; salt = 0.05; fvl = 100;
      break;
    case 'latticini':
      sugarShare = 0.95; satShare = 0.65;
      salt = cheese ? (has(name, ['parmigiano', 'grana', 'pecorino', 'feta', 'gorgonzola']) ? 1.6 : 0.6) : 0.1;
      break;
    case 'proteine':
      sugarShare = 0.6;
      satShare = has(name, FISH) ? 0.22 : name.includes('uov') || name.includes('albume') ? 0.32 : cheese ? 0.65 : 0.38;
      salt = cured ? 4.5 : cheese ? 0.8 : has(name, ['hamburger', 'polpett', 'impanat']) ? 1 : 0.15;
      if (has(name, ['bevanda di soia', 'bevanda di mandorl', 'tofu', 'seitan', 'tempeh'])) {
        satShare = 0.15;
        salt = 0.1;
      }
      break;
    case 'carboidrati':
      sugarShare = has(name, ['granola', 'muesli', 'cereali da colazione', 'corn flakes', 'barretta']) ? 0.25 : 0.04;
      satShare = 0.2;
      salt = has(name, ['cracker', 'grissin', 'tarall']) ? 1.8 : has(name, ['pane', 'fette biscottate', 'piadina', 'focaccia', 'pizza']) ? 1.2 : has(name, ['gallett']) ? 0.4 : 0.02;
      break;
    case 'grassi':
      sugarShare = 0.3;
      satShare = name.includes('cocco') ? 0.87 : name.includes('burro') && !nutOil ? 0.65 : name.includes('olio') ? 0.15 : name.includes('cioccolat') ? 0.6 : 0.1;
      salt = name.includes('olive') || name.includes('pesto') ? 2 : 0;
      fvl = nutOil || name.includes('avocado') || name.includes('olive') ? 100 : 0;
      break;
    case 'altro':
      sugarShare = 0.5;
      satShare = 0.3;
      salt = 0.5;
      break;
  }
  if (sweet) sugarShare = Math.max(sugarShare, name.includes('cioccolato fondente') ? 0.8 : 0.9);
  if (name.includes('salsa di soia')) salt = 14;
  if (has(name, ['senape', 'ketchup', 'maionese'])) salt = Math.max(salt, 1.8);
  return { sugars: c * sugarShare, satFat: f * satShare, salt, fiber: food.fiber100 ?? 0, fvl, kind };
}

/** Which Nutri-Score table applies: cheeses, the fats / oils / nuts group, red meat, or the general one. */
function kindOf(food: FoodItem): NutriKind {
  const name = food.name.toLowerCase();
  if (has(name, CHEESE)) return 'cheese';
  const fatty = (has(name, NUT_OILS) && !has(name, SWEETS)) || name.includes('olio') || /\bburro\b/.test(name) || name.includes('margarina');
  if (fatty && food.category === 'grassi') return 'fats';
  if (has(name, RED_MEAT)) return 'red-meat';
  return 'general';
}

function nutrients(food: FoodItem): Nutrients {
  const estimate = estimateNutrients(food);
  const known = food.sugars100 != null || food.satFat100 != null || food.salt100 != null;
  if (!known) return estimate;
  return {
    sugars: food.sugars100 ?? estimate.sugars,
    satFat: food.satFat100 ?? estimate.satFat,
    salt: food.salt100 ?? estimate.salt,
    fiber: food.fiber100 ?? 0,
    fvl: food.fvl100 ?? estimate.fvl,
    kind: estimate.kind,
  };
}

/** Nutri-Score points → the 60 points of nutritional quality. */
function nutritionPoints(points: number, kind: NutriKind): number {
  const anchors: [number, number][] =
    kind === 'fats'
      ? [[-15, 60], [-6, 56], [2, 53], [10, 44], [11, 18], [18, 8], [19, 6], [30, 0]]
      : [[-8, 60], [0, 56], [2, 53], [10, 44], [11, 18], [18, 8], [19, 6], [30, 0]];
  if (points <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [x1, y1] = anchors[i];
    if (points <= x1) {
      const [x0, y0] = anchors[i - 1];
      return y0 + ((points - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 0;
}

const GRADES: NutriGrade[] = ['a', 'b', 'c', 'd', 'e'];
/** The nutrition points of each grade, so the score always agrees with the Nutri-Score letter. */
const GRADE_BAND: Record<NutriGrade, [number, number]> = { a: [56, 60], b: [53, 56], c: [44, 53], d: [8, 18], e: [0, 6] };

export function foodScore(food: FoodItem): FoodScore {
  const n = nutrients(food);
  const offGrade = food.nutriscoreGrade && GRADES.includes(food.nutriscoreGrade as NutriGrade) ? (food.nutriscoreGrade as NutriGrade) : null;
  const points =
    offGrade && food.nutriscoreScore != null
      ? food.nutriscoreScore
      : nutriScorePoints({ kcal: food.kcal100, sugars: n.sugars, satFat: n.satFat, fat: food.fats100, salt: n.salt, protein: food.protein100, fiber: n.fiber, fvl: n.fvl, kind: n.kind });
  const grade = offGrade ?? nutriGrade(points, n.kind);
  const [lo, hi] = GRADE_BAND[grade];
  const nutrition = Math.min(hi, Math.max(lo, nutritionPoints(points, n.kind)));

  const risks = (food.additives ?? []).map(additiveRisk);
  const high = risks.filter((r) => r === 'high').length;
  const moderate = risks.filter((r) => r === 'moderate').length;
  const limited = risks.filter((r) => r === 'limited').length;
  const additives = high > 0 ? 0 : Math.max(0, 30 - moderate * 10 - limited * 3);
  const organic = food.organic ? 10 : 0;

  const total = nutrition + additives + organic;
  let value = total;
  let cap: string | null = null;
  if (high > 0 || grade === 'd') value = Math.min(value, 49);
  // E: from 10 to 24, by how far down the E range it is.
  if (grade === 'e') value = Math.min(value, 10 + nutrition * 2.3);
  if (value < total - 0.5) {
    cap =
      grade === 'e'
        ? 'Con Nutri-Score E il punteggio non supera 24.'
        : high > 0
          ? 'Con un additivo ad alto rischio il punteggio non supera 49.'
          : 'Con Nutri-Score D il punteggio non supera 49.';
  }
  value = Math.round(Math.min(100, Math.max(0, value)));
  const level: FoodScoreLevel = value >= 75 ? 'eccellente' : value >= 50 ? 'buono' : value >= 25 ? 'mediocre' : 'scarso';

  const weak: string[] = [];
  if (high > 0) weak.push('Additivi a rischio');
  else if (moderate > 0) weak.push('Additivi da limitare');
  if (n.sugars > 22.5) weak.push('Molti zuccheri');
  if (n.salt > 1.5) weak.push('Molto sale');
  if (n.kind !== 'fats' && n.satFat > 5) weak.push('Molti grassi saturi');
  const strong: string[] = [];
  if (food.organic) strong.push('Biologico');
  if (food.protein100 >= 12) strong.push('Ricco di proteine');
  if (n.fiber >= 6) strong.push('Ricco di fibre');
  if (n.kind === 'fats' && n.fvl > 80) strong.push('Grassi buoni');
  // Only when the additives are known: the catalogue's plain foods, or a product whose ingredient list was read.
  const additivesKnown = food.additives != null || food.source == null || food.source === 'fitlab';
  if (additivesKnown && high === 0 && moderate === 0 && limited === 0) strong.push('Senza additivi a rischio');
  const reasons = [...weak.slice(0, 1), ...strong.slice(0, 1), ...weak.slice(1), ...strong.slice(1)].slice(0, 2);

  const facts = nutrientFacts(food, n);
  const detail: FoodScoreDetail = {
    nutrition: Math.round(nutrition),
    additives,
    organic,
    cap,
    defects: facts.defects,
    qualities: facts.qualities,
    additiveList: additivesKnown ? (food.additives ?? []).map((t) => ({ label: additiveLabel(t), risk: additiveRisk(t) })) : null,
    estimated: food.sugars100 == null && food.satFat100 == null && food.salt100 == null,
    fromOpenFoodFacts: !!offGrade && food.nutriscoreScore != null,
  };

  return { value, level, label: LEVEL_LABEL[level], grade, reasons, detail };
}
