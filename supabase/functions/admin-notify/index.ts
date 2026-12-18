// Tells the admins that someone signed up or deleted their account (see migrations/0032_admin_events.sql).
//
// Called only by the database (pg_net, from the auth.users triggers) with the same bearer secret as the
// reminder cron: NOTIFICATION_CRON_SECRET. Body: { event_id }.
//
// Two channels, each optional and independent:
//   • Web push to every subscription of every account in app_admins (VAPID keys, as dispatch-notifications).
//   • Email via Resend when RESEND_API_KEY is set. Recipients: ADMIN_NOTIFY_EMAIL (comma-separated) or,
//     if unset, the emails of the admin accounts. Sender: ADMIN_EMAIL_FROM, default "FitLab <onboarding@resend.dev>"
//     (Resend's test sender, which only delivers to the address that owns the Resend account).
import webpush from 'npm:web-push@3.6.7';
import { createServiceRoleClient } from '../_shared/supabase-client.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

type AdminEvent = {
  id: number;
  kind: 'signup' | 'deletion';
  user_id: string;
  email: string | null;
  name: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

const APP_URL = 'https://fitlab-training.vercel.app';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function when(iso: string) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function describe(event: AdminEvent, totalUsers: number) {
  const who = event.name?.trim() || event.email || 'Utente senza email';
  const provider = String(event.details.provider ?? 'email');
  const providerLabel = provider === 'apple' ? 'Apple' : provider === 'google' ? 'Google' : 'email e password';
  if (event.kind === 'signup') {
    return {
      title: 'Nuovo utente FitLab',
      body: `${who} si è appena iscritto. Ora siete ${totalUsers}.`,
      subject: `Nuovo utente FitLab: ${who}`,
      rows: [
        ['Nome', event.name?.trim() || '—'],
        ['Email', event.email ?? '—'],
        ['Accesso con', providerLabel],
        ['Data', when(event.created_at)],
        ['Utenti totali', String(totalUsers)],
      ],
    };
  }
  const d = event.details;
  const plans = [d.had_diet_plan ? 'dieta' : null, d.had_training_plan ? 'allenamento' : null].filter(Boolean).join(' e ') || 'nessuno';
  return {
    title: 'Account FitLab eliminato',
    body: `${who} ha eliminato l’account dopo ${d.days_active ?? '?'} giorni. Restano ${totalUsers} utenti.`,
    subject: `Account eliminato: ${who}`,
    rows: [
      ['Nome', event.name?.trim() || '—'],
      ['Email', event.email ?? '—'],
      ['Iscritto il', d.signed_up_at ? when(String(d.signed_up_at)) : '—'],
      ['Ultimo accesso', d.last_sign_in_at ? when(String(d.last_sign_in_at)) : '—'],
      ['Giorni nell’app', String(d.days_active ?? '—')],
      ['Piani FitLab', plans],
      ['Pasti tracciati', String(d.meals_logged ?? 0)],
      ['Eliminato il', when(event.created_at)],
      ['Utenti rimasti', String(totalUsers)],
    ],
  };
}

function emailHtml(title: string, rows: string[][]) {
  const lines = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:10px 0;color:#8a8a8a;font-size:13px;border-bottom:1px solid #eeeeee;width:42%">${escapeHtml(k)}</td>` +
        `<td style="padding:10px 0;color:#111111;font-size:14px;border-bottom:1px solid #eeeeee">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  return `<!doctype html><html><body style="margin:0;background:#f4f4f4;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;padding:32px">
<tr><td style="font-size:12px;letter-spacing:1.5px;color:#8a8a8a;font-family:Menlo,monospace">FITLAB · CONSOLE</td></tr>
<tr><td style="font-size:24px;font-weight:600;color:#111111;padding:8px 0 20px">${escapeHtml(title)}</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines}</table></td></tr>
<tr><td style="padding-top:28px"><a href="${APP_URL}/admin" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:999px">Apri la console</a></td></tr>
</table></td></tr></table></body></html>`;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'POST required' }, 405);
  const secret = Deno.env.get('NOTIFICATION_CRON_SECRET');
  if (!secret || request.headers.get('Authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401);

  const body = await request.json().catch(() => ({}));
  const eventId = Number(body?.event_id);
  if (!Number.isFinite(eventId)) return json({ error: 'event_id required' }, 400);

  const db = createServiceRoleClient();
  const { data: event, error } = await db.from('admin_events').select('*').eq('id', eventId).maybeSingle<AdminEvent & { push_sent_at: string | null; email_sent_at: string | null }>();
  if (error || !event) return json({ error: error?.message ?? 'event not found' }, 404);

  // The signup trigger runs before the profile gets its name from the questionnaire; use it if it is there.
  if (event.kind === 'signup' && !event.name) {
    const { data: profile } = await db.from('profiles').select('name').eq('user_id', event.user_id).maybeSingle();
    if (profile?.name?.trim()) event.name = profile.name.trim();
  }

  const { data: admins } = await db.from('app_admins').select('user_id');
  const adminIds = (admins ?? []).map((a) => a.user_id as string);
  const { data: usersPage } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const allUsers = usersPage?.users ?? [];
  // A deletion trigger fires before the row is gone: don't count the leaving user.
  const totalUsers = allUsers.filter((u) => !(event.kind === 'deletion' && u.id === event.user_id)).length;
  const text = describe(event, totalUsers);
  const errors: string[] = [];
  const update: Record<string, string> = {};

  // 1. Push
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!event.push_sent_at && publicKey && privateKey && adminIds.length) {
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@fitlab-training.vercel.app', publicKey, privateKey);
    const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', adminIds);
    let delivered = 0;
    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title: text.title, body: text.body, url: '/admin' }),
          { TTL: 86_400 },
        );
        delivered++;
      } catch (pushError) {
        const status = (pushError as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('id', sub.id);
        else errors.push(`push ${status ?? ''}`.trim());
      }
    }
    if (delivered) update.push_sent_at = new Date().toISOString();
    else if (!subs?.length) errors.push('no admin push subscription');
  }

  // 2. Email
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!event.email_sent_at && resendKey) {
    const configured = (Deno.env.get('ADMIN_NOTIFY_EMAIL') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const recipients = configured.length
      ? configured
      : allUsers.filter((u) => adminIds.includes(u.id) && u.email).map((u) => u.email as string);
    if (recipients.length) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: Deno.env.get('ADMIN_EMAIL_FROM') ?? 'FitLab <onboarding@resend.dev>',
          to: recipients,
          subject: text.subject,
          html: emailHtml(text.title, text.rows),
          text: [text.title, '', ...text.rows.map(([k, v]) => `${k}: ${v}`), '', `${APP_URL}/admin`].join('\n'),
        }),
      });
      if (res.ok) update.email_sent_at = new Date().toISOString();
      else errors.push(`email ${res.status} ${(await res.text()).slice(0, 160)}`);
    } else errors.push('no email recipient');
  } else if (!resendKey) errors.push('RESEND_API_KEY not set');

  await db
    .from('admin_events')
    .update({ ...update, name: event.name, notify_error: errors.length ? errors.join(' · ').slice(0, 300) : null })
    .eq('id', event.id);

  return json({ ok: true, ...update, errors });
});
