/**
 * How risky each food additive is, in four levels like Yuka's: high, moderate, limited, none.
 * Based on the EFSA re-evaluations and the IARC classifications: the azo dyes of the Southampton study
 * (warning label in the EU), nitrites and nitrates, titanium dioxide, BHA / BHT, caramel colours III–IV,
 * aspartame (IARC 2B) as high risk; phosphates, carrageenans, polysorbates, CMC, sulphites, benzoates,
 * aluminium compounds and some sweeteners as moderate. Every additive not listed (citric acid, ascorbic acid,
 * lecithins, pectins, mono- and diglycerides E471…) carries no known risk. FitLab's own classification,
 * not Yuka's list.
 */
export type AdditiveRisk = 'high' | 'moderate' | 'limited' | 'none';

const HIGH = [
  'e102', 'e104', 'e110', 'e122', 'e124', 'e129', 'e150c', 'e150d', 'e171', 'e173', 'e239',
  'e249', 'e250', 'e251', 'e252', 'e319', 'e320', 'e321', 'e924', 'e925', 'e926', 'e951', 'e954',
];
const MODERATE = [
  'e127', 'e131', 'e132', 'e133', 'e142', 'e151', 'e155', 'e180',
  'e210', 'e211', 'e212', 'e213', 'e220', 'e221', 'e222', 'e223', 'e224', 'e226', 'e227', 'e228',
  'e310', 'e311', 'e312', 'e338', 'e339', 'e340', 'e341', 'e343', 'e385', 'e407', 'e407a',
  'e432', 'e433', 'e434', 'e435', 'e436', 'e450', 'e451', 'e452', 'e466', 'e476',
  'e520', 'e521', 'e522', 'e523', 'e541', 'e554', 'e555', 'e556', 'e559', 'e621', 'e622', 'e623', 'e627', 'e631', 'e635',
  'e950', 'e952', 'e955', 'e961', 'e962', 'e1450', 'e1452',
];
const LIMITED = ['e150a', 'e150b', 'e160b', 'e161b', 'e420', 'e421', 'e481', 'e482', 'e491', 'e492', 'e900', 'e953', 'e965', 'e966', 'e967', 'e968', 'e1442'];

const RISK = new Map<string, AdditiveRisk>([
  ...HIGH.map((c) => [c, 'high'] as const),
  ...MODERATE.map((c) => [c, 'moderate'] as const),
  ...LIMITED.map((c) => [c, 'limited'] as const),
]);

/** "en:e150d" or "E150d" → "e150d"; sub-variants (e450i) fall back to their family (e450). */
export function additiveCode(tag: string): string {
  return tag.replace(/^[a-z]{2}:/, '').toLowerCase().trim();
}

export function additiveRisk(tag: string): AdditiveRisk {
  const code = additiveCode(tag);
  return RISK.get(code) ?? RISK.get(code.replace(/(\d)[a-z]+$/, '$1')) ?? 'none';
}
