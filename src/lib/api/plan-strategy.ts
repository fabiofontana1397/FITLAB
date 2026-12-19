import { supabase } from '@/lib/supabase/client';
import type { PlanStrategy } from '@/lib/planning/strategy-types';

/** Calls the generate-plan-strategy Edge Function. Returns null on any
 * failure (no Claude configured, network error, timeout) — callers must
 * treat null exactly like "no strategy available" and fall back to the
 * deterministic planner tables, never block onboarding on this. */
/** The longest the plan build waits for the AI strategy before going on without it. */
const STRATEGY_TIMEOUT_MS = 20000;

export async function fetchPlanStrategy(
  answers: Record<string, unknown>,
  dailyCalorieTarget: number,
  macroTargetsG: { protein: number; carbs: number; fats: number },
  durationMonths: number
): Promise<PlanStrategy | null> {
  try {
    // Never let the build screen hang on the AI: past the limit the deterministic planner takes over.
    const call = supabase.functions.invoke('generate-plan-strategy', {
      body: { answers, dailyCalorieTarget, macroTargetsG, durationMonths },
    });
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('generate-plan-strategy timeout')), STRATEGY_TIMEOUT_MS));
    const { data, error } = await Promise.race([call, timeout]);
    if (error) throw error;
    return (data?.strategy as PlanStrategy) ?? null;
  } catch (err) {
    console.warn('generate-plan-strategy unavailable, falling back to deterministic planner', err);
    return null;
  }
}
