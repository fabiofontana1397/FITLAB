-- What the "Calorie di oggi" widget shows, published by the app so a widget outside it (Scriptable on iPhone, for
-- the web version that can't ship a native widget) can read it. One row per user: the timeline the app computed
-- (one entry per quarter of an hour until midnight, see src/widgets/widget-sync.tsx) and a secret token that lets
-- the `widget` Edge Function serve it without a login.
create table if not exists public.widget_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  entries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.widget_snapshots enable row level security;

create policy "widget_snapshots_select_own" on public.widget_snapshots
  for select using (auth.uid() = user_id);
create policy "widget_snapshots_insert_own" on public.widget_snapshots
  for insert with check (auth.uid() = user_id);
create policy "widget_snapshots_update_own" on public.widget_snapshots
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "widget_snapshots_delete_own" on public.widget_snapshots
  for delete using (auth.uid() = user_id);

-- The client may write the timeline but never choose its token (a new one comes from rotate_widget_token).
revoke all on public.widget_snapshots from anon;
revoke insert, update on public.widget_snapshots from authenticated;
grant insert (user_id, entries, updated_at), update (user_id, entries, updated_at) on public.widget_snapshots to authenticated;

-- A new secret link for the widget: the old one stops working at once.
create or replace function public.rotate_widget_token()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_token uuid := gen_random_uuid();
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.widget_snapshots set token = new_token where user_id = auth.uid();
  return new_token;
end;
$$;

revoke all on function public.rotate_widget_token() from public, anon;
grant execute on function public.rotate_widget_token() to authenticated;
