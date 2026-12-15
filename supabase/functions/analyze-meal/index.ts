// Calorie and macro tracking from a photo of a meal ("Aggiungi alimento" → camera button next to the barcode).
//
// The model looks at the plate, lists every food it can see with an estimated weight and, where it can, points
// each one to a food of the FitLab catalogue (public.food_items, source 'fitlab'), so the values per 100 g are the
// app's own and not the model's guess. Foods the catalogue does not have (a lasagna, a pizza, a cake) come back with
// the model's estimate per 100 g and are saved in food_items with source 'photo', so meal_entries keeps its foreign
// key and the entry resolves on every device like any other food.
//
// Cost: the cheapest model with vision and structured outputs (as for workout cards and diets), the catalogue in a
// cached system block, and only when the person takes a photo.
import { createAnthropicClient, MEAL_PHOTO_MODEL } from '../_shared/anthropic-client.ts';
import { CORS_HEADERS, handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { createServiceRoleClient, createUserScopedClient, getAuthenticatedUser } from '../_shared/supabase-client.ts';

type RequestBody = { base64: string; mediaType: string; /** Optional words from the person ("pasta al pesto, porzione grande"). */ note?: string };

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BASE64_LENGTH = 7_000_000;
const CATEGORIES = ['proteine', 'carboidrati', 'grassi', 'verdura', 'frutta', 'latticini', 'legumi', 'altro'] as const;

const INSTRUCTIONS = `Sei il nutrizionista di FitLab. Ricevi la foto di un pasto e stimi cosa contiene e quanto pesa, per il tracking di calorie e macro.

Come lavorare:
- Elenca ogni alimento visibile nel piatto (e nei piatti/bicchieri accanto se fanno parte del pasto), compresi i condimenti evidenti (olio, burro, salse, formaggio grattugiato). Non inventare alimenti che non si vedono; un filo d'olio su pasta o verdure condite è normale, mettilo se il piatto appare condito.
- Stima il peso in grammi usando come riferimento le dimensioni di piatto (piano ~26 cm, fondo ~22 cm), posate, mani, bicchieri, confezioni. Sii realistico: una porzione da ristorante di pasta è ~110-130 g a secco, un petto di pollo ~150-200 g cotto.
- Abbina ogni alimento all'alimento del CATALOGO più adatto (campo catalogId = l'id esatto del catalogo). Se nel catalogo il nome dice "(a secco)" o "(a crudo)", i grammi vanno dati in quel modo: pasta cotta ÷ 2,2 = pasta a secco; riso cotto ÷ 2,7 = riso a secco; carne o pesce cotti ÷ 0,75 = a crudo; legumi lessati ÷ 2,5 = legumi secchi (se nel catalogo esistono i legumi già cotti o in scatola, usa quelli con il peso cotto).
- Un piatto composto che non si può scomporre bene (lasagna, pizza, panino farcito, torta, sushi misto, kebab) va come un solo alimento con catalogId null, il suo nome italiano comune e la tua stima dei valori per 100 g. Usa catalogId null anche quando il catalogo non ha nulla di adatto. In quel caso category è il gruppo prevalente.
- I valori per 100 g (kcal100, protein100, carbs100, fats100) compilali sempre, anche quando c'è un catalogId (servono come controllo); kcal coerenti con i macro (4/4/9).
- confidence: "alta" se l'alimento e la quantità sono chiari, "media" se la quantità è incerta, "bassa" se anche l'alimento è incerto.
- dish: un nome breve del piatto in italiano (es. "Pasta al pomodoro con insalata").
- Se nella foto non c'è cibo, items vuoto e dish stringa vuota.
Rispondi in italiano.`;

const SCHEMA = {
  type: 'object',
  properties: {
    dish: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          catalogId: { type: ['string', 'null'] },
          grams: { type: 'number' },
          category: { type: 'string', enum: [...CATEGORIES] },
          kcal100: { type: 'number' },
          protein100: { type: 'number' },
          carbs100: { type: 'number' },
          fats100: { type: 'number' },
          confidence: { type: 'string', enum: ['alta', 'media', 'bassa'] },
        },
        required: ['name', 'catalogId', 'grams', 'category', 'kcal100', 'protein100', 'carbs100', 'fats100', 'confidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['dish', 'items'],
  additionalProperties: false,
};

type ModelItem = {
  name: string;
  catalogId: string | null;
  grams: number;
  category: (typeof CATEGORIES)[number];
  kcal100: number;
  protein100: number;
  carbs100: number;
  fats100: number;
  confidence: 'alta' | 'media' | 'bassa';
};

type CatalogRow = { id: string; name: string };

/** The FitLab catalogue, read once per warm instance: it only changes with a deploy of the seed. */
let catalogCache: { rows: CatalogRow[]; text: string } | null = null;

async function loadCatalog() {
  if (catalogCache) return catalogCache;
  const db = createServiceRoleClient();
  const { data, error } = await db.from('food_items').select('id, name').eq('source', 'fitlab').order('id');
  if (error) throw error;
  const rows = (data ?? []) as CatalogRow[];
  catalogCache = { rows, text: rows.map((r) => `${r.id} | ${r.name}`).join('\n') };
  return catalogCache;
}

const clamp = (n: unknown, min: number, max: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Stable id for a food the catalogue does not have: the same dish with the same values is saved once. */
async function photoFoodId(name: string, values: number[]): Promise<string> {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${name.toLowerCase()}|${values.join('|')}`));
  const hash = Array.from(new Uint8Array(digest).slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('');
  return `photo-${slug || 'piatto'}-${hash}`;
}

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, { status: 405 });

  try {
    const supabase = createUserScopedClient(req);
    await getAuthenticatedUser(supabase);

    const { base64, mediaType, note } = (await req.json()) as RequestBody;
    if (!base64 || typeof base64 !== 'string') throw new Error('Missing image');
    if (!IMAGE_TYPES.includes(mediaType)) throw new Error('Formato immagine non supportato');
    if (base64.length > MAX_BASE64_LENGTH) throw new Error('Foto troppo grande');

    const catalog = await loadCatalog();
    const known = new Set(catalog.rows.map((r) => r.id));

    const anthropic = createAnthropicClient();
    const response = await anthropic.messages.create({
      model: MEAL_PHOTO_MODEL,
      max_tokens: 1500,
      system: [
        { type: 'text', text: INSTRUCTIONS },
        // The catalogue is the same for every photo: cached, it costs a tenth after the first call.
        { type: 'text', text: `CATALOGO (id | nome):\n${catalog.text}`, cache_control: { type: 'ephemeral' } },
      ] as never,
      // deno-lint-ignore no-explicit-any
      output_config: { format: { type: 'json_schema', schema: SCHEMA } } as any,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: note?.trim() ? `Stima il pasto. Nota dell'utente: ${note.trim().slice(0, 200)}` : 'Stima il pasto.' },
          ] as never,
        },
      ],
    });

    const textBlock = response.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') throw new Error(`No text response (stop_reason: ${response.stop_reason})`);
    const parsed = JSON.parse(textBlock.text) as { dish: string; items: ModelItem[] };

    const items: { foodId: string; grams: number; confidence: ModelItem['confidence']; food?: Record<string, unknown> }[] = [];
    const newFoods: Record<string, unknown>[] = [];
    for (const it of parsed.items ?? []) {
      const grams = Math.round(clamp(it.grams, 1, 2000));
      if (it.catalogId && known.has(it.catalogId)) {
        items.push({ foodId: it.catalogId, grams, confidence: it.confidence });
        continue;
      }
      const protein100 = round1(clamp(it.protein100, 0, 100));
      const carbs100 = round1(clamp(it.carbs100, 0, 100));
      const fats100 = round1(clamp(it.fats100, 0, 100));
      // kcal from the macros when the model's figure disagrees by more than 15%.
      const fromMacros = protein100 * 4 + carbs100 * 4 + fats100 * 9;
      const stated = clamp(it.kcal100, 0, 900);
      const kcal100 = Math.round(fromMacros > 0 && Math.abs(stated - fromMacros) / fromMacros > 0.15 ? fromMacros : stated);
      const name = (it.name || 'Piatto').trim().slice(0, 80);
      const category = CATEGORIES.includes(it.category) ? it.category : 'altro';
      const id = await photoFoodId(name, [kcal100, protein100, carbs100, fats100]);
      const food = { id, name, brand: null, category, kcal100, protein100, carbs100, fats100, defaultPortionG: grams, source: 'photo', barcode: null, imageUrl: null };
      newFoods.push(food);
      items.push({ foodId: id, grams, confidence: it.confidence, food });
    }

    if (newFoods.length > 0) {
      const db = createServiceRoleClient();
      const { error } = await db.from('food_items').upsert(
        newFoods.map((f) => ({
          id: f.id, name: f.name, category: f.category, kcal100: f.kcal100, protein100: f.protein100, carbs100: f.carbs100,
          fats100: f.fats100, default_portion_g: f.defaultPortionG, source: 'photo', fetched_at: new Date().toISOString(),
        })),
        { onConflict: 'id', ignoreDuplicates: true },
      );
      if (error) throw error;
    }

    return jsonResponse({ dish: (parsed.dish ?? '').trim(), items });
  } catch (err) {
    console.error('analyze-meal function error:', err);
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = message === 'Unauthorized' || message.includes('Authorization') ? 401 : 500;
    return jsonResponse({ error: message }, { status, headers: CORS_HEADERS });
  }
});
