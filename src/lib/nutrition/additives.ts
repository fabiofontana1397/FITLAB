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

/** Italian names of the additives most often found, for the score's explanation. Others show their E number only. */
const NAMES: Record<string, string> = {
  e100: 'Curcumina', e101: 'Riboflavina', e120: 'Cocciniglia', e140: 'Clorofille', e141: 'Complessi rameici delle clorofille',
  e102: 'Tartrazina', e104: 'Giallo di chinolina', e110: 'Giallo tramonto', e122: 'Azorubina', e124: 'Ponceau 4R', e129: 'Rosso allura',
  e133: 'Blu brillante', e150a: 'Caramello semplice', e150c: 'Caramello ammoniacale', e150d: 'Caramello solfito-ammoniacale',
  e160a: 'Caroteni', e160b: 'Annatto', e160c: 'Estratto di paprica', e162: 'Rosso di barbabietola', e163: 'Antociani', e171: 'Biossido di titanio',
  e200: 'Acido sorbico', e202: 'Sorbato di potassio', e211: 'Benzoato di sodio', e220: 'Anidride solforosa', e223: 'Metabisolfito di sodio',
  e224: 'Metabisolfito di potassio', e250: 'Nitrito di sodio', e251: 'Nitrato di sodio', e252: 'Nitrato di potassio',
  e260: 'Acido acetico', e270: 'Acido lattico', e290: 'Anidride carbonica', e296: 'Acido malico', e300: 'Acido ascorbico',
  e301: 'Ascorbato di sodio', e306: 'Tocoferoli', e316: 'Eritorbato di sodio', e320: 'BHA', e321: 'BHT', e322: 'Lecitine',
  e330: 'Acido citrico', e331: 'Citrati di sodio', e334: 'Acido tartarico', e338: 'Acido fosforico', e339: 'Fosfati di sodio',
  e340: 'Fosfati di potassio', e341: 'Fosfati di calcio', e385: 'EDTA', e401: 'Alginato di sodio', e406: 'Agar-agar', e407: 'Carragenina',
  e410: 'Farina di semi di carrube', e412: 'Gomma di guar', e414: 'Gomma arabica', e415: 'Gomma di xantano', e418: 'Gomma di gellano',
  e420: 'Sorbitolo', e422: 'Glicerolo', e433: 'Polisorbato 80', e440: 'Pectine', e450: 'Difosfati', e451: 'Trifosfati', e452: 'Polifosfati',
  e460: 'Cellulosa', e466: 'Carbossimetilcellulosa', e471: 'Mono- e digliceridi degli acidi grassi', e472e: 'Esteri dei mono- e digliceridi',
  e500: 'Carbonati di sodio', e501: 'Carbonati di potassio', e503: 'Carbonati di ammonio', e509: 'Cloruro di calcio', e621: 'Glutammato monosodico',
  e627: 'Guanilato disodico', e631: 'Inosinato disodico', e900: 'Dimetilpolisilossano', e901: 'Cera d’api', e903: 'Cera carnauba',
  e950: 'Acesulfame K', e951: 'Aspartame', e952: 'Ciclammati', e954: 'Saccarina', e955: 'Sucralosio', e960: 'Glicosidi steviolici',
  e965: 'Maltitolo', e967: 'Xilitolo', e968: 'Eritritolo', e1422: 'Amido modificato', e1442: 'Amido modificato',
};

/** "E471 · Mono- e digliceridi degli acidi grassi" or just "E1520". */
export function additiveLabel(tag: string): string {
  const code = additiveCode(tag);
  const name = NAMES[code] ?? NAMES[code.replace(/(\d)[a-z]+$/, '$1')];
  return name ? `${code.toUpperCase()} · ${name}` : code.toUpperCase();
}
