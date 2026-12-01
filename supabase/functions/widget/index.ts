// Serves the "Calorie di oggi" widget to a widget that lives outside the app (Scriptable on iPhone): GET
// /functions/v1/widget?token=<secret> → the entry of the timeline that applies now (see widget_snapshots).
// No login: the secret token in the link is the key, and the user can replace it from Impostazioni.
import { createServiceRoleClient } from '../_shared/supabase-client.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Entry = { date: string; props: Record<string, unknown> };

Deno.serve(async (request) => {
  if (request.method !== 'GET') return json({ error: 'GET required' }, 405);
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!UUID.test(token)) return json({ error: 'Link del widget non valido' }, 401);

  const db = createServiceRoleClient();
  const { data, error } = await db.from('widget_snapshots').select('entries, updated_at').eq('token', token).maybeSingle();
  if (error) return json({ error: 'Errore del server' }, 500);
  if (!data) return json({ error: 'Link del widget non valido' }, 401);

  // The last entry whose time has come (entries are in time order); the first one if none has yet.
  const entries = (Array.isArray(data.entries) ? data.entries : []) as Entry[];
  const now = Date.now();
  let current: Entry | undefined = entries[0];
  for (const entry of entries) {
    if (new Date(entry.date).getTime() <= now) current = entry;
    else break;
  }
  if (!current) return json({ props: { state: 'off' }, updatedAt: data.updated_at });

  // Ask Scriptable to come back at the next entry (or in 15 minutes).
  const next = entries.find((e) => new Date(e.date).getTime() > now);
  return json({ props: current.props, updatedAt: data.updated_at, refreshAfter: next?.date ?? new Date(now + 15 * 60_000).toISOString() });
});
