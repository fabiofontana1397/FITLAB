import { FITLAB_FOODS, type FitLabFood } from '@/lib/planning/fitlab/data/foods.generated';

export type FoodItem = {
  id: string;
  name: string;
  category: 'proteine' | 'carboidrati' | 'grassi' | 'verdura' | 'frutta' | 'latticini' | 'legumi' | 'altro';
  kcal100: number;
  protein100: number;
  carbs100: number;
  fats100: number;
  defaultPortionG: number;
  /** Fit Lab catalog foods: fibre per 100 g and how the grams are weighed (dry / raw). */
  fiber100?: number;
  basis?: 'secco' | 'crudo';
  /** Packaged products from Open Food Facts (search / barcode): the brand, the scanned EAN and where it comes from. */
  brand?: string | null;
  barcode?: string | null;
  /** Front-of-pack photo of an Open Food Facts product (remote URL). */
  imageUrl?: string | null;
  source?: 'fitlab' | 'openfoodfacts' | 'fatsecret' | 'photo';
  /** Open Food Facts products, for the FitLab score (lib/nutrition/food-score.ts): per 100 g sugars, saturated fat, salt,
   *  fruit / vegetables / nuts %, their Nutri-Score (points and letter), additives (tags like "en:e471") and organic label. */
  sugars100?: number | null;
  satFat100?: number | null;
  salt100?: number | null;
  fvl100?: number | null;
  nutriscoreScore?: number | null;
  nutriscoreGrade?: string | null;
  additives?: string[] | null;
  organic?: boolean | null;
};

const LEGACY_FOODS: FoodItem[] = [
  // Proteine
  { id: 'chicken-breast', name: 'Petto di pollo', category: 'proteine', kcal100: 165, protein100: 31, carbs100: 0, fats100: 3.6, defaultPortionG: 150 },
  { id: 'turkey-breast', name: 'Petto di tacchino', category: 'proteine', kcal100: 135, protein100: 29, carbs100: 0, fats100: 1.5, defaultPortionG: 150 },
  { id: 'beef-lean', name: 'Manzo magro', category: 'proteine', kcal100: 187, protein100: 27, carbs100: 0, fats100: 8, defaultPortionG: 150 },
  { id: 'salmon', name: 'Salmone', category: 'proteine', kcal100: 208, protein100: 20, carbs100: 0, fats100: 13, defaultPortionG: 150 },
  { id: 'tuna-canned', name: 'Tonno al naturale', category: 'proteine', kcal100: 116, protein100: 26, carbs100: 0, fats100: 1, defaultPortionG: 80 },
  { id: 'eggs', name: 'Uova intere', category: 'proteine', kcal100: 155, protein100: 13, carbs100: 1.1, fats100: 11, defaultPortionG: 100 },
  { id: 'egg-whites', name: 'Albume d’uovo', category: 'proteine', kcal100: 52, protein100: 11, carbs100: 0.7, fats100: 0.2, defaultPortionG: 100 },
  { id: 'greek-yogurt', name: 'Yogurt greco', category: 'proteine', kcal100: 97, protein100: 9, carbs100: 3.6, fats100: 5, defaultPortionG: 170 },
  { id: 'whey-protein', name: 'Proteine whey (polvere)', category: 'proteine', kcal100: 380, protein100: 75, carbs100: 8, fats100: 6, defaultPortionG: 30 },
  { id: 'tofu', name: 'Tofu', category: 'proteine', kcal100: 76, protein100: 8, carbs100: 1.9, fats100: 4.8, defaultPortionG: 100 },
  { id: 'cottage-cheese', name: 'Fiocchi di latte', category: 'proteine', kcal100: 98, protein100: 11, carbs100: 3.4, fats100: 4.3, defaultPortionG: 150 },
  { id: 'prosciutto-crudo', name: 'Prosciutto crudo', category: 'proteine', kcal100: 268, protein100: 25, carbs100: 0.3, fats100: 18, defaultPortionG: 50 },
  { id: 'bresaola', name: 'Bresaola', category: 'proteine', kcal100: 151, protein100: 32, carbs100: 0.5, fats100: 2.6, defaultPortionG: 80 },

  // Pollo, tacchino e altro pollame
  { id: 'chicken-thigh', name: 'Coscia di pollo (arrosto)', category: 'proteine', kcal100: 179, protein100: 24.8, carbs100: 0, fats100: 8.2, defaultPortionG: 130 },
  { id: 'chicken-thigh-raw', name: 'Coscia di pollo con pelle (cruda)', category: 'proteine', kcal100: 221, protein100: 16.5, carbs100: 0.3, fats100: 16.6, defaultPortionG: 150 },
  { id: 'chicken-thigh-skin', name: 'Coscia di pollo con pelle (arrosto)', category: 'proteine', kcal100: 232, protein100: 23.3, carbs100: 0, fats100: 14.7, defaultPortionG: 130 },
  { id: 'chicken-thigh-fried', name: 'Coscia di pollo (fritta)', category: 'proteine', kcal100: 218, protein100: 28.2, carbs100: 1.2, fats100: 10.3, defaultPortionG: 130 },
  { id: 'chicken-drumstick', name: 'Fuso di pollo (cotto)', category: 'proteine', kcal100: 156, protein100: 23.9, carbs100: 0, fats100: 6.0, defaultPortionG: 100 },
  { id: 'chicken-drumstick-raw', name: 'Fuso di pollo con pelle (crudo)', category: 'proteine', kcal100: 161, protein100: 18.1, carbs100: 0.1, fats100: 9.2, defaultPortionG: 120 },
  { id: 'chicken-drumstick-skin', name: 'Fuso di pollo con pelle (arrosto)', category: 'proteine', kcal100: 191, protein100: 23.4, carbs100: 0, fats100: 10.2, defaultPortionG: 100 },
  { id: 'chicken-drumstick-fried', name: 'Fuso di pollo (fritto)', category: 'proteine', kcal100: 195, protein100: 28.6, carbs100: 0, fats100: 8.1, defaultPortionG: 100 },
  { id: 'chicken-wing', name: 'Ali di pollo (arrosto)', category: 'proteine', kcal100: 203, protein100: 30.5, carbs100: 0, fats100: 8.1, defaultPortionG: 80 },
  { id: 'chicken-wing-raw', name: 'Ali di pollo (crude)', category: 'proteine', kcal100: 126, protein100: 22, carbs100: 0, fats100: 3.5, defaultPortionG: 100 },
  { id: 'chicken-breast-fried', name: 'Petto di pollo (fritto)', category: 'proteine', kcal100: 187, protein100: 33.4, carbs100: 0.5, fats100: 4.7, defaultPortionG: 150 },
  { id: 'chicken-liver', name: 'Fegato di pollo (cotto)', category: 'proteine', kcal100: 167, protein100: 24.5, carbs100: 0.9, fats100: 6.5, defaultPortionG: 100 },
  { id: 'chicken-liver-raw', name: 'Fegato di pollo (crudo)', category: 'proteine', kcal100: 119, protein100: 16.9, carbs100: 0.7, fats100: 4.8, defaultPortionG: 100 },
  { id: 'turkey-thigh', name: 'Coscia di tacchino (arrosto)', category: 'proteine', kcal100: 159, protein100: 25.1, carbs100: 0.5, fats100: 6.3, defaultPortionG: 150 },
  { id: 'turkey-thigh-raw', name: 'Coscia di tacchino (cruda)', category: 'proteine', kcal100: 116, protein100: 20.6, carbs100: 0, fats100: 3.7, defaultPortionG: 150 },
  { id: 'turkey-drumstick', name: 'Fuso di tacchino (arrosto)', category: 'proteine', kcal100: 173, protein100: 28.6, carbs100: 0, fats100: 6.5, defaultPortionG: 150 },
  { id: 'turkey-drumstick-raw', name: 'Fuso di tacchino (crudo)', category: 'proteine', kcal100: 118, protein100: 20.5, carbs100: 0, fats100: 4.0, defaultPortionG: 150 },
  { id: 'turkey-drumstick-smoked', name: 'Fuso di tacchino affumicato', category: 'proteine', kcal100: 200, protein100: 27.9, carbs100: 0, fats100: 9.8, defaultPortionG: 100 },
  { id: 'turkey-leg-skin', name: 'Coscia di tacchino con pelle (arrosto)', category: 'proteine', kcal100: 208, protein100: 27.9, carbs100: 0, fats100: 9.8, defaultPortionG: 150 },
  { id: 'turkey-ground', name: 'Tacchino macinato (cotto)', category: 'proteine', kcal100: 207, protein100: 25.9, carbs100: 0, fats100: 11.4, defaultPortionG: 150 },
  { id: 'turkey-ground-raw', name: 'Tacchino macinato (crudo)', category: 'proteine', kcal100: 150, protein100: 18.7, carbs100: 0, fats100: 8.3, defaultPortionG: 150 },
  { id: 'turkey-breast-smoked', name: 'Fesa di tacchino affumicata', category: 'proteine', kcal100: 95, protein100: 20.9, carbs100: 1.3, fats100: 0.7, defaultPortionG: 50 },
  { id: 'turkey-ham-deli', name: 'Fesa di tacchino (affettata)', category: 'proteine', kcal100: 134, protein100: 19.6, carbs100: 0.9, fats100: 5.8, defaultPortionG: 50 },
  { id: 'duck-breast', name: 'Petto d’anatra (senza pelle, alla griglia)', category: 'proteine', kcal100: 140, protein100: 27.6, carbs100: 0, fats100: 2.5, defaultPortionG: 150 },
  { id: 'duck-breast-raw', name: 'Petto d’anatra (crudo)', category: 'proteine', kcal100: 123, protein100: 19.8, carbs100: 0, fats100: 4.3, defaultPortionG: 150 },
  { id: 'quail', name: 'Quaglia (cotta)', category: 'proteine', kcal100: 227, protein100: 25.1, carbs100: 0, fats100: 14.1, defaultPortionG: 120 },
  { id: 'quail-breast-raw', name: 'Petto di quaglia (crudo)', category: 'proteine', kcal100: 123, protein100: 22.6, carbs100: 0, fats100: 3.0, defaultPortionG: 80 },
  { id: 'guinea-fowl', name: 'Faraona (cruda)', category: 'proteine', kcal100: 158, protein100: 23.4, carbs100: 0, fats100: 6.5, defaultPortionG: 150 },

  // Manzo
  { id: 'beef-fillet', name: 'Filetto di manzo (alla griglia)', category: 'proteine', kcal100: 200, protein100: 29, carbs100: 0, fats100: 8.4, defaultPortionG: 150 },
  { id: 'beef-fillet-raw', name: 'Filetto di manzo (crudo)', category: 'proteine', kcal100: 148, protein100: 22.1, carbs100: 0, fats100: 5.9, defaultPortionG: 150 },
  { id: 'beef-sirloin', name: 'Controfiletto di manzo (alla griglia)', category: 'proteine', kcal100: 183, protein100: 30.6, carbs100: 0, fats100: 5.8, defaultPortionG: 150 },
  { id: 'beef-ribeye', name: 'Costata di manzo (alla griglia)', category: 'proteine', kcal100: 205, protein100: 28.9, carbs100: 0, fats100: 9.0, defaultPortionG: 200 },
  { id: 'beef-tbone', name: 'Bistecca alla fiorentina (T-bone, alla griglia)', category: 'proteine', kcal100: 212, protein100: 27.9, carbs100: 0, fats100: 10.4, defaultPortionG: 200 },
  { id: 'beef-ground-lean', name: 'Macinato di manzo magro (cotto)', category: 'proteine', kcal100: 174, protein100: 26.3, carbs100: 0, fats100: 6.8, defaultPortionG: 150 },
  { id: 'beef-ground-lean-raw', name: 'Macinato di manzo magro (crudo)', category: 'proteine', kcal100: 137, protein100: 21.4, carbs100: 0, fats100: 5.0, defaultPortionG: 150 },
  { id: 'beef-ground', name: 'Macinato di manzo (cotto)', category: 'proteine', kcal100: 250, protein100: 25.9, carbs100: 0, fats100: 15.4, defaultPortionG: 150 },
  { id: 'beef-roast-shoulder', name: 'Arrosto di manzo (spalla)', category: 'proteine', kcal100: 183, protein100: 26.6, carbs100: 0, fats100: 8.5, defaultPortionG: 150 },
  { id: 'beef-shoulder-braised', name: 'Spalla di manzo (brasata)', category: 'proteine', kcal100: 302, protein100: 30.1, carbs100: 0, fats100: 19.2, defaultPortionG: 150 },
  { id: 'beef-round-roast', name: 'Girello di manzo (arrosto)', category: 'proteine', kcal100: 169, protein100: 29.7, carbs100: 0, fats100: 4.7, defaultPortionG: 150 },
  { id: 'beef-bottom-round-braised', name: 'Noce di manzo (brasata)', category: 'proteine', kcal100: 254, protein100: 32.8, carbs100: 0, fats100: 12.6, defaultPortionG: 150 },
  { id: 'beef-top-round', name: 'Fesa di manzo (alla griglia)', category: 'proteine', kcal100: 224, protein100: 30.7, carbs100: 0, fats100: 10.3, defaultPortionG: 150 },
  { id: 'beef-top-round-raw', name: 'Fesa di manzo (cruda)', category: 'proteine', kcal100: 164, protein100: 22.2, carbs100: 0, fats100: 7.7, defaultPortionG: 150 },
  { id: 'beef-flank', name: 'Bavetta di manzo (alla griglia)', category: 'proteine', kcal100: 194, protein100: 27.8, carbs100: 0, fats100: 8.3, defaultPortionG: 150 },
  { id: 'beef-shortribs', name: 'Costine di manzo (in umido)', category: 'proteine', kcal100: 295, protein100: 30.8, carbs100: 0, fats100: 18.1, defaultPortionG: 200 },
  { id: 'beef-brisket-raw', name: 'Punta di petto di manzo (cruda)', category: 'proteine', kcal100: 157, protein100: 20.7, carbs100: 0.6, fats100: 7.4, defaultPortionG: 150 },
  { id: 'beef-brisket-braised', name: 'Manzo da bollito (brasato)', category: 'proteine', kcal100: 331, protein100: 25.8, carbs100: 0, fats100: 24.5, defaultPortionG: 150 },
  { id: 'beef-stew-cut', name: 'Manzo (spezzatino, cotto)', category: 'proteine', kcal100: 210, protein100: 27.6, carbs100: 0, fats100: 10.2, defaultPortionG: 150 },
  { id: 'beef-stew-cut-raw', name: 'Manzo (per spezzatino, crudo)', category: 'proteine', kcal100: 156, protein100: 20.2, carbs100: 0, fats100: 7.7, defaultPortionG: 150 },

  // Maiale
  { id: 'pork-loin', name: 'Lonza di maiale (arrosto)', category: 'proteine', kcal100: 209, protein100: 28.6, carbs100: 0, fats100: 9.6, defaultPortionG: 150 },
  { id: 'pork-loin-raw', name: 'Lonza di maiale (cruda)', category: 'proteine', kcal100: 143, protein100: 21.4, carbs100: 0, fats100: 5.7, defaultPortionG: 150 },
  { id: 'pork-chop', name: 'Braciola di maiale (alla griglia)', category: 'proteine', kcal100: 180, protein100: 26.8, carbs100: 0, fats100: 7.3, defaultPortionG: 150 },
  { id: 'pork-chop-raw', name: 'Braciola di maiale (cruda)', category: 'proteine', kcal100: 127, protein100: 22, carbs100: 0, fats100: 3.7, defaultPortionG: 150 },
  { id: 'pork-cutlet', name: 'Cotoletta di maiale (alla griglia)', category: 'proteine', kcal100: 196, protein100: 26.6, carbs100: 0, fats100: 9.1, defaultPortionG: 150 },
  { id: 'pork-cutlet-raw', name: 'Cotoletta di maiale (cruda)', category: 'proteine', kcal100: 155, protein100: 21.6, carbs100: 0, fats100: 6.9, defaultPortionG: 150 },
  { id: 'pork-tenderloin', name: 'Filetto di maiale (arrosto)', category: 'proteine', kcal100: 147, protein100: 26, carbs100: 0, fats100: 4.0, defaultPortionG: 150 },
  { id: 'prosciutto-cotto', name: 'Prosciutto cotto', category: 'proteine', kcal100: 106, protein100: 16.7, carbs100: 0.3, fats100: 3.7, defaultPortionG: 50 },
  { id: 'pork-ribs', name: 'Costine di maiale (in umido)', category: 'proteine', kcal100: 247, protein100: 27.7, carbs100: 0, fats100: 14.3, defaultPortionG: 200 },
  { id: 'pork-spareribs', name: 'Puntine di maiale (brasate)', category: 'proteine', kcal100: 397, protein100: 29.1, carbs100: 0, fats100: 30.3, defaultPortionG: 200 },
  { id: 'pork-sirloin-chop', name: 'Lombata di maiale (in umido)', category: 'proteine', kcal100: 234, protein100: 28.8, carbs100: 0, fats100: 12.3, defaultPortionG: 150 },
  { id: 'pork-shoulder', name: 'Spalla di maiale (arrosto)', category: 'proteine', kcal100: 228, protein100: 26.7, carbs100: 0, fats100: 12.6, defaultPortionG: 150 },
  { id: 'pork-capocollo', name: 'Capocollo di maiale (alla griglia)', category: 'proteine', kcal100: 231, protein100: 23.7, carbs100: 0, fats100: 14.4, defaultPortionG: 150 },

  // Agnello e vitello
  { id: 'lamb-leg', name: 'Agnello (coscia, arrosto)', category: 'proteine', kcal100: 180, protein100: 28.2, carbs100: 0, fats100: 6.7, defaultPortionG: 150 },
  { id: 'lamb-leg-raw', name: 'Agnello (coscia, cruda)', category: 'proteine', kcal100: 125, protein100: 20.5, carbs100: 0, fats100: 4.2, defaultPortionG: 150 },
  { id: 'lamb-loin-chop', name: 'Lombatina di agnello (alla griglia)', category: 'proteine', kcal100: 216, protein100: 30, carbs100: 0, fats100: 9.7, defaultPortionG: 150 },
  { id: 'lamb-rib-chop', name: 'Costolette di agnello (al forno)', category: 'proteine', kcal100: 232, protein100: 26.2, carbs100: 0, fats100: 13.3, defaultPortionG: 150 },
  { id: 'lamb-shank', name: 'Stinco di agnello (in umido)', category: 'proteine', kcal100: 187, protein100: 31, carbs100: 0, fats100: 6.0, defaultPortionG: 250 },
  { id: 'veal-cutlet', name: 'Cotoletta di vitello (alla griglia)', category: 'proteine', kcal100: 151, protein100: 31.9, carbs100: 0, fats100: 2.6, defaultPortionG: 150 },
  { id: 'veal-cutlet-raw', name: 'Cotoletta di vitello (cruda)', category: 'proteine', kcal100: 107, protein100: 22.1, carbs100: 0, fats100: 2.1, defaultPortionG: 150 },
  { id: 'veal-chop', name: 'Braciola di vitello (alla griglia)', category: 'proteine', kcal100: 159, protein100: 29.8, carbs100: 0.1, fats100: 4.4, defaultPortionG: 150 },
  { id: 'veal-shoulder-chop', name: 'Costoletta di vitello (alla griglia)', category: 'proteine', kcal100: 199, protein100: 25.7, carbs100: 0.2, fats100: 10.6, defaultPortionG: 150 },
  { id: 'veal-osso-buco', name: 'Ossobuco di vitello (in umido)', category: 'proteine', kcal100: 191, protein100: 31.5, carbs100: 0, fats100: 6.2, defaultPortionG: 250 },
  { id: 'veal-osso-buco-raw', name: 'Ossobuco di vitello (crudo)', category: 'proteine', kcal100: 113, protein100: 19.2, carbs100: 0, fats100: 3.5, defaultPortionG: 250 },
  { id: 'veal-roast', name: 'Arrosto di vitello (girello)', category: 'proteine', kcal100: 160, protein100: 27.7, carbs100: 0, fats100: 4.7, defaultPortionG: 150 },
  { id: 'veal-shoulder', name: 'Spalla di vitello (in umido)', category: 'proteine', kcal100: 225, protein100: 31.3, carbs100: 0, fats100: 10.1, defaultPortionG: 150 },
  { id: 'veal-stew', name: 'Vitello (spezzatino, cotto)', category: 'proteine', kcal100: 198, protein100: 32.7, carbs100: 0, fats100: 6.5, defaultPortionG: 150 },

  // Coniglio
  { id: 'rabbit', name: 'Coniglio (arrosto)', category: 'proteine', kcal100: 197, protein100: 29.1, carbs100: 0, fats100: 8.1, defaultPortionG: 150 },
  { id: 'rabbit-stew', name: 'Coniglio (in umido)', category: 'proteine', kcal100: 206, protein100: 30.4, carbs100: 0, fats100: 8.4, defaultPortionG: 150 },

  // Pesce e frutti di mare
  { id: 'cod-raw', name: 'Merluzzo (crudo)', category: 'proteine', kcal100: 82, protein100: 17.8, carbs100: 0, fats100: 0.7, defaultPortionG: 150 },
  { id: 'cod', name: 'Merluzzo (cotto)', category: 'proteine', kcal100: 105, protein100: 22.8, carbs100: 0, fats100: 0.9, defaultPortionG: 150 },
  { id: 'cod-dried-salted', name: 'Baccalà (essiccato e salato)', category: 'proteine', kcal100: 290, protein100: 62.8, carbs100: 0, fats100: 2.4, defaultPortionG: 80 },
  { id: 'sea-bass-raw', name: 'Branzino (crudo)', category: 'proteine', kcal100: 97, protein100: 17.7, carbs100: 0, fats100: 2.3, defaultPortionG: 150 },
  { id: 'sea-bass', name: 'Branzino (cotto)', category: 'proteine', kcal100: 124, protein100: 22.7, carbs100: 0, fats100: 3.0, defaultPortionG: 150 },
  { id: 'trout-raw', name: 'Trota (cruda)', category: 'proteine', kcal100: 141, protein100: 19.9, carbs100: 0, fats100: 6.2, defaultPortionG: 150 },
  { id: 'trout', name: 'Trota (cotta)', category: 'proteine', kcal100: 168, protein100: 23.8, carbs100: 0, fats100: 7.4, defaultPortionG: 150 },
  { id: 'mackerel-raw', name: 'Sgombro (crudo)', category: 'proteine', kcal100: 205, protein100: 18.6, carbs100: 0, fats100: 13.9, defaultPortionG: 120 },
  { id: 'mackerel', name: 'Sgombro (cotto)', category: 'proteine', kcal100: 262, protein100: 23.8, carbs100: 0, fats100: 17.8, defaultPortionG: 120 },
  { id: 'swordfish-raw', name: 'Pesce spada (crudo)', category: 'proteine', kcal100: 144, protein100: 19.7, carbs100: 0, fats100: 6.7, defaultPortionG: 150 },
  { id: 'swordfish', name: 'Pesce spada (cotto)', category: 'proteine', kcal100: 172, protein100: 23.4, carbs100: 0, fats100: 7.9, defaultPortionG: 150 },
  { id: 'anchovy-raw', name: 'Acciughe (fresche)', category: 'proteine', kcal100: 131, protein100: 20.4, carbs100: 0, fats100: 4.8, defaultPortionG: 100 },
  { id: 'anchovy-canned', name: 'Acciughe sott’olio', category: 'proteine', kcal100: 210, protein100: 28.9, carbs100: 0, fats100: 9.7, defaultPortionG: 30 },
  { id: 'sardine-oil', name: 'Sardine sott’olio', category: 'proteine', kcal100: 208, protein100: 24.6, carbs100: 0, fats100: 11.4, defaultPortionG: 100 },
  { id: 'sardine-tomato', name: 'Sardine al pomodoro (in scatola)', category: 'proteine', kcal100: 185, protein100: 20.9, carbs100: 0.5, fats100: 10.4, defaultPortionG: 100 },
  { id: 'shrimp-raw', name: 'Gamberi (crudi)', category: 'proteine', kcal100: 85, protein100: 20.1, carbs100: 0, fats100: 0.5, defaultPortionG: 150 },
  { id: 'shrimp', name: 'Gamberi (cotti)', category: 'proteine', kcal100: 99, protein100: 24, carbs100: 0.2, fats100: 0.3, defaultPortionG: 150 },
  { id: 'mussels-raw', name: 'Cozze (crude)', category: 'proteine', kcal100: 86, protein100: 11.9, carbs100: 3.7, fats100: 2.2, defaultPortionG: 200 },
  { id: 'mussels', name: 'Cozze (cotte)', category: 'proteine', kcal100: 172, protein100: 23.8, carbs100: 7.4, fats100: 4.5, defaultPortionG: 200 },
  { id: 'clams-raw', name: 'Vongole (crude)', category: 'proteine', kcal100: 86, protein100: 14.7, carbs100: 3.6, fats100: 1.0, defaultPortionG: 200 },
  { id: 'clams', name: 'Vongole (cotte)', category: 'proteine', kcal100: 148, protein100: 25.6, carbs100: 5.1, fats100: 2.0, defaultPortionG: 200 },
  { id: 'octopus-raw', name: 'Polpo (crudo)', category: 'proteine', kcal100: 82, protein100: 14.9, carbs100: 2.2, fats100: 1.0, defaultPortionG: 150 },
  { id: 'octopus', name: 'Polpo (cotto)', category: 'proteine', kcal100: 164, protein100: 29.8, carbs100: 4.4, fats100: 2.1, defaultPortionG: 150 },
  { id: 'squid-raw', name: 'Calamari (crudi)', category: 'proteine', kcal100: 92, protein100: 15.6, carbs100: 3.1, fats100: 1.4, defaultPortionG: 150 },
  { id: 'squid-fried', name: 'Calamari (fritti)', category: 'proteine', kcal100: 175, protein100: 17.9, carbs100: 7.8, fats100: 7.5, defaultPortionG: 150 },
  { id: 'tuna-fresh-raw', name: 'Tonno fresco (crudo)', category: 'proteine', kcal100: 109, protein100: 24.4, carbs100: 0, fats100: 0.5, defaultPortionG: 150 },
  { id: 'tuna-fresh', name: 'Tonno fresco (alla griglia)', category: 'proteine', kcal100: 130, protein100: 29.2, carbs100: 0, fats100: 0.6, defaultPortionG: 150 },
  { id: 'tuna-oil', name: 'Tonno sott’olio (sgocciolato)', category: 'proteine', kcal100: 198, protein100: 29.1, carbs100: 0, fats100: 8.2, defaultPortionG: 80 },
  { id: 'salmon-cooked', name: 'Salmone (alla griglia)', category: 'proteine', kcal100: 206, protein100: 22.1, carbs100: 0, fats100: 12.4, defaultPortionG: 150 },
  { id: 'salmon-wild-raw', name: 'Salmone selvaggio (crudo)', category: 'proteine', kcal100: 142, protein100: 19.8, carbs100: 0, fats100: 6.3, defaultPortionG: 150 },
  { id: 'salmon-smoked', name: 'Salmone affumicato', category: 'proteine', kcal100: 117, protein100: 18.3, carbs100: 0, fats100: 4.3, defaultPortionG: 80 },
  { id: 'salmon-canned', name: 'Salmone in scatola (sgocciolato)', category: 'proteine', kcal100: 167, protein100: 23.6, carbs100: 0, fats100: 7.4, defaultPortionG: 100 },

  // Uova (altro pollame)
  { id: 'quail-egg', name: 'Uovo di quaglia', category: 'proteine', kcal100: 158, protein100: 13, carbs100: 0.4, fats100: 11.1, defaultPortionG: 40 },

  // Carboidrati
  { id: 'rice-basmati', name: 'Riso basmati (cotto)', category: 'carboidrati', kcal100: 121, protein100: 2.7, carbs100: 25, fats100: 0.4, defaultPortionG: 200 },
  { id: 'pasta', name: 'Pasta (cotta)', category: 'carboidrati', kcal100: 158, protein100: 5.8, carbs100: 31, fats100: 0.9, defaultPortionG: 200 },
  { id: 'oats', name: 'Fiocchi d’avena', category: 'carboidrati', kcal100: 389, protein100: 17, carbs100: 66, fats100: 7, defaultPortionG: 60 },
  { id: 'bread-wholegrain', name: 'Pane integrale', category: 'carboidrati', kcal100: 247, protein100: 13, carbs100: 41, fats100: 3.4, defaultPortionG: 60 },
  { id: 'potato', name: 'Patate (bollite)', category: 'carboidrati', kcal100: 87, protein100: 1.9, carbs100: 20, fats100: 0.1, defaultPortionG: 250 },
  { id: 'sweet-potato', name: 'Patate dolci', category: 'carboidrati', kcal100: 86, protein100: 1.6, carbs100: 20, fats100: 0.1, defaultPortionG: 250 },
  { id: 'quinoa', name: 'Quinoa (cotta)', category: 'carboidrati', kcal100: 120, protein100: 4.4, carbs100: 21, fats100: 1.9, defaultPortionG: 180 },
  { id: 'rice-cakes', name: 'Gallette di riso', category: 'carboidrati', kcal100: 387, protein100: 8.2, carbs100: 81, fats100: 2.8, defaultPortionG: 20 },
  { id: 'puffed-rice', name: 'Riso soffiato', category: 'carboidrati', kcal100: 380, protein100: 7, carbs100: 84, fats100: 1, defaultPortionG: 40 },
  { id: 'couscous', name: 'Couscous (cotto)', category: 'carboidrati', kcal100: 112, protein100: 3.8, carbs100: 23, fats100: 0.2, defaultPortionG: 180 },
  { id: 'bread-white', name: 'Pane bianco', category: 'carboidrati', kcal100: 265, protein100: 9, carbs100: 49, fats100: 3.2, defaultPortionG: 60 },
  { id: 'pizza-margherita', name: 'Pizza margherita', category: 'carboidrati', kcal100: 266, protein100: 11, carbs100: 33, fats100: 10, defaultPortionG: 250 },
  { id: 'focaccia', name: 'Focaccia', category: 'carboidrati', kcal100: 290, protein100: 7, carbs100: 45, fats100: 9, defaultPortionG: 100 },
  { id: 'barley-cooked', name: 'Orzo perlato (cotto)', category: 'carboidrati', kcal100: 123, protein100: 2.3, carbs100: 28.2, fats100: 0.4, defaultPortionG: 200 },
  { id: 'farro-cooked', name: 'Farro (cotto)', category: 'carboidrati', kcal100: 127, protein100: 5.5, carbs100: 26.4, fats100: 0.9, defaultPortionG: 200 },
  { id: 'bulgur-cooked', name: 'Bulgur (cotto)', category: 'carboidrati', kcal100: 83, protein100: 3.1, carbs100: 18.6, fats100: 0.2, defaultPortionG: 180 },
  { id: 'rice-brown-cooked', name: 'Riso integrale (cotto)', category: 'carboidrati', kcal100: 123, protein100: 2.7, carbs100: 25.6, fats100: 1.0, defaultPortionG: 200 },
  { id: 'rice-wild-cooked', name: 'Riso selvatico (cotto)', category: 'carboidrati', kcal100: 101, protein100: 4.0, carbs100: 21.3, fats100: 0.3, defaultPortionG: 180 },
  { id: 'rice-parboiled-cooked', name: 'Riso parboiled (cotto)', category: 'carboidrati', kcal100: 123, protein100: 2.9, carbs100: 26.0, fats100: 0.4, defaultPortionG: 200 },
  { id: 'rice-white-cooked', name: 'Riso bianco (cotto)', category: 'carboidrati', kcal100: 130, protein100: 2.7, carbs100: 28.2, fats100: 0.3, defaultPortionG: 200 },
  { id: 'rice-glutinous-cooked', name: 'Riso glutinoso (cotto)', category: 'carboidrati', kcal100: 97, protein100: 2.0, carbs100: 21.1, fats100: 0.2, defaultPortionG: 180 },
  { id: 'rice-noodles-cooked', name: 'Noodles di riso (cotti)', category: 'carboidrati', kcal100: 108, protein100: 1.8, carbs100: 24.0, fats100: 0.2, defaultPortionG: 200 },
  { id: 'buckwheat-cooked', name: 'Grano saraceno (cotto)', category: 'carboidrati', kcal100: 92, protein100: 3.4, carbs100: 19.9, fats100: 0.6, defaultPortionG: 180 },
  { id: 'millet-cooked', name: 'Miglio (cotto)', category: 'carboidrati', kcal100: 119, protein100: 3.5, carbs100: 23.7, fats100: 1.0, defaultPortionG: 180 },
  { id: 'amaranth-cooked', name: 'Amaranto (cotto)', category: 'carboidrati', kcal100: 102, protein100: 3.8, carbs100: 18.7, fats100: 1.6, defaultPortionG: 180 },
  { id: 'teff-cooked', name: 'Teff (cotto)', category: 'carboidrati', kcal100: 101, protein100: 3.9, carbs100: 19.9, fats100: 0.7, defaultPortionG: 180 },
  { id: 'corn-cooked', name: 'Mais (cotto)', category: 'carboidrati', kcal100: 96, protein100: 3.4, carbs100: 21.0, fats100: 1.5, defaultPortionG: 150 },
  { id: 'corn-canned', name: 'Mais in scatola (sgocciolato)', category: 'carboidrati', kcal100: 67, protein100: 2.3, carbs100: 14.3, fats100: 1.2, defaultPortionG: 150 },
  { id: 'polenta-cooked', name: 'Polenta (cotta)', category: 'carboidrati', kcal100: 65, protein100: 1.2, carbs100: 13.9, fats100: 0.4, defaultPortionG: 250 },
  { id: 'potato-baked', name: 'Patate al forno', category: 'carboidrati', kcal100: 93, protein100: 2.5, carbs100: 21.2, fats100: 0.1, defaultPortionG: 200 },
  { id: 'potato-roasted', name: 'Patate arrosto', category: 'carboidrati', kcal100: 127, protein100: 2.2, carbs100: 26.2, fats100: 1.8, defaultPortionG: 200 },
  { id: 'bread-rye', name: 'Pane di segale', category: 'carboidrati', kcal100: 259, protein100: 8.5, carbs100: 48.3, fats100: 3.3, defaultPortionG: 60 },
  { id: 'bread-multigrain', name: 'Pane multicereali', category: 'carboidrati', kcal100: 265, protein100: 13.4, carbs100: 43.3, fats100: 4.2, defaultPortionG: 60 },
  { id: 'pasta-wholewheat', name: 'Pasta integrale (cotta)', category: 'carboidrati', kcal100: 149, protein100: 6.0, carbs100: 30.1, fats100: 1.7, defaultPortionG: 200 },
  { id: 'fette-biscottate', name: 'Fette biscottate', category: 'carboidrati', kcal100: 407, protein100: 13.5, carbs100: 72.3, fats100: 7.2, defaultPortionG: 30 },
  { id: 'crackers-salted', name: 'Cracker salati', category: 'carboidrati', kcal100: 418, protein100: 9.5, carbs100: 74.0, fats100: 8.6, defaultPortionG: 25 },
  { id: 'crackers-wholewheat', name: 'Cracker integrali', category: 'carboidrati', kcal100: 427, protein100: 10.6, carbs100: 69.6, fats100: 14.1, defaultPortionG: 25 },
  { id: 'crispbread-rye', name: 'Crackers di segale (croccanti)', category: 'carboidrati', kcal100: 366, protein100: 7.9, carbs100: 82.2, fats100: 1.3, defaultPortionG: 20 },
  { id: 'chestnuts-boiled', name: 'Castagne (bollite)', category: 'carboidrati', kcal100: 131, protein100: 2.0, carbs100: 27.8, fats100: 1.4, defaultPortionG: 150 },
  { id: 'chestnuts-roasted', name: 'Castagne (arrostite)', category: 'carboidrati', kcal100: 245, protein100: 3.2, carbs100: 53.0, fats100: 2.2, defaultPortionG: 100 },

  // Grassi
  { id: 'olive-oil', name: 'Olio EVO', category: 'grassi', kcal100: 884, protein100: 0, carbs100: 0, fats100: 100, defaultPortionG: 10 },
  { id: 'almonds', name: 'Mandorle', category: 'grassi', kcal100: 579, protein100: 21, carbs100: 22, fats100: 50, defaultPortionG: 30 },
  { id: 'walnuts', name: 'Noci', category: 'grassi', kcal100: 654, protein100: 15, carbs100: 14, fats100: 65, defaultPortionG: 30 },
  { id: 'peanut-butter', name: 'Burro di arachidi', category: 'grassi', kcal100: 588, protein100: 25, carbs100: 20, fats100: 50, defaultPortionG: 20 },
  { id: 'avocado', name: 'Avocado', category: 'grassi', kcal100: 160, protein100: 2, carbs100: 8.5, fats100: 15, defaultPortionG: 100 },
  { id: 'hazelnuts', name: 'Nocciole', category: 'grassi', kcal100: 628, protein100: 15.0, carbs100: 16.7, fats100: 60.8, defaultPortionG: 30 },
  { id: 'pistachios', name: 'Pistacchi', category: 'grassi', kcal100: 560, protein100: 20.2, carbs100: 27.2, fats100: 45.3, defaultPortionG: 30 },
  { id: 'cashews', name: 'Anacardi', category: 'grassi', kcal100: 553, protein100: 18.2, carbs100: 30.2, fats100: 43.8, defaultPortionG: 30 },
  { id: 'pine-nuts', name: 'Pinoli', category: 'grassi', kcal100: 673, protein100: 13.7, carbs100: 13.1, fats100: 68.4, defaultPortionG: 15 },
  { id: 'macadamia', name: 'Noci macadamia', category: 'grassi', kcal100: 718, protein100: 7.9, carbs100: 13.8, fats100: 75.8, defaultPortionG: 30 },
  { id: 'brazil-nuts', name: 'Noci del Brasile', category: 'grassi', kcal100: 659, protein100: 14.3, carbs100: 11.7, fats100: 67.1, defaultPortionG: 30 },
  { id: 'pecans', name: 'Noci pecan', category: 'grassi', kcal100: 691, protein100: 9.2, carbs100: 13.9, fats100: 72.0, defaultPortionG: 30 },
  { id: 'peanuts-raw', name: 'Arachidi', category: 'grassi', kcal100: 567, protein100: 25.8, carbs100: 16.1, fats100: 49.2, defaultPortionG: 30 },
  { id: 'sunflower-seeds', name: 'Semi di girasole', category: 'grassi', kcal100: 584, protein100: 20.8, carbs100: 20.0, fats100: 51.5, defaultPortionG: 20 },
  { id: 'pumpkin-seeds', name: 'Semi di zucca', category: 'grassi', kcal100: 559, protein100: 30.2, carbs100: 10.7, fats100: 49.0, defaultPortionG: 20 },
  { id: 'chia-seeds', name: 'Semi di chia', category: 'grassi', kcal100: 486, protein100: 16.5, carbs100: 42.1, fats100: 30.7, defaultPortionG: 15 },
  { id: 'flaxseed', name: 'Semi di lino', category: 'grassi', kcal100: 534, protein100: 18.3, carbs100: 28.9, fats100: 42.2, defaultPortionG: 15 },
  { id: 'sesame-seeds', name: 'Semi di sesamo', category: 'grassi', kcal100: 573, protein100: 17.7, carbs100: 23.4, fats100: 49.7, defaultPortionG: 15 },
  { id: 'hemp-seeds', name: 'Semi di canapa', category: 'grassi', kcal100: 553, protein100: 31.6, carbs100: 8.7, fats100: 48.8, defaultPortionG: 15 },
  { id: 'tahini', name: 'Tahina (crema di sesamo)', category: 'grassi', kcal100: 595, protein100: 17.0, carbs100: 21.2, fats100: 53.8, defaultPortionG: 20 },
  { id: 'cashew-butter', name: 'Burro di anacardi', category: 'grassi', kcal100: 587, protein100: 17.6, carbs100: 27.6, fats100: 49.4, defaultPortionG: 20 },
  { id: 'coconut-oil', name: 'Olio di cocco', category: 'grassi', kcal100: 833, protein100: 0.0, carbs100: 0.8, fats100: 99.1, defaultPortionG: 10 },
  { id: 'sunflower-oil', name: 'Olio di semi di girasole', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'sesame-oil', name: 'Olio di sesamo', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'hazelnut-oil', name: 'Olio di nocciola', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'canola-oil', name: 'Olio di semi di colza', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'walnut-oil', name: 'Olio di noci', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'flaxseed-oil', name: 'Olio di semi di lino', category: 'grassi', kcal100: 884, protein100: 0.1, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'peanut-oil', name: 'Olio di arachidi', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'avocado-oil', name: 'Olio di avocado', category: 'grassi', kcal100: 884, protein100: 0.0, carbs100: 0.0, fats100: 100.0, defaultPortionG: 10 },
  { id: 'olives-black', name: 'Olive nere', category: 'grassi', kcal100: 116, protein100: 0.8, carbs100: 6.0, fats100: 10.9, defaultPortionG: 30 },
  { id: 'olives-green', name: 'Olive verdi', category: 'grassi', kcal100: 145, protein100: 1.0, carbs100: 3.8, fats100: 15.3, defaultPortionG: 30 },
  { id: 'coconut-meat', name: 'Cocco fresco', category: 'grassi', kcal100: 354, protein100: 3.3, carbs100: 15.2, fats100: 33.5, defaultPortionG: 30 },
  { id: 'coconut-dried', name: 'Cocco essiccato', category: 'grassi', kcal100: 660, protein100: 6.9, carbs100: 23.6, fats100: 64.5, defaultPortionG: 20 },
  { id: 'butter', name: 'Burro', category: 'grassi', kcal100: 717, protein100: 0.9, carbs100: 0.1, fats100: 81.1, defaultPortionG: 10 },

  // Verdura
  { id: 'broccoli', name: 'Broccoli', category: 'verdura', kcal100: 34, protein100: 2.8, carbs100: 7, fats100: 0.4, defaultPortionG: 200 },
  { id: 'spinach', name: 'Spinaci', category: 'verdura', kcal100: 23, protein100: 2.9, carbs100: 3.6, fats100: 0.4, defaultPortionG: 150 },
  { id: 'tomato', name: 'Pomodoro', category: 'verdura', kcal100: 18, protein100: 0.9, carbs100: 3.9, fats100: 0.2, defaultPortionG: 150 },
  { id: 'lettuce', name: 'Lattuga', category: 'verdura', kcal100: 15, protein100: 1.4, carbs100: 2.9, fats100: 0.2, defaultPortionG: 100 },
  { id: 'zucchini', name: 'Zucchine', category: 'verdura', kcal100: 17, protein100: 1.2, carbs100: 3.1, fats100: 0.3, defaultPortionG: 200 },
  { id: 'carrot', name: 'Carote', category: 'verdura', kcal100: 41, protein100: 0.9, carbs100: 10, fats100: 0.2, defaultPortionG: 100 },
  { id: 'green-beans', name: 'Fagiolini', category: 'verdura', kcal100: 31, protein100: 1.8, carbs100: 7, fats100: 0.1, defaultPortionG: 150 },
  { id: 'mixed-salad', name: 'Insalata mista', category: 'verdura', kcal100: 20, protein100: 1.5, carbs100: 3.5, fats100: 0.3, defaultPortionG: 100 },
  { id: 'artichoke', name: 'Carciofi (cotti)', category: 'verdura', kcal100: 53, protein100: 2.9, carbs100: 12, fats100: 0.3, defaultPortionG: 150 },
  { id: 'asparagus', name: 'Asparagi', category: 'verdura', kcal100: 20, protein100: 2.2, carbs100: 3.9, fats100: 0.1, defaultPortionG: 150 },
  { id: 'eggplant', name: 'Melanzane', category: 'verdura', kcal100: 25, protein100: 1, carbs100: 5.9, fats100: 0.2, defaultPortionG: 200 },
  { id: 'bell-pepper-red', name: 'Peperone rosso', category: 'verdura', kcal100: 26, protein100: 1, carbs100: 6, fats100: 0.3, defaultPortionG: 150 },
  { id: 'bell-pepper-yellow', name: 'Peperone giallo', category: 'verdura', kcal100: 27, protein100: 1, carbs100: 6.3, fats100: 0.2, defaultPortionG: 150 },
  { id: 'bell-pepper-green', name: 'Peperone verde', category: 'verdura', kcal100: 20, protein100: 0.9, carbs100: 4.6, fats100: 0.2, defaultPortionG: 150 },
  { id: 'cauliflower', name: 'Cavolfiore (cotto)', category: 'verdura', kcal100: 23, protein100: 1.8, carbs100: 4.1, fats100: 0.5, defaultPortionG: 200 },
  { id: 'cabbage-white', name: 'Cavolo cappuccio', category: 'verdura', kcal100: 25, protein100: 1.3, carbs100: 5.8, fats100: 0.1, defaultPortionG: 150 },
  { id: 'cabbage-red', name: 'Cavolo rosso', category: 'verdura', kcal100: 31, protein100: 1.4, carbs100: 7.4, fats100: 0.2, defaultPortionG: 150 },
  { id: 'cabbage-savoy', name: 'Verza', category: 'verdura', kcal100: 27, protein100: 2, carbs100: 6.1, fats100: 0.1, defaultPortionG: 150 },
  { id: 'brussels-sprouts', name: 'Cavoletti di Bruxelles', category: 'verdura', kcal100: 43, protein100: 3.4, carbs100: 9, fats100: 0.3, defaultPortionG: 150 },
  { id: 'onion', name: 'Cipolla', category: 'verdura', kcal100: 40, protein100: 1.1, carbs100: 9.3, fats100: 0.1, defaultPortionG: 100 },
  { id: 'garlic', name: 'Aglio', category: 'verdura', kcal100: 143, protein100: 6.6, carbs100: 28.2, fats100: 0.4, defaultPortionG: 10 },
  { id: 'leek', name: 'Porro', category: 'verdura', kcal100: 61, protein100: 1.5, carbs100: 14.2, fats100: 0.3, defaultPortionG: 100 },
  { id: 'fennel', name: 'Finocchio', category: 'verdura', kcal100: 31, protein100: 1.2, carbs100: 7.3, fats100: 0.2, defaultPortionG: 200 },
  { id: 'radicchio', name: 'Radicchio', category: 'verdura', kcal100: 23, protein100: 1.4, carbs100: 4.5, fats100: 0.3, defaultPortionG: 100 },
  { id: 'mushroom-champignon', name: 'Funghi champignon', category: 'verdura', kcal100: 22, protein100: 3.1, carbs100: 3.3, fats100: 0.3, defaultPortionG: 150 },
  { id: 'mushroom-portobello', name: 'Funghi portobello', category: 'verdura', kcal100: 22, protein100: 2.1, carbs100: 3.9, fats100: 0.4, defaultPortionG: 150 },
  { id: 'mushroom-shiitake', name: 'Funghi shiitake', category: 'verdura', kcal100: 34, protein100: 2.2, carbs100: 6.8, fats100: 0.5, defaultPortionG: 100 },
  { id: 'mushroom-oyster', name: 'Funghi cardoncelli', category: 'verdura', kcal100: 33, protein100: 3.3, carbs100: 6.1, fats100: 0.4, defaultPortionG: 150 },
  { id: 'pumpkin', name: 'Zucca', category: 'verdura', kcal100: 26, protein100: 1, carbs100: 6.5, fats100: 0.1, defaultPortionG: 200 },
  { id: 'cucumber', name: 'Cetriolo', category: 'verdura', kcal100: 15, protein100: 0.7, carbs100: 3.6, fats100: 0.1, defaultPortionG: 150 },
  { id: 'celery', name: 'Sedano', category: 'verdura', kcal100: 14, protein100: 0.7, carbs100: 3, fats100: 0.2, defaultPortionG: 100 },
  { id: 'beet', name: 'Barbabietola', category: 'verdura', kcal100: 43, protein100: 1.6, carbs100: 9.6, fats100: 0.2, defaultPortionG: 150 },
  { id: 'corn', name: 'Mais (chicchi)', category: 'verdura', kcal100: 86, protein100: 3.3, carbs100: 18.7, fats100: 1.4, defaultPortionG: 100 },
  { id: 'peas-fresh', name: 'Piselli freschi', category: 'verdura', kcal100: 81, protein100: 5.4, carbs100: 14.4, fats100: 0.4, defaultPortionG: 100 },
  { id: 'cherry-tomato', name: 'Pomodorini', category: 'verdura', kcal100: 27, protein100: 0.8, carbs100: 5.5, fats100: 0.6, defaultPortionG: 150 },
  { id: 'sun-dried-tomato', name: 'Pomodori secchi', category: 'verdura', kcal100: 258, protein100: 14.1, carbs100: 55.8, fats100: 3, defaultPortionG: 30 },
  { id: 'radish', name: 'Ravanelli', category: 'verdura', kcal100: 16, protein100: 0.7, carbs100: 3.4, fats100: 0.1, defaultPortionG: 100 },
  { id: 'swiss-chard', name: 'Bietola', category: 'verdura', kcal100: 19, protein100: 1.8, carbs100: 3.7, fats100: 0.2, defaultPortionG: 150 },
  { id: 'arugula', name: 'Rucola', category: 'verdura', kcal100: 25, protein100: 2.6, carbs100: 3.7, fats100: 0.7, defaultPortionG: 50 },
  { id: 'endive', name: 'Indivia', category: 'verdura', kcal100: 17, protein100: 1.3, carbs100: 3.4, fats100: 0.2, defaultPortionG: 100 },
  { id: 'belgian-endive', name: 'Indivia belga', category: 'verdura', kcal100: 17, protein100: 0.9, carbs100: 4, fats100: 0.1, defaultPortionG: 100 },
  { id: 'kale', name: 'Cavolo nero', category: 'verdura', kcal100: 35, protein100: 2.9, carbs100: 4.4, fats100: 1.5, defaultPortionG: 100 },
  { id: 'shallot', name: 'Scalogno', category: 'verdura', kcal100: 72, protein100: 2.5, carbs100: 16.8, fats100: 0.1, defaultPortionG: 30 },
  { id: 'spring-onion', name: 'Cipollotto', category: 'verdura', kcal100: 32, protein100: 1.8, carbs100: 7.3, fats100: 0.2, defaultPortionG: 50 },
  { id: 'broad-beans', name: 'Fave fresche (cotte)', category: 'verdura', kcal100: 62, protein100: 4.8, carbs100: 10.1, fats100: 0.5, defaultPortionG: 150 },
  { id: 'turnip-greens', name: 'Cime di rapa (cotte)', category: 'verdura', kcal100: 25, protein100: 3.8, carbs100: 3.1, fats100: 0.5, defaultPortionG: 200 },
  { id: 'turnip', name: 'Rapa', category: 'verdura', kcal100: 28, protein100: 0.9, carbs100: 6.4, fats100: 0.1, defaultPortionG: 150 },
  { id: 'hot-chili-pepper', name: 'Peperoncino piccante', category: 'verdura', kcal100: 40, protein100: 1.9, carbs100: 8.8, fats100: 0.4, defaultPortionG: 20 },
  { id: 'snow-peas', name: 'Taccole', category: 'verdura', kcal100: 42, protein100: 2.8, carbs100: 7.6, fats100: 0.2, defaultPortionG: 100 },
  { id: 'jerusalem-artichoke', name: 'Topinambur', category: 'verdura', kcal100: 73, protein100: 2, carbs100: 17.4, fats100: 0, defaultPortionG: 150 },

  // Frutta
  { id: 'banana', name: 'Banana', category: 'frutta', kcal100: 89, protein100: 1.1, carbs100: 23, fats100: 0.3, defaultPortionG: 120 },
  { id: 'apple', name: 'Mela', category: 'frutta', kcal100: 52, protein100: 0.3, carbs100: 14, fats100: 0.2, defaultPortionG: 150 },
  { id: 'orange', name: 'Arancia', category: 'frutta', kcal100: 47, protein100: 0.9, carbs100: 12, fats100: 0.1, defaultPortionG: 150 },
  { id: 'blueberries', name: 'Mirtilli', category: 'frutta', kcal100: 57, protein100: 0.7, carbs100: 14, fats100: 0.3, defaultPortionG: 100 },
  { id: 'strawberries', name: 'Fragole', category: 'frutta', kcal100: 32, protein100: 0.7, carbs100: 7.7, fats100: 0.3, defaultPortionG: 150 },
  { id: 'kiwi', name: 'Kiwi', category: 'frutta', kcal100: 61, protein100: 1.1, carbs100: 15, fats100: 0.5, defaultPortionG: 100 },
  { id: 'pineapple', name: 'Ananas', category: 'frutta', kcal100: 50, protein100: 0.5, carbs100: 13, fats100: 0.1, defaultPortionG: 150 },
  { id: 'grapes', name: 'Uva', category: 'frutta', kcal100: 69, protein100: 0.7, carbs100: 18, fats100: 0.2, defaultPortionG: 100 },
  { id: 'peach', name: 'Pesca', category: 'frutta', kcal100: 39, protein100: 0.9, carbs100: 9.5, fats100: 0.3, defaultPortionG: 130 },
  { id: 'pear', name: 'Pera', category: 'frutta', kcal100: 57, protein100: 0.4, carbs100: 15.2, fats100: 0.1, defaultPortionG: 150 },
  { id: 'apricot', name: 'Albicocca', category: 'frutta', kcal100: 48, protein100: 1.4, carbs100: 11.1, fats100: 0.4, defaultPortionG: 120 },
  { id: 'cherries', name: 'Ciliegie', category: 'frutta', kcal100: 63, protein100: 1.1, carbs100: 16, fats100: 0.2, defaultPortionG: 100 },
  { id: 'plum', name: 'Susina', category: 'frutta', kcal100: 46, protein100: 0.7, carbs100: 11.4, fats100: 0.3, defaultPortionG: 120 },
  { id: 'watermelon', name: 'Anguria', category: 'frutta', kcal100: 30, protein100: 0.6, carbs100: 7.6, fats100: 0.2, defaultPortionG: 200 },
  { id: 'melon', name: 'Melone', category: 'frutta', kcal100: 34, protein100: 0.8, carbs100: 8.2, fats100: 0.2, defaultPortionG: 200 },
  { id: 'honeydew-melon', name: 'Melone verde', category: 'frutta', kcal100: 36, protein100: 0.5, carbs100: 9.1, fats100: 0.1, defaultPortionG: 200 },
  { id: 'fig', name: 'Fichi', category: 'frutta', kcal100: 74, protein100: 0.8, carbs100: 19.2, fats100: 0.3, defaultPortionG: 100 },
  { id: 'dried-figs', name: 'Fichi secchi', category: 'frutta', kcal100: 249, protein100: 3.3, carbs100: 63.9, fats100: 0.9, defaultPortionG: 30 },
  { id: 'pomegranate', name: 'Melograno', category: 'frutta', kcal100: 83, protein100: 1.7, carbs100: 18.7, fats100: 1.2, defaultPortionG: 150 },
  { id: 'mango', name: 'Mango', category: 'frutta', kcal100: 60, protein100: 0.8, carbs100: 15, fats100: 0.4, defaultPortionG: 150 },
  { id: 'papaya', name: 'Papaya', category: 'frutta', kcal100: 43, protein100: 0.5, carbs100: 10.8, fats100: 0.3, defaultPortionG: 150 },
  { id: 'lemon', name: 'Limone', category: 'frutta', kcal100: 29, protein100: 1.1, carbs100: 9.3, fats100: 0.3, defaultPortionG: 100 },
  { id: 'grapefruit', name: 'Pompelmo', category: 'frutta', kcal100: 32, protein100: 0.6, carbs100: 8.1, fats100: 0.1, defaultPortionG: 150 },
  { id: 'tangerine', name: 'Mandarino', category: 'frutta', kcal100: 47, protein100: 0.9, carbs100: 12, fats100: 0.2, defaultPortionG: 100 },
  { id: 'raspberries', name: 'Lamponi', category: 'frutta', kcal100: 52, protein100: 1.2, carbs100: 11.9, fats100: 0.7, defaultPortionG: 125 },
  { id: 'blackberries', name: 'More', category: 'frutta', kcal100: 43, protein100: 1.4, carbs100: 9.6, fats100: 0.5, defaultPortionG: 125 },
  { id: 'persimmon', name: 'Cachi', category: 'frutta', kcal100: 70, protein100: 0.6, carbs100: 18.6, fats100: 0.2, defaultPortionG: 150 },
  { id: 'dates', name: 'Datteri', category: 'frutta', kcal100: 277, protein100: 1.8, carbs100: 75, fats100: 0.2, defaultPortionG: 40 },
  { id: 'prunes', name: 'Prugne secche', category: 'frutta', kcal100: 240, protein100: 2.2, carbs100: 63.9, fats100: 0.4, defaultPortionG: 40 },
  { id: 'raisins', name: 'Uvetta', category: 'frutta', kcal100: 301, protein100: 3.3, carbs100: 80, fats100: 0.2, defaultPortionG: 30 },
  { id: 'dried-apricots', name: 'Albicocche secche', category: 'frutta', kcal100: 241, protein100: 3.4, carbs100: 62.6, fats100: 0.5, defaultPortionG: 30 },
  { id: 'nectarine', name: 'Pesca noce', category: 'frutta', kcal100: 39, protein100: 1.1, carbs100: 9.2, fats100: 0.3, defaultPortionG: 130 },
  { id: 'prickly-pear', name: 'Fico d’India', category: 'frutta', kcal100: 41, protein100: 0.7, carbs100: 9.6, fats100: 0.5, defaultPortionG: 150 },
  { id: 'quince', name: 'Mela cotogna', category: 'frutta', kcal100: 57, protein100: 0.4, carbs100: 15.3, fats100: 0.1, defaultPortionG: 150 },
  { id: 'loquat', name: 'Nespola', category: 'frutta', kcal100: 47, protein100: 0.4, carbs100: 12.1, fats100: 0.2, defaultPortionG: 100 },
  { id: 'mulberries', name: 'Gelsi', category: 'frutta', kcal100: 43, protein100: 1.4, carbs100: 9.8, fats100: 0.4, defaultPortionG: 100 },
  { id: 'redcurrants', name: 'Ribes', category: 'frutta', kcal100: 56, protein100: 1.4, carbs100: 13.8, fats100: 0.2, defaultPortionG: 100 },
  { id: 'gooseberries', name: 'Uva spina', category: 'frutta', kcal100: 44, protein100: 0.9, carbs100: 10.2, fats100: 0.6, defaultPortionG: 100 },
  { id: 'cranberries', name: 'Mirtilli rossi', category: 'frutta', kcal100: 46, protein100: 0.5, carbs100: 12, fats100: 0.1, defaultPortionG: 100 },
  { id: 'sour-cherries', name: 'Amarene', category: 'frutta', kcal100: 50, protein100: 1, carbs100: 12.2, fats100: 0.3, defaultPortionG: 100 },

  // Latticini
  { id: 'milk-semi', name: 'Latte parzialmente scremato', category: 'latticini', kcal100: 46, protein100: 3.3, carbs100: 4.9, fats100: 1.6, defaultPortionG: 200 },
  { id: 'mozzarella', name: 'Mozzarella', category: 'latticini', kcal100: 253, protein100: 18, carbs100: 2.2, fats100: 19, defaultPortionG: 100 },
  { id: 'parmesan', name: 'Parmigiano Reggiano', category: 'latticini', kcal100: 392, protein100: 33, carbs100: 0, fats100: 28, defaultPortionG: 20 },
  { id: 'ricotta', name: 'Ricotta', category: 'latticini', kcal100: 146, protein100: 8.8, carbs100: 3, fats100: 11, defaultPortionG: 100 },
  { id: 'skyr', name: 'Skyr', category: 'latticini', kcal100: 63, protein100: 11, carbs100: 4, fats100: 0.2, defaultPortionG: 170 },
  { id: 'gorgonzola', name: 'Gorgonzola', category: 'latticini', kcal100: 353, protein100: 21.4, carbs100: 2.3, fats100: 28.7, defaultPortionG: 30 },
  { id: 'pecorino-romano', name: 'Pecorino romano', category: 'latticini', kcal100: 387, protein100: 31.8, carbs100: 3.6, fats100: 26.9, defaultPortionG: 30 },
  { id: 'feta', name: 'Feta', category: 'latticini', kcal100: 265, protein100: 14.2, carbs100: 3.9, fats100: 21.5, defaultPortionG: 50 },
  { id: 'cheddar', name: 'Cheddar', category: 'latticini', kcal100: 408, protein100: 23.3, carbs100: 2.4, fats100: 34, defaultPortionG: 30 },
  { id: 'brie', name: 'Brie', category: 'latticini', kcal100: 334, protein100: 20.8, carbs100: 0.5, fats100: 27.7, defaultPortionG: 30 },
  { id: 'provolone', name: 'Provolone', category: 'latticini', kcal100: 351, protein100: 25.6, carbs100: 2.1, fats100: 26.6, defaultPortionG: 30 },
  { id: 'gouda', name: 'Formaggio Gouda', category: 'latticini', kcal100: 356, protein100: 24.9, carbs100: 2.2, fats100: 27.4, defaultPortionG: 30 },
  { id: 'caprino', name: 'Caprino fresco', category: 'latticini', kcal100: 264, protein100: 18.5, carbs100: 0, fats100: 21.1, defaultPortionG: 50 },
  { id: 'caprino-stagionato', name: 'Caprino stagionato', category: 'latticini', kcal100: 452, protein100: 30.5, carbs100: 2.2, fats100: 35.6, defaultPortionG: 30 },
  { id: 'cream-cheese', name: 'Formaggio cremoso spalmabile', category: 'latticini', kcal100: 350, protein100: 6.2, carbs100: 5.5, fats100: 34.4, defaultPortionG: 30 },
  { id: 'camembert', name: 'Camembert', category: 'latticini', kcal100: 300, protein100: 19.8, carbs100: 0.5, fats100: 24.3, defaultPortionG: 30 },
  { id: 'swiss', name: 'Formaggio svizzero', category: 'latticini', kcal100: 393, protein100: 27, carbs100: 1.4, fats100: 31, defaultPortionG: 30 },
  { id: 'fontina', name: 'Fontina', category: 'latticini', kcal100: 389, protein100: 25.6, carbs100: 1.6, fats100: 31.1, defaultPortionG: 30 },
  { id: 'groviera', name: 'Groviera', category: 'latticini', kcal100: 413, protein100: 29.8, carbs100: 0.4, fats100: 32.3, defaultPortionG: 30 },
  { id: 'edam', name: 'Formaggio Edam', category: 'latticini', kcal100: 357, protein100: 25, carbs100: 1.4, fats100: 28.6, defaultPortionG: 30 },
  { id: 'roquefort', name: 'Roquefort', category: 'latticini', kcal100: 369, protein100: 21.5, carbs100: 2, fats100: 30.6, defaultPortionG: 30 },
  { id: 'fior-di-latte', name: 'Fior di latte', category: 'latticini', kcal100: 299, protein100: 22.2, carbs100: 2.4, fats100: 22.1, defaultPortionG: 100 },
  { id: 'mozzarella-light', name: 'Mozzarella light', category: 'latticini', kcal100: 298, protein100: 23.7, carbs100: 4.4, fats100: 20.4, defaultPortionG: 100 },
  { id: 'ricotta-magra', name: 'Ricotta magra', category: 'latticini', kcal100: 138, protein100: 11.4, carbs100: 5.1, fats100: 7.9, defaultPortionG: 100 },
  { id: 'milk-whole', name: 'Latte intero', category: 'latticini', kcal100: 60, protein100: 3.3, carbs100: 4.6, fats100: 3.2, defaultPortionG: 200 },
  { id: 'milk-skim', name: 'Latte scremato', category: 'latticini', kcal100: 34, protein100: 3.4, carbs100: 4.9, fats100: 0.1, defaultPortionG: 200 },
  { id: 'milk-goat', name: 'Latte di capra', category: 'latticini', kcal100: 69, protein100: 3.6, carbs100: 4.5, fats100: 4.1, defaultPortionG: 200 },
  { id: 'milk-sheep', name: 'Latte di pecora', category: 'latticini', kcal100: 108, protein100: 6, carbs100: 5.4, fats100: 7, defaultPortionG: 200 },
  { id: 'milk-buffalo', name: 'Latte di bufala', category: 'latticini', kcal100: 97, protein100: 3.8, carbs100: 5.2, fats100: 6.9, defaultPortionG: 200 },
  { id: 'milk-powder', name: 'Latte in polvere', category: 'latticini', kcal100: 496, protein100: 26.3, carbs100: 38.4, fats100: 26.7, defaultPortionG: 30 },
  { id: 'yogurt-whole', name: 'Yogurt intero', category: 'latticini', kcal100: 61, protein100: 3.5, carbs100: 4.7, fats100: 3.3, defaultPortionG: 170 },
  { id: 'yogurt-magro', name: 'Yogurt magro', category: 'latticini', kcal100: 56, protein100: 5.7, carbs100: 7.7, fats100: 0.2, defaultPortionG: 170 },
  { id: 'kefir', name: 'Kefir', category: 'latticini', kcal100: 43, protein100: 3.8, carbs100: 4.8, fats100: 1, defaultPortionG: 200 },
  { id: 'panna', name: 'Panna da cucina', category: 'latticini', kcal100: 340, protein100: 2.8, carbs100: 2.8, fats100: 36.1, defaultPortionG: 50 },

  // Legumi
  { id: 'chickpeas', name: 'Ceci (cotti)', category: 'legumi', kcal100: 164, protein100: 8.9, carbs100: 27, fats100: 2.6, defaultPortionG: 150 },
  { id: 'lentils', name: 'Lenticchie (cotte)', category: 'legumi', kcal100: 116, protein100: 9, carbs100: 20, fats100: 0.4, defaultPortionG: 150 },
  { id: 'black-beans', name: 'Fagioli neri (cotti)', category: 'legumi', kcal100: 132, protein100: 8.9, carbs100: 24, fats100: 0.5, defaultPortionG: 150 },
  { id: 'borlotti-beans', name: 'Fagioli borlotti (cotti)', category: 'legumi', kcal100: 136, protein100: 9.3, carbs100: 24.5, fats100: 0.5, defaultPortionG: 150 },
  { id: 'cannellini-beans', name: 'Fagioli cannellini (cotti)', category: 'legumi', kcal100: 139, protein100: 9.7, carbs100: 25.1, fats100: 0.4, defaultPortionG: 150 },
  { id: 'white-beans', name: 'Fagioli bianchi (cotti)', category: 'legumi', kcal100: 118, protein100: 8.3, carbs100: 21.1, fats100: 0.5, defaultPortionG: 150 },
  { id: 'kidney-beans-red', name: 'Fagioli rossi (cotti)', category: 'legumi', kcal100: 127, protein100: 8.7, carbs100: 22.8, fats100: 0.5, defaultPortionG: 150 },
  { id: 'peas', name: 'Piselli (cotti)', category: 'legumi', kcal100: 84, protein100: 5.4, carbs100: 15.6, fats100: 0.2, defaultPortionG: 150 },
  { id: 'split-peas', name: 'Piselli secchi spezzati (cotti)', category: 'legumi', kcal100: 118, protein100: 8.3, carbs100: 21.1, fats100: 0.4, defaultPortionG: 150 },
  { id: 'soybeans', name: 'Semi di soia (cotti)', category: 'legumi', kcal100: 172, protein100: 18.2, carbs100: 8.4, fats100: 9, defaultPortionG: 150 },
  { id: 'fava-beans', name: 'Fave (cotte)', category: 'legumi', kcal100: 110, protein100: 7.6, carbs100: 19.6, fats100: 0.4, defaultPortionG: 150 },
  { id: 'edamame', name: 'Edamame (cotti)', category: 'legumi', kcal100: 121, protein100: 11.9, carbs100: 8.9, fats100: 5.2, defaultPortionG: 100 },
  { id: 'black-eyed-peas', name: 'Fagioli dall’occhio (cotti)', category: 'legumi', kcal100: 116, protein100: 7.7, carbs100: 20.8, fats100: 0.5, defaultPortionG: 150 },
  { id: 'lupini', name: 'Lupini (cotti)', category: 'legumi', kcal100: 119, protein100: 15.6, carbs100: 9.9, fats100: 2.9, defaultPortionG: 100 },

  // Altro
  { id: 'honey', name: 'Miele', category: 'altro', kcal100: 304, protein100: 0.3, carbs100: 82, fats100: 0, defaultPortionG: 20 },
  { id: 'jam', name: 'Marmellata', category: 'altro', kcal100: 250, protein100: 0.4, carbs100: 61, fats100: 0.1, defaultPortionG: 20 },
  { id: 'dark-chocolate', name: 'Cioccolato fondente 70%', category: 'altro', kcal100: 598, protein100: 7.8, carbs100: 46, fats100: 43, defaultPortionG: 20 },
  { id: 'protein-bar', name: 'Barretta proteica', category: 'altro', kcal100: 375, protein100: 30, carbs100: 40, fats100: 12, defaultPortionG: 50 },
  { id: 'balsamic-vinegar', name: 'Aceto balsamico', category: 'altro', kcal100: 88, protein100: 0.5, carbs100: 17, fats100: 0, defaultPortionG: 15 },
  { id: 'red-wine-vinegar', name: 'Aceto di vino rosso', category: 'altro', kcal100: 19, protein100: 0, carbs100: 0.3, fats100: 0, defaultPortionG: 15 },
  { id: 'mustard', name: 'Senape', category: 'altro', kcal100: 61, protein100: 4.3, carbs100: 5.3, fats100: 3.4, defaultPortionG: 15 },
  { id: 'mayonnaise', name: 'Maionese', category: 'altro', kcal100: 361, protein100: 0.4, carbs100: 0, fats100: 40, defaultPortionG: 15 },
  { id: 'tomato-sauce', name: 'Salsa di pomodoro', category: 'altro', kcal100: 24, protein100: 1.2, carbs100: 5.3, fats100: 0.3, defaultPortionG: 100 },
  { id: 'tomato-puree', name: 'Passata di pomodoro', category: 'altro', kcal100: 38, protein100: 1.7, carbs100: 9, fats100: 0.2, defaultPortionG: 100 },
  { id: 'tomato-paste', name: 'Concentrato di pomodoro', category: 'altro', kcal100: 82, protein100: 4.3, carbs100: 18.9, fats100: 0.5, defaultPortionG: 20 },
  { id: 'soy-sauce', name: 'Salsa di soia', category: 'altro', kcal100: 53, protein100: 8.1, carbs100: 4.9, fats100: 0.6, defaultPortionG: 15 },
  { id: 'ketchup', name: 'Ketchup', category: 'altro', kcal100: 101, protein100: 1, carbs100: 27.4, fats100: 0.1, defaultPortionG: 15 },
  { id: 'condensed-milk', name: 'Latte condensato', category: 'altro', kcal100: 321, protein100: 7.9, carbs100: 54.4, fats100: 8.7, defaultPortionG: 20 },
  { id: 'roasted-soybeans', name: 'Semi di soia tostati', category: 'altro', kcal100: 469, protein100: 38.6, carbs100: 30.2, fats100: 25.4, defaultPortionG: 30 },
  // Catalogo Fit Lab: prodotti di uso comune (valori medi per 100 g, CREA/USDA/etichette tipiche)
  { id: 'greek-yogurt-0', name: 'Yogurt greco 0%', category: 'proteine', kcal100: 57, protein100: 10.3, carbs100: 3.8, fats100: 0.2, defaultPortionG: 170 },
  { id: 'yogurt-protein', name: 'Yogurt proteico', category: 'proteine', kcal100: 55, protein100: 10, carbs100: 3.6, fats100: 0.2, defaultPortionG: 160 },
  { id: 'protein-pudding', name: 'Budino proteico', category: 'proteine', kcal100: 75, protein100: 10, carbs100: 6.5, fats100: 1.5, defaultPortionG: 200 },
  { id: 'protein-drink', name: 'Bevanda proteica', category: 'proteine', kcal100: 58, protein100: 9, carbs100: 3.5, fats100: 1, defaultPortionG: 330 },
  { id: 'milk-lactose-free', name: 'Latte senza lattosio', category: 'latticini', kcal100: 46, protein100: 3.4, carbs100: 4.9, fats100: 1.6, defaultPortionG: 200 },
  { id: 'sea-bream', name: 'Orata (cotta)', category: 'proteine', kcal100: 128, protein100: 20.9, carbs100: 0, fats100: 4.5, defaultPortionG: 150 },
  { id: 'muesli', name: 'Muesli', category: 'carboidrati', kcal100: 363, protein100: 9.5, carbs100: 66, fats100: 6, defaultPortionG: 40 },
  { id: 'granola', name: 'Granola', category: 'carboidrati', kcal100: 450, protein100: 9, carbs100: 64, fats100: 17, defaultPortionG: 40 },
  { id: 'cereals-wholegrain', name: 'Cereali integrali', category: 'carboidrati', kcal100: 360, protein100: 9.5, carbs100: 68, fats100: 2.5, defaultPortionG: 40 },
  { id: 'cream-of-rice', name: 'Crema di riso', category: 'carboidrati', kcal100: 362, protein100: 6.5, carbs100: 80, fats100: 0.6, defaultPortionG: 40 },
  { id: 'corn-cakes', name: 'Gallette di mais', category: 'carboidrati', kcal100: 380, protein100: 8, carbs100: 80, fats100: 3, defaultPortionG: 20 },
  { id: 'gnocchi', name: 'Gnocchi di patate', category: 'carboidrati', kcal100: 150, protein100: 3.5, carbs100: 32, fats100: 0.4, defaultPortionG: 200 },
  { id: 'plant-protein', name: 'Proteine vegetali (polvere)', category: 'proteine', kcal100: 380, protein100: 78, carbs100: 3, fats100: 6, defaultPortionG: 30 },
  { id: 'almond-butter', name: 'Burro di mandorle 100%', category: 'grassi', kcal100: 614, protein100: 21, carbs100: 19, fats100: 55, defaultPortionG: 15 },
];

// Fit Lab catalog (data/fitlab workbook) → app foods, so plans can be logged like any other food.
const LATTICINI_SUBS = new Set(['Latticini', 'Latticini fermentati', 'Formaggi freschi', 'Formaggi stagionati', 'Latte', 'Preparazioni lattiero-casearie']);
function fromFitLab(f: FitLabFood): FoodItem {
  const state = f.state.split(';')[0].toLowerCase();
  const basis = f.category === 'Verdure' || f.category === 'Frutta' || f.category === 'Condimenti e aromi' ? undefined : /^(secc)/.test(state) ? 'secco' : /^crud/.test(state) ? 'crudo' : undefined;
  const category: FoodItem['category'] =
    f.category === 'Proteine' ? (f.sub === 'Legumi' ? 'legumi' : LATTICINI_SUBS.has(f.sub) ? 'latticini' : 'proteine') :
    f.category === 'Carboidrati' ? 'carboidrati' : f.category === 'Grassi' ? 'grassi' : f.category === 'Verdure' ? 'verdura' : f.category === 'Frutta' ? 'frutta' : 'altro';
  const portion = category === 'grassi' ? 15 : category === 'verdura' || category === 'frutta' ? 150 : category === 'altro' ? 10 : category === 'carboidrati' ? 70 : category === 'latticini' || category === 'legumi' ? 150 : 120;
  return {
    id: f.id,
    name: basis ? `${f.name} (a ${basis === 'secco' ? 'secco' : 'crudo'})` : f.name,
    category,
    kcal100: f.kcal,
    protein100: f.p,
    carbs100: f.c,
    fats100: f.f,
    defaultPortionG: portion,
    fiber100: f.fib,
    basis,
  };
}

export const FOOD_DATABASE: FoodItem[] = [...LEGACY_FOODS, ...FITLAB_FOODS.map(fromFitLab)];

const FOOD_BY_ID = new Map(FOOD_DATABASE.map((f) => [f.id, f]));

/** Foods fetched at runtime from Open Food Facts (see store/external-foods-store.ts): looked up after the bundled catalogue. */
const EXTERNAL_BY_ID = new Map<string, FoodItem>();

export function registerExternalFoods(foods: FoodItem[]): void {
  for (const f of foods) if (!FOOD_BY_ID.has(f.id)) EXTERNAL_BY_ID.set(f.id, f);
}

export function findFood(id: string): FoodItem | undefined {
  return FOOD_BY_ID.get(id) ?? EXTERNAL_BY_ID.get(id);
}

export function searchFood(query: string): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOOD_DATABASE;
  return FOOD_DATABASE.filter((f) => f.name.toLowerCase().includes(q));
}
