-- One row per photo of a meal read by the `analyze-meal` Edge Function, to hold each person to a daily limit
-- (the free Gemini tier's quota is shared by every user of the app). Written only by the function with the
-- service role: the app can read its own rows but can neither add nor delete them, so the limit can't be reset.
create table if not exists public.meal_photo_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists meal_photo_scans_user_day_idx on public.meal_photo_scans (user_id, created_at desc);

alter table public.meal_photo_scans enable row level security;

create policy "meal_photo_scans_select_own" on public.meal_photo_scans
  for select using (auth.uid() = user_id);

revoke all on public.meal_photo_scans from anon;
revoke insert, update, delete on public.meal_photo_scans from authenticated;
