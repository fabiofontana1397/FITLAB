// Calorie and macro tracking from a photo of a meal ("Aggiungi alimento" → camera button next to the barcode).
//
// The model looks at the plate, lists every food it can see with an estimated weight and, where it can, points
// each one to a food of the FitLab catalogue (public.food_items, source 'fitlab'), so the values per 100 g are the
// app's own and not the model's guess. Foods the catalogue does not have (a lasagna, a pizza, a cake) come back with
// the model's estimate per 100 g and are saved in food_items with source 'photo', so meal_entries keeps its foreign
// key and the entry resolves on every device like any other food.
//
// Model: Google Gemini Flash-Lite on the paid tier of the Gemini API (billing on the FitLab project in Google AI
// Studio, prepaid credit and a low monthly spend cap), so the feature uses no Claude credits. The paid tier is
// required: the Gemini API terms allow only paid services for apps used in the EEA, Switzerland and the UK, and on
// it Google does not use what is sent to improve its products.
// Set the key with `supabase secrets set GEMINI_API_KEY=...` (Google AI Studio, FitLab account); GEMINI_MODEL
// overrides the model. Spend is per project (shared by every user): that is why each person gets DAILY_LIMIT photos
// a day (public.meal_photo_scans).
import { CORS_HEADERS, handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { createServiceRoleClient, createUserScopedClient, getAuthenticatedUser } from '../_shared/supabase-client.ts';

type RequestBody = { base64: string; mediaType: string; /** Optional words from the person ("pasta al pesto, porzione grande"). */ note?: string };

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BASE64_LENGTH = 7_000_000;
const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
/** Photos of meals one person can have read in a day (Europe/Rome day). */
const DAILY_LIMIT = 8;
const CATEGORIES = ['proteine', 'carboidrati', 'grassi', 'verdura', 'frutta', 'latticini', 'legumi', 'altro'] as const;

const INSTRUCTIONS = `Sei il nutrizionista di FitLab. Ricevi la foto di un pasto e stimi cosa contiene e quanto pesa, per il tracking di calorie e macro.

Come lavorare:
- Elenca ogni alimento visibile nel piatto (e nei piatti/bicchieri accanto se fanno parte del pasto), compresi i condimenti evidenti (olio, burro, salse, formaggio grattugiato). Non inventare alimenti che non si vedono; un filo d'olio su pasta o verdure condite è normale, mettilo se il piatto appare condito.
- Stima il peso in grammi usando come riferimento le dimensioni di piatto (piano ~26 cm, fondo ~22 cm), posate, mani, bicchieri, confezioni. Sii realistico: una porzione da ristorante di pasta è ~110-130 g a secco, un petto di pollo ~150-200 g cotto.
- Abbina ogni alimento all'alimento del CATALOGO più adatto (campo ref = il numero della riga del catalogo, stringa vuota se non c'è). Se nel catalogo il nome dice "(a secco)" o "(a crudo)", i grammi vanno dati in quel modo: pasta cotta ÷ 2,2 = pasta a secco; riso cotto ÷ 2,7 = riso a secco; carne o pesce cotti ÷ 0,75 = a crudo; legumi lessati ÷ 2,5 = legumi secchi (se nel catalogo esistono i legumi già cotti o in scatola, usa quelli con il peso cotto).
- Un piatto composto che non si può scomporre bene (lasagna, pizza, panino farcito, torta, sushi misto, kebab) va come un solo alimento con ref vuoto, il suo nome italiano comune e la tua stima dei valori per 100 g. Usa ref vuoto anche quando il catalogo non ha nulla di adatto. In quel caso category è il gruppo prevalente.
- I valori per 100 g (kcal100, protein100, carbs100, fats100) servono solo quando ref è vuoto: kcal coerenti con i macro (4/4/9). Quando ref è pieno metti 0 in tutti e quattro (i valori li prende l'app dal catalogo).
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
          ref: { type: 'string', description: 'numero della riga del catalogo, oppure stringa vuota' },
          grams: { type: 'number' },
          category: { type: 'string', enum: [...CATEGORIES] },
          kcal100: { type: 'number' },
          protein100: { type: 'number' },
          carbs100: { type: 'number' },
          fats100: { type: 'number' },
          confidence: { type: 'string', enum: ['alta', 'media', 'bassa'] },
        },
        required: ['name', 'ref', 'grams', 'category', 'kcal100', 'protein100', 'carbs100', 'fats100', 'confidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['dish', 'items'],
  additionalProperties: false,
};

type ModelItem = {
  name: string;
  ref: string;
  grams: number;
  category: (typeof CATEGORIES)[number];
  kcal100: number;
  protein100: number;
  carbs100: number;
  fats100: number;
  confidence: 'alta' | 'media' | 'bassa';
};

type CatalogRow = { id: string; name: string };

// Each food is sent as "<row number>|<name>" and the model answers with the number: far fewer tokens than the ids
// in both directions, which is most of the wait.

/** The FitLab catalogue, read once per warm instance: it only changes with a deploy of the seed. */
let catalogCache: { rows: CatalogRow[]; text: string } | null = null;
let catalogLoading: Promise<{ rows: CatalogRow[]; text: string }> | null = null;

function loadCatalog() {
  if (catalogCache) return Promise.resolve(catalogCache);
  catalogLoading ??= (async () => {
    const db = createServiceRoleClient();
    const { data, error } = await db.from('food_items').select('id, name').eq('source', 'fitlab').order('id');
    if (error) throw error;
    const rows = (data ?? []) as CatalogRow[];
    catalogCache = { rows, text: rows.map((r, i) => `${i + 1}|${r.name}`).join('\n') };
    return catalogCache;
  })().finally(() => {
    catalogLoading = null;
  });
  return catalogLoading;
}

// Read the catalogue as soon as the instance boots, while the first request is still on its way.
loadCatalog().catch(() => {});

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
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${name.toLowerCase()}|${values.join('|')}`));
  const hash = Array.from(new Uint8Array(digest).slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('');
  return `photo-${slug || 'piatto'}-${hash}`;
}

/** Midnight of today in Rome, as an instant. */
function startOfRomeDay(now = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const romeAsUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offset = romeAsUtc - now.getTime();
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day) - offset);
}

/** One call to the Gemini API (REST), answering with JSON that follows SCHEMA. */
async function askGemini(system: string, imageBase64: string, mediaType: string, prompt: string): Promise<string> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY');
  const model = Deno.env.get('GEMINI_MODEL') ?? DEFAULT_MODEL;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mediaType, data: imageBase64 } }, { text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
        temperature: 0.2,
        // Thinking tokens count against this budget: with a tight one a plate with many foods came back cut off.
        maxOutputTokens: 8192,
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    }),
  });
  if (res.status === 429 || res.status === 503) throw new Error('gemini_rate_limited');
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought)
    .map((p: { text: string }) => p.text)
    .join('');
  const finish = data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason ?? 'unknown';
  if (!text) throw new Error(`No text from Gemini (finishReason: ${finish})`);
  if (finish !== 'STOP') console.warn(`Gemini finishReason ${finish}`);
  return text;
}

/** The JSON object in Gemini's answer, tolerant of code fences and text around it; null if it can't be read. */
function parseMeal(text: string): { dish: string; items: ModelItem[] } | null {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, { status: 405 });

  try {
    const supabase = createUserScopedClient(req);
    const user = await getAuthenticatedUser(supabase);

    const { base64, mediaType, note } = (await req.json()) as RequestBody;
    if (!base64 || typeof base64 !== 'string') throw new Error('Missing image');
    if (!IMAGE_TYPES.includes(mediaType)) throw new Error('Formato immagine non supportato');
    if (base64.length > MAX_BASE64_LENGTH) throw new Error('Foto troppo grande');

    // Catalogue and daily limit (counted on the Rome day) together.
    const db = createServiceRoleClient();
    const [catalog, { count, error: countError }] = await Promise.all([
      loadCatalog(),
      db.from('meal_photo_scans').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', startOfRomeDay().toISOString()),
    ]);
    if (countError) throw countError;
    if ((count ?? 0) >= DAILY_LIMIT) return jsonResponse({ error: 'daily_limit', limit: DAILY_LIMIT }, { status: 429 });

    const system = `${INSTRUCTIONS}\n\nCATALOGO (riga|nome):\n${catalog.text}`;
    const prompt = note?.trim() ? `Stima il pasto. Nota dell'utente: ${note.trim().slice(0, 200)}` : 'Stima il pasto.';
    // One retry when the answer can't be read as JSON (rare, but a cut or malformed answer would lose the photo).
    let parsed: { dish: string; items: ModelItem[] } | null = null;
    for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
      const text = await askGemini(system, base64, mediaType, prompt);
      parsed = parseMeal(text);
      if (!parsed) console.error(`analyze-meal: unreadable answer (attempt ${attempt + 1}):`, text.slice(0, 600));
    }
    if (!parsed) throw new Error('unreadable_answer');
    const counted = db.from('meal_photo_scans').insert({ user_id: user.id });

    const items: { foodId: string; grams: number; confidence: ModelItem['confidence']; food?: Record<string, unknown> }[] = [];
    const newFoods: Record<string, unknown>[] = [];
    for (const it of parsed.items ?? []) {
      const grams = Math.round(clamp(it.grams, 1, 2000));
      const row = catalog.rows[Number.parseInt(String(it.ref ?? '').trim(), 10) - 1];
      if (row) {
        items.push({ foodId: row.id, grams, confidence: it.confidence });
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

    await counted;
    if (newFoods.length > 0) {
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
    const status = message === 'Unauthorized' || message.includes('Authorization') ? 401 : message === 'gemini_rate_limited' ? 503 : 500;
    return jsonResponse({ error: message }, { status, headers: CORS_HEADERS });
  }
});
