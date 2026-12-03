// What the FitLab MCP server reads, shaped for an assistant: compact JSON, Italian labels as in the app, rounded
// numbers. Every query goes through the caller's own Supabase client (their OAuth token), so the existing RLS
// policies (auth.uid() = user_id) decide what is visible: one person only ever sees their own data. Read-only.

// deno-lint-ignore no-explicit-any
type Db = any;

const DAY_MS = 86_400_000;
export const MAX_RANGE_DAYS = 92;
const WEEKDAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const SLOT_LABELS: Record<string, string> = {
  colazione: 'Colazione',
  spuntinoMattina: 'Spuntino mattina',
  pranzo: 'Pranzo',
  spuntinoPomeriggio: 'Spuntino pomeriggio',
  cena: 'Cena',
  spuntinoSera: 'Spuntino sera',
};
const SLOT_ORDER = Object.keys(SLOT_LABELS);
const GOALS: Record<string, string> = {
  loseFat: 'Perdere grasso',
  gainMuscle: 'Aumentare la massa muscolare',
  maintainImprove: 'Mantenere e migliorare',
  gainStrength: 'Aumentare la forza',
  improveEndurance: 'Migliorare la resistenza',
  generalHealth: 'Salute generale',
};
const DAY_TYPES: Record<string, string> = { workout: 'allenamento', cardio: 'cardio', rest: 'riposo' };
const goal = (g: string | null | undefined) => (g ? GOALS[g] ?? g : null);

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function todayISO(): string {
  // Europe/Rome calendar day: the app's users are in Italy and "oggi" must match what they see in FitLab.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
}

export function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(iso: string): string {
  const js = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return WEEKDAYS[(js + 6) % 7];
}

/** Clamps a requested range to MAX_RANGE_DAYS and to today, and orders it. */
export function normalizeRange(start?: string, end?: string, defaultDays = 7): { start: string; end: string; truncated: boolean } {
  const today = todayISO();
  let e = end && end <= today ? end : today;
  let s = start ?? addDays(e, -(defaultDays - 1));
  if (s > e) [s, e] = [e, s];
  const span = Math.round((Date.parse(e) - Date.parse(s)) / DAY_MS) + 1;
  if (span > MAX_RANGE_DAYS) return { start: addDays(e, -(MAX_RANGE_DAYS - 1)), end: e, truncated: true };
  return { start: s, end: e, truncated: false };
}

// ---- plan months (same calendar rule as the app's lib/planning/plan-progress.ts)

function anchorMonth(startedAt: string): Date {
  const s = new Date(startedAt);
  return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + (s.getUTCDate() > 15 ? 1 : 0), 1));
}

export function currentPlanMonth(generatedAt: string, durationMonths: number): number {
  const a = anchorMonth(generatedAt);
  const today = new Date(`${todayISO()}T12:00:00Z`);
  const idx = (today.getUTCFullYear() - a.getUTCFullYear()) * 12 + (today.getUTCMonth() - a.getUTCMonth()) + 1;
  return Math.min(Math.max(idx, 1), Math.max(1, durationMonths));
}

function monthName(generatedAt: string, monthIndex: number): string {
  const a = anchorMonth(generatedAt);
  const d = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + monthIndex - 1, 1));
  return d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "Lun" → "Lunedì": plans store short weekday labels. */
function fullWeekday(label: string): string {
  return WEEKDAYS.find((w) => w.toLowerCase().startsWith(label.trim().toLowerCase().slice(0, 3))) ?? label;
}

function pickWeekday<T extends { weekday: string }>(days: T[], weekday?: string): T[] {
  if (!weekday) return days;
  const w = weekday.trim().toLowerCase();
  const found = days.filter((d) => d.weekday.toLowerCase().startsWith(w.slice(0, 3)));
  return found.length ? found : days;
}

/** `plan` is stored as the array of months, with the plan's own metadata on the first month under `planMeta`
 * (see the app's lib/api/plans.ts). */
type PlanMeta = { source?: string; ownTargets?: unknown; ownBuilt?: boolean };
function unpackMonths<M>(raw: unknown): { months: M[]; meta: PlanMeta } {
  const rows = (Array.isArray(raw) ? raw : []) as (M & { planMeta?: PlanMeta })[];
  return { months: rows.map(({ planMeta: _m, ...month }) => month as unknown as M), meta: rows[0]?.planMeta ?? {} };
}

// ---- tools

export async function getProfile(db: Db, userId: string) {
  const [profile, target, weight] = await Promise.all([
    db.from('profiles').select('name, sex, age, age_range, goal, sports, height_cm, target_weight_kg, daily_calorie_target, protein_g, carbs_g, fats_g, hydration_target_ml').eq('user_id', userId).maybeSingle(),
    db.from('nutrition_target_history').select('effective_date, calories, protein_g, carbs_g, fats_g, source, reason').eq('user_id', userId).order('effective_date', { ascending: false }).limit(1).maybeSingle(),
    db.from('body_metrics').select('date, weight_kg').eq('user_id', userId).not('weight_kg', 'is', null).order('date', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  const p = profile.data;
  if (!p) return { message: 'Nessun profilo FitLab trovato per questo account.' };
  return {
    nome: p.name,
    sesso: p.sex,
    eta: p.age ?? p.age_range,
    obiettivo: goal(p.goal),
    sport: p.sports,
    altezza_cm: p.height_cm,
    peso_attuale_kg: weight.data?.weight_kg ?? null,
    peso_aggiornato_il: weight.data?.date ?? null,
    peso_obiettivo_kg: p.target_weight_kg,
    target_giornalieri: target.data
      ? { kcal: target.data.calories, proteine_g: target.data.protein_g, carboidrati_g: target.data.carbs_g, grassi_g: target.data.fats_g, dal: target.data.effective_date, motivo: target.data.reason }
      : { kcal: p.daily_calorie_target, proteine_g: p.protein_g, carboidrati_g: p.carbs_g, grassi_g: p.fats_g },
    idratazione_ml: p.hydration_target_ml,
  };
}

type PlanItem = { name: string; quantityLabel?: string; grams?: number; substitutes?: { name: string; quantityLabel?: string }[] };
type PlanMeal = { label: string; time?: string; timeWindow?: string; items: PlanItem[]; totalKcal?: number; macros?: { protein: number; carbs: number; fats: number }; isFreeMeal?: boolean; recipe?: { name: string }; eatOut?: { guidance: string[] } };
type DietDay = { weekday: string; meals: PlanMeal[]; calorieTarget?: number; macroTargetsG?: { protein: number; carbs: number; fats: number }; isTrainingDay?: boolean };
type DietMonth = { monthIndex: number; title: string; focusNote: string; calorieTarget: number; macroTargetsG: { protein: number; carbs: number; fats: number }; weeklySplit: DietDay[] };

export async function getDietPlan(db: Db, userId: string, opts: { month?: number; weekday?: string }) {
  const { data, error } = await db.from('diet_plans').select('generated_at, duration_months, goal, plan').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const { months, meta } = unpackMonths<DietMonth>(data?.plan);
  if (!data || months.length === 0) return { message: 'Nessun piano alimentare in FitLab per questo account.' };
  const plan = { ...meta, months };
  const generatedAt: string = data.generated_at;
  const duration: number = data.duration_months ?? months.length;
  const current = currentPlanMonth(generatedAt, duration);
  const monthIndex = opts.month ?? current;
  const month = plan.months.find((m) => m.monthIndex === monthIndex);
  const tipo = plan.source === 'custom' ? (plan.ownTargets ? 'creato dall’utente (solo kcal e macro)' : 'caricato dall’utente') : 'creato da FitLab';

  return {
    tipo_piano: tipo,
    obiettivo: goal(data.goal),
    iniziato_il: generatedAt?.slice(0, 10),
    durata_mesi: duration,
    mese_corrente: current,
    mesi: plan.months.map((m) => ({ mese: m.monthIndex, nome: monthName(generatedAt, m.monthIndex), titolo: m.title, kcal: m.calorieTarget })),
    dettaglio_mese: month
      ? {
          mese: month.monthIndex,
          nome: monthName(generatedAt, month.monthIndex),
          titolo: month.title,
          focus: month.focusNote,
          target_medi: { kcal: month.calorieTarget, proteine_g: month.macroTargetsG.protein, carboidrati_g: month.macroTargetsG.carbs, grassi_g: month.macroTargetsG.fats },
          giorni: pickWeekday(month.weeklySplit, opts.weekday).map((d) => ({
            giorno: fullWeekday(d.weekday),
            allenamento: d.isTrainingDay ?? null,
            target: d.calorieTarget ? { kcal: d.calorieTarget, proteine_g: d.macroTargetsG?.protein, carboidrati_g: d.macroTargetsG?.carbs, grassi_g: d.macroTargetsG?.fats } : undefined,
            pasti: d.meals.map((m) => ({
              pasto: m.label,
              orario: m.timeWindow ?? m.time,
              ricetta: m.recipe?.name,
              kcal: m.totalKcal,
              macro_g: m.macros ? { p: r0(m.macros.protein), c: r0(m.macros.carbs), g: r0(m.macros.fats) } : undefined,
              nota: m.isFreeMeal ? 'Pasto libero' : m.eatOut ? `Fuori casa: ${m.eatOut.guidance.join(' ')}` : undefined,
              alimenti: m.items.map((i) => ({
                nome: i.name,
                quantita: i.quantityLabel ?? (i.grams ? `${i.grams} g` : undefined),
                alternative: i.substitutes?.map((s) => `${s.name}${s.quantityLabel ? ` (${s.quantityLabel})` : ''}`),
              })),
            })),
          })),
        }
      : { message: `Il piano non ha un mese ${monthIndex}.` },
  };
}

type Exercise = { name: string; sets: number; reps: string; restSec?: number; suggestedKg?: number | null; tempo?: string; rir?: number | string; notes?: string; weeks?: { week: number; sets: number; reps: string; rir?: number; restSec?: number; note?: string }[] };
type TrainingDay = { weekday: string; type: string; title: string; exercises?: Exercise[]; note?: string; notes?: string[]; focus?: string; muscleGroups?: string[]; estimatedMinutes?: number };
type TrainingMonth = { monthIndex: number; title: string; focusNote: string; weeklySplit: TrainingDay[]; mesocycle?: { goal: string; progression: string } };

export async function getTrainingPlan(db: Db, userId: string, opts: { month?: number; weekday?: string }) {
  const { data, error } = await db.from('training_plans').select('generated_at, duration_months, plan').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const { months, meta } = unpackMonths<TrainingMonth>(data?.plan);
  if (!data || months.length === 0) return { message: 'Nessun piano di allenamento in FitLab per questo account.' };
  const plan = { ...meta, months };
  const generatedAt: string = data.generated_at;
  const duration: number = data.duration_months ?? months.length;
  const current = currentPlanMonth(generatedAt, duration);
  const monthIndex = opts.month ?? current;
  const month = plan.months.find((m) => m.monthIndex === monthIndex);
  const tipo = plan.source === 'custom' ? (plan.ownBuilt ? 'creato dall’utente' : 'caricato dall’utente') : 'creato da FitLab';

  return {
    tipo_piano: tipo,
    iniziato_il: generatedAt?.slice(0, 10),
    durata_mesi: duration,
    mese_corrente: current,
    mesi: plan.months.map((m) => ({ mese: m.monthIndex, nome: monthName(generatedAt, m.monthIndex), titolo: m.title })),
    dettaglio_mese: month
      ? {
          mese: month.monthIndex,
          nome: monthName(generatedAt, month.monthIndex),
          titolo: month.title,
          focus: month.focusNote,
          mesociclo: month.mesocycle ? { obiettivo: month.mesocycle.goal, progressione: month.mesocycle.progression } : undefined,
          giorni: pickWeekday(month.weeklySplit, opts.weekday).map((d) => ({
            giorno: fullWeekday(d.weekday),
            tipo: DAY_TYPES[d.type] ?? d.type,
            titolo: d.title,
            focus: d.focus,
            muscoli: d.muscleGroups,
            durata_min: d.estimatedMinutes,
            note: [d.note, ...(d.notes ?? [])].filter(Boolean),
            esercizi: d.exercises?.map((e) => ({
              nome: e.name,
              serie: e.sets,
              ripetizioni: e.reps,
              recupero_s: e.restSec,
              carico_kg: e.suggestedKg ?? undefined,
              tempo: e.tempo,
              rir: e.rir,
              note: e.notes,
              settimane: e.weeks?.map((w) => ({ settimana: w.week, serie: w.sets, ripetizioni: w.reps, rir: w.rir, recupero_s: w.restSec, nota: w.note })),
            })),
          })),
        }
      : { message: `Il piano non ha un mese ${monthIndex}.` },
  };
}

type Macros = { kcal: number; p: number; c: number; g: number };
const zero = (): Macros => ({ kcal: 0, p: 0, c: 0, g: 0 });
const addM = (a: Macros, b: Macros): Macros => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, g: a.g + b.g });
const roundM = (m: Macros) => ({ kcal: r0(m.kcal), proteine_g: r0(m.p), carboidrati_g: r0(m.c), grassi_g: r0(m.g) });

export async function getFoodLog(db: Db, userId: string, opts: { start_date?: string; end_date?: string; detail?: boolean }) {
  const range = normalizeRange(opts.start_date, opts.end_date, 1);
  const { data: entries, error } = await db
    .from('meal_entries')
    .select('date, slot, food_id, grams')
    .eq('user_id', userId)
    .gte('date', range.start)
    .lte('date', range.end)
    .order('date');
  if (error) throw new Error(error.message);

  const ids = [...new Set((entries ?? []).map((e: { food_id: string }) => e.food_id))];
  const foods = new Map<string, { name: string; brand: string | null; kcal100: number; protein100: number; carbs100: number; fats100: number }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error: fErr } = await db.from('food_items').select('id, name, brand, kcal100, protein100, carbs100, fats100').in('id', ids.slice(i, i + 200));
    if (fErr) throw new Error(fErr.message);
    for (const f of data ?? []) foods.set(f.id, f);
  }

  const days = new Map<string, Map<string, { items: { nome: string; grammi: number; kcal: number; p: number; c: number; g: number }[]; tot: Macros }>>();
  for (const e of entries ?? []) {
    const f = foods.get(e.food_id);
    const k = Number(e.grams) / 100;
    const m: Macros = f ? { kcal: f.kcal100 * k, p: f.protein100 * k, c: f.carbs100 * k, g: f.fats100 * k } : zero();
    const day = days.get(e.date) ?? new Map();
    const meal = day.get(e.slot) ?? { items: [], tot: zero() };
    meal.items.push({ nome: f ? (f.brand ? `${f.name} (${f.brand})` : f.name) : 'Alimento', grammi: r0(Number(e.grams)), kcal: r0(m.kcal), p: r1(m.p), c: r1(m.c), g: r1(m.g) });
    meal.tot = addM(meal.tot, m);
    day.set(e.slot, meal);
    days.set(e.date, day);
  }

  const detail = opts.detail ?? true;
  const out = [];
  let sum = zero();
  for (let d = range.start; d <= range.end; d = addDays(d, 1)) {
    const day = days.get(d);
    if (!day) {
      out.push({ data: d, giorno: weekdayOf(d), tracciato: false });
      continue;
    }
    const tot = [...day.values()].reduce((a, m) => addM(a, m.tot), zero());
    sum = addM(sum, tot);
    out.push({
      data: d,
      giorno: weekdayOf(d),
      tracciato: true,
      totale: roundM(tot),
      pasti: detail
        ? SLOT_ORDER.filter((s) => day.has(s)).map((s) => ({ pasto: SLOT_LABELS[s], totale: roundM(day.get(s)!.tot), alimenti: day.get(s)!.items }))
        : undefined,
    });
  }
  const tracked = out.filter((d) => d.tracciato).length;
  const n = Math.max(1, tracked);
  return {
    periodo: { dal: range.start, al: range.end, ridotto_a_max_giorni: range.truncated ? MAX_RANGE_DAYS : undefined },
    giorni_tracciati: tracked,
    giorni_totali: out.length,
    media_giornaliera_su_giorni_tracciati: tracked ? roundM({ kcal: sum.kcal / n, p: sum.p / n, c: sum.c / n, g: sum.g / n }) : null,
    legenda: 'Macro per alimento: p = proteine, c = carboidrati, g = grassi (grammi).',
    giorni: out,
  };
}

export async function getBodyMetrics(db: Db, userId: string, opts: { start_date?: string; end_date?: string }) {
  const end = opts.end_date ?? todayISO();
  const start = opts.start_date ?? addDays(end, -89);
  const { data, error } = await db
    .from('body_metrics')
    .select('date, weight_kg, body_fat_pct, muscle_mass_kg, shoulders_cm, chest_cm, biceps_cm, waist_cm, hips_cm, thigh_cm, resting_heart_rate, sleep_hours, is_baseline')
    .eq('user_id', userId)
    .gte('date', start)
    .lte('date', end)
    .order('date')
    .limit(400);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).filter(([, v]) => v != null)));
  const weights = (data ?? []).filter((r: { weight_kg: number | null }) => r.weight_kg != null);
  return {
    periodo: { dal: start, al: end },
    variazione_peso_kg: weights.length > 1 ? r1(Number(weights[weights.length - 1].weight_kg) - Number(weights[0].weight_kg)) : null,
    misurazioni: rows,
  };
}

export async function getWorkoutLog(db: Db, userId: string, opts: { start_date?: string; end_date?: string }) {
  const range = normalizeRange(opts.start_date, opts.end_date, 14);
  const [sets, completions, activities] = await Promise.all([
    db.from('exercise_sets').select('date, exercise_name, reps, weight_kg, rir').eq('user_id', userId).gte('date', range.start).lte('date', range.end).order('date').order('created_at').limit(2000),
    db.from('exercise_completions').select('date, exercise_id').eq('user_id', userId).gte('date', range.start).lte('date', range.end).limit(2000),
    db.from('activity_log').select('date, activity_type, duration_minutes, intensity, estimated_kcal').eq('user_id', userId).gte('date', range.start).lte('date', range.end).order('date'),
  ]);
  for (const r of [sets, completions, activities]) if (r.error) throw new Error(r.error.message);

  const byDay = new Map<string, Map<string, { serie: { ripetizioni: number; kg: number | null; rir: number | null }[] }>>();
  for (const s of sets.data ?? []) {
    const day = byDay.get(s.date) ?? new Map();
    const ex = day.get(s.exercise_name) ?? { serie: [] };
    ex.serie.push({ ripetizioni: s.reps, kg: s.weight_kg != null ? Number(s.weight_kg) : null, rir: s.rir });
    day.set(s.exercise_name, ex);
    byDay.set(s.date, day);
  }
  const completedByDay = new Map<string, number>();
  for (const c of completions.data ?? []) completedByDay.set(c.date, (completedByDay.get(c.date) ?? 0) + 1);

  return {
    periodo: { dal: range.start, al: range.end, ridotto_a_max_giorni: range.truncated ? MAX_RANGE_DAYS : undefined },
    allenamenti: [...new Set([...byDay.keys(), ...completedByDay.keys()])].sort().map((d) => ({
      data: d,
      giorno: weekdayOf(d),
      esercizi_completati: completedByDay.get(d) ?? 0,
      serie_registrate: byDay.has(d) ? [...byDay.get(d)!.entries()].map(([nome, v]) => ({ esercizio: nome, serie: v.serie })) : [],
    })),
    altre_attivita: (activities.data ?? []).map((a: Record<string, unknown>) => ({ data: a.date, attivita: a.activity_type, minuti: a.duration_minutes, intensita: a.intensity, kcal_stimate: a.estimated_kcal })),
  };
}
