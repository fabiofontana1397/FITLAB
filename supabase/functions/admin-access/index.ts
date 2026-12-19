// Console access: an admin gives another person access to the FitLab console by email.
//
// Identity comes only from the caller's JWT, and the caller must already be an admin (is_admin() under their own
// token). Then, with the service role:
//   • the email has a FitLab account → it is added to app_admins;
//   • it has none → Supabase sends an invite email; the link opens /admin/invito, where the person chooses a password.
// Body: { email }. Answer: { status: 'granted' | 'invited' | 'already' }.
import { handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { createServiceRoleClient, createUserScopedClient, getAuthenticatedUser } from '../_shared/supabase-client.ts';

const APP_URL = 'https://fitlab-training.vercel.app';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return jsonResponse({ error: 'method not allowed' }, { status: 405 });

  let caller;
  let userClient;
  try {
    userClient = createUserScopedClient(req);
    caller = await getAuthenticatedUser(userClient);
  } catch {
    return jsonResponse({ error: 'unauthorized' }, { status: 401 });
  }
  const { data: isAdmin, error: adminError } = await userClient.rpc('is_admin');
  if (adminError || isAdmin !== true) return jsonResponse({ error: 'not authorized' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return jsonResponse({ error: 'Email non valida' }, { status: 400 });

  const admin = createServiceRoleClient();
  const { data: existingId, error: findError } = await admin.rpc('admin_find_user_id', { p_email: email });
  if (findError) return jsonResponse({ error: findError.message }, { status: 500 });

  let userId = existingId as string | null;
  let status: 'granted' | 'invited' | 'already' = 'granted';

  if (!userId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${APP_URL}/admin/invito`,
      data: { invited_to: 'console', invited_by: caller.email ?? caller.id },
    });
    if (error || !data.user) return jsonResponse({ error: error?.message ?? 'Invito non inviato' }, { status: 500 });
    userId = data.user.id;
    status = 'invited';
  } else {
    const { data: row } = await admin.from('app_admins').select('user_id').eq('user_id', userId).maybeSingle();
    if (row) status = 'already';
  }

  if (status !== 'already') {
    const { error: insertError } = await admin.from('app_admins').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (insertError) return jsonResponse({ error: insertError.message }, { status: 500 });
  }
  return jsonResponse({ status, user_id: userId });
});
