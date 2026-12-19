// Read-only admin panel API. Everything goes through the SECURITY DEFINER functions of
// supabase/migrations/0020_admin.sql, which refuse anyone who is not in `app_admins`.
import { supabase } from '@/lib/supabase/client';
import type { DietMonthPlan, TrainingMonthPlan } from '@/lib/planning/types';

export type AdminUserRow = {
  user_id: string;
  email: string | null;
  name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  goal: string | null;
  questionnaire_version: number | null;
  has_answers: boolean;
  diet_months: number | null;
  diet_generated_at: string | null;
  training_months: number | null;
  training_generated_at: string | null;
  latest_weight_kg: number | null;
  weigh_ins: number;
  checkins: number;
};

export type AdminUserDetail = {
  user: { id: string; email: string | null; created_at: string; last_sign_in_at: string | null } | null;
  profile: Record<string, unknown> | null;
  answers: { answers: Record<string, unknown>; questionnaire_version: number; updated_at: string } | null;
  diet_plan: { generated_at: string; duration_months: number; goal: string; plan: DietMonthPlan[] } | null;
  training_plan: { generated_at: string; duration_months: number; plan: TrainingMonthPlan[] } | null;
  plan_versions: { plan_type: string; version: number; status: string; trigger: string; algorithm_version: string | null; created_at: string }[];
  target_history: { effective_date: string; calories: number; protein_g: number; carbs_g: number; fats_g: number; source: string; reason: string | null }[];
  checkins: { month_index: number; answers: Record<string, unknown>; weight_trend_kg: number | null; created_at: string }[];
  body_metrics: { date: string; weight_kg: number | null; body_fat_pct: number | null; waist_cm: number | null }[];
  activity: { date: string; activity_type: string; duration_minutes: number; intensity: string; estimated_kcal: number }[];
};

/** True when the signed-in account is an admin. Any failure (not signed in, function missing) reads as "no". */
export async function fetchIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const { data, error } = await supabase.rpc('admin_list_users');
  if (error) throw error;
  return (data ?? []) as AdminUserRow[];
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUserDetail> {
  const { data, error } = await supabase.rpc('admin_user_detail', { p_user: userId });
  if (error) throw error;
  return data as AdminUserDetail;
}

// ── Phase 2: sign-up / deletion log (supabase/migrations/0032_admin_events.sql) ──

export type AdminEvent = {
  id: number;
  kind: 'signup' | 'deletion';
  user_id: string;
  email: string | null;
  name: string | null;
  details: {
    provider?: string;
    backfill?: boolean;
    days_active?: number;
    had_diet_plan?: boolean;
    had_training_plan?: boolean;
    meals_logged?: number;
  };
  created_at: string;
  read_at: string | null;
  push_sent_at: string | null;
  email_sent_at: string | null;
  notify_error: string | null;
  user_exists: boolean;
};

export type AdminStats = {
  total_users: number;
  active_7d: number;
  signups_7d: number;
  signups_30d: number;
  deletions_30d: number;
  deletions_total: number;
  unread: number;
};

export async function fetchAdminEvents(limit = 50): Promise<AdminEvent[]> {
  const { data, error } = await supabase.rpc('admin_list_events', { p_limit: limit });
  if (error) throw error;
  return (data ?? []) as AdminEvent[];
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const { data, error } = await supabase.rpc('admin_stats');
  if (error) throw error;
  return data as AdminStats;
}

export async function markAdminEventsRead(): Promise<void> {
  const { error } = await supabase.rpc('admin_mark_events_read');
  if (error) throw error;
}

// ── Console access (migration 0033 + edge function admin-access) ──────────────────────────────────────────────

export type ConsoleAdmin = {
  user_id: string;
  email: string | null;
  name: string | null;
  granted_at: string;
  last_sign_in_at: string | null;
  is_self: boolean;
};

export async function fetchConsoleAdmins(): Promise<ConsoleAdmin[]> {
  const { data, error } = await supabase.rpc('admin_list_admins');
  if (error) throw new Error(error.message);
  return (data ?? []) as ConsoleAdmin[];
}

/** Gives console access to an email: an existing account becomes admin, a new email gets an invite. */
export async function grantConsoleAccess(email: string): Promise<'granted' | 'invited' | 'already'> {
  const { data, error } = await supabase.functions.invoke('admin-access', { body: { email } });
  if (error) {
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? error.message);
  }
  return (data as { status: 'granted' | 'invited' | 'already' }).status;
}

export async function revokeConsoleAccess(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_revoke_access', { p_user: userId });
  if (error) throw new Error(error.message);
}
