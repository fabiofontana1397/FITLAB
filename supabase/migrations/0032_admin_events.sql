-- Admin console, phase 2: a log of sign-ups and account deletions, with a push + email to the admins.
--
-- Triggers on auth.users write one row per event into admin_events and queue a call (pg_net) to the
-- `admin-notify` edge function, authorised with the same Vault secrets the reminder cron already uses
-- (fitlab_project_url, fitlab_notification_cron_secret). The call goes out only after the transaction
-- commits, so a sign-up that fails never notifies anyone. Every step is wrapped so that a problem here
-- can never block a sign-up or a deletion.
--
-- Deletions are logged BEFORE the auth row goes: the cascade would otherwise remove the profile first.
-- The log keeps email and name after deletion on purpose (it is the admin's record that the account
-- existed and was closed); it holds nothing else about the user.

create table if not exists public.admin_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('signup', 'deletion')),
  user_id uuid not null,           -- no FK: the row must outlive the deleted account
  email text,
  name text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  push_sent_at timestamptz,
  email_sent_at timestamptz,
  notify_error text
);

create index if not exists admin_events_created_at_idx on public.admin_events (created_at desc);

-- Clients never touch the table: the console reads it through the admin_* functions below.
alter table public.admin_events enable row level security;
revoke all on public.admin_events from anon, authenticated;

create or replace function public.admin_notify_event(p_event bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'fitlab_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'fitlab_notification_cron_secret';
  if v_url is null or v_secret is null then
    update public.admin_events set notify_error = 'vault secrets missing' where id = p_event;
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/admin-notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := jsonb_build_object('event_id', p_event)
  );
exception when others then
  update public.admin_events set notify_error = left(sqlerrm, 300) where id = p_event;
end;
$$;

revoke all on function public.admin_notify_event(bigint) from public, anon, authenticated;

create or replace function public.log_admin_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  begin
    insert into public.admin_events (kind, user_id, email, name, details)
    values (
      'signup',
      new.id,
      new.email,
      nullif(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name'), ''),
      jsonb_build_object('provider', coalesce(new.raw_app_meta_data ->> 'provider', 'email'))
    )
    returning id into v_id;
    perform public.admin_notify_event(v_id);
  exception when others then
    raise warning 'log_admin_signup: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.log_admin_deletion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  begin
    insert into public.admin_events (kind, user_id, email, name, details)
    select
      'deletion',
      old.id,
      old.email,
      nullif(p.name, ''),
      jsonb_build_object(
        'provider', coalesce(old.raw_app_meta_data ->> 'provider', 'email'),
        'signed_up_at', old.created_at,
        'last_sign_in_at', old.last_sign_in_at,
        'days_active', greatest(0, (current_date - old.created_at::date)),
        'had_diet_plan', exists (select 1 from public.diet_plans d where d.user_id = old.id),
        'had_training_plan', exists (select 1 from public.training_plans t where t.user_id = old.id),
        'meals_logged', (select count(*) from public.meal_entries m where m.user_id = old.id)
      )
    from (select 1) one
    left join public.profiles p on p.user_id = old.id
    returning id into v_id;
    perform public.admin_notify_event(v_id);
  exception when others then
    raise warning 'log_admin_deletion: %', sqlerrm;
  end;
  return old;
end;
$$;

revoke all on function public.log_admin_signup() from public, anon, authenticated;
revoke all on function public.log_admin_deletion() from public, anon, authenticated;

drop trigger if exists on_auth_user_signup_admin_event on auth.users;
create trigger on_auth_user_signup_admin_event
  after insert on auth.users
  for each row execute function public.log_admin_signup();

drop trigger if exists on_auth_user_deletion_admin_event on auth.users;
create trigger on_auth_user_deletion_admin_event
  before delete on auth.users
  for each row execute function public.log_admin_deletion();

-- Console API ------------------------------------------------------------------------------------

create or replace function public.admin_list_events(p_limit int default 50)
returns table (
  id bigint,
  kind text,
  user_id uuid,
  email text,
  name text,
  details jsonb,
  created_at timestamptz,
  read_at timestamptz,
  push_sent_at timestamptz,
  email_sent_at timestamptz,
  notify_error text,
  user_exists boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  select e.id, e.kind, e.user_id, e.email, coalesce(nullif(p.name, ''), e.name), e.details, e.created_at, e.read_at,
         e.push_sent_at, e.email_sent_at, e.notify_error, exists (select 1 from auth.users u where u.id = e.user_id)
  from public.admin_events e
  left join public.profiles p on p.user_id = e.user_id
  order by e.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 500));
end;
$$;

-- Headline numbers for the console. "Active" = signed in within the last 7 days.
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total_users', (select count(*) from auth.users),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'signups_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'signups_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'deletions_30d', (select count(*) from public.admin_events where kind = 'deletion' and created_at > now() - interval '30 days'),
    'deletions_total', (select count(*) from public.admin_events where kind = 'deletion'),
    'unread', (select count(*) from public.admin_events where read_at is null)
  );
end;
$$;

create or replace function public.admin_mark_events_read()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  update public.admin_events set read_at = now() where read_at is null;
end;
$$;

revoke all on function public.admin_list_events(int) from public, anon;
revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_mark_events_read() from public, anon;
grant execute on function public.admin_list_events(int) to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_mark_events_read() to authenticated;

-- Backfill: the accounts that already exist appear in the log as past sign-ups, already read and
-- never notified, so the console starts with the full history.
insert into public.admin_events (kind, user_id, email, name, details, created_at, read_at)
select 'signup', u.id, u.email, nullif(p.name, ''), jsonb_build_object('provider', coalesce(u.raw_app_meta_data ->> 'provider', 'email'), 'backfill', true),
       u.created_at, now()
from auth.users u
left join public.profiles p on p.user_id = u.id
where not exists (select 1 from public.admin_events e where e.user_id = u.id and e.kind = 'signup');
