// Client for the `food-search` Edge Function (Open Food Facts: packaged
// products by name or barcode). Every food it returns is already per 100 g
// and cached in public.food_items, so it can be logged (meal_entries.food_id
// FK) and read back on any device.
import type { FoodItem } from '@/lib/mock/food-database';
import { supabase } from '@/lib/supabase/client';
import { useExternalFoodsStore } from '@/store/external-foods-store';

type Raw = {
  id: string;
  name: string;
  brand?: string | null;
  category: FoodItem['category'];
  kcal100: number | string;
  protein100: number | string;
  carbs100: number | string;
  fats100: number | string;
  defaultPortionG?: number | string;
  default_portion_g?: number | string;
  barcode?: string | null;
  source?: string | null;
  imageUrl?: string | null;
  image_url?: string | null;
  // For the FitLab score: camelCase from the Edge Function, snake_case from the search_foods RPC (table columns).
  fiber100?: number | string | null;
  sugars100?: number | string | null;
  satFat100?: number | string | null;
  sat_fat100?: number | string | null;
  salt100?: number | string | null;
  fvl100?: number | string | null;
  nutriscoreScore?: number | string | null;
  nutriscore_score?: number | string | null;
  nutriscoreGrade?: string | null;
  nutriscore_grade?: string | null;
  additives?: string[] | null;
  organic?: boolean | null;
};

const optNum = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function toFood(r: Raw): FoodItem {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand ?? null,
    category: r.category,
    kcal100: Number(r.kcal100),
    protein100: Number(r.protein100),
    carbs100: Number(r.carbs100),
    fats100: Number(r.fats100),
    defaultPortionG: Number(r.defaultPortionG ?? r.default_portion_g) || 100,
    barcode: r.barcode ?? null,
    imageUrl: r.imageUrl ?? r.image_url ?? null,
    source: r.source === 'fatsecret' ? 'fatsecret' : 'openfoodfacts',
    fiber100: optNum(r.fiber100) ?? undefined,
    sugars100: optNum(r.sugars100),
    satFat100: optNum(r.satFat100 ?? r.sat_fat100),
    salt100: optNum(r.salt100),
    fvl100: optNum(r.fvl100),
    nutriscoreScore: optNum(r.nutriscoreScore ?? r.nutriscore_score),
    nutriscoreGrade: r.nutriscoreGrade ?? r.nutriscore_grade ?? null,
    additives: r.additives ?? null,
    organic: r.organic ?? null,
  };
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('food-search', { body });
  if (error) throw error;
  return data as T;
}

/**
 * Packaged products matching a name, from our own database (public.food_items,
 * filled in bulk from Open Food Facts by scripts/off-import). A plain Postgres
 * query, so it is safe to call while the person types.
 */
export async function searchFoodDatabase(query: string, max = 30): Promise<FoodItem[]> {
  const { data, error } = await supabase.rpc('search_foods', { q: query, max_results: max });
  if (error) throw error;
  const items = ((data ?? []) as Raw[]).map(toFood);
  useExternalFoodsStore.getState().remember(items);
  return items;
}

export type OnlineSearchResult = {
  foods: FoodItem[];
  /** Open Food Facts is throttling the app right now: try again in a minute. */
  rateLimited: boolean;
};

/**
 * Packaged products matching a name, asked live to Open Food Facts: the
 * fallback for what the bulk import does not have. They allow few searches per
 * minute, so call this on an explicit action (submit), never per keystroke.
 * Throws on network/config errors: the caller keeps the local results.
 */
export async function searchOnlineFoods(query: string): Promise<OnlineSearchResult> {
  const { foods, rateLimited } = await call<{ foods?: Raw[]; rateLimited?: boolean }>({ action: 'search', query });
  const items = (foods ?? []).map(toFood);
  useExternalFoodsStore.getState().remember(items);
  return { foods: items, rateLimited: !!rateLimited };
}

export type BarcodeResult =
  | { status: 'found'; food: FoodItem }
  /** Unknown barcode, or known product without a nutrition table. */
  | { status: 'missing' | 'incomplete' | 'rateLimited' };

/** The product behind a barcode. */
export async function lookupBarcode(barcode: string): Promise<BarcodeResult> {
  const { food, incomplete, rateLimited } = await call<{ food: Raw | null; incomplete?: boolean; rateLimited?: boolean }>({ action: 'barcode', barcode });
  if (rateLimited) return { status: 'rateLimited' };
  if (!food) return { status: incomplete ? 'incomplete' : 'missing' };
  const item = toFood(food);
  useExternalFoodsStore.getState().remember([item]);
  return { status: 'found', food: item };
}

/** Loads from the shared catalogue the online foods a logged entry points to that this device has not seen yet. */
export async function fetchFoodsByIds(ids: string[]): Promise<FoodItem[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('food_items')
    .select('id, name, brand, category, kcal100, protein100, carbs100, fats100, default_portion_g, barcode, source, image_url')
    .in('id', ids);
  if (error) throw error;
  return (data ?? []).map((r) => toFood(r as Raw));
}
