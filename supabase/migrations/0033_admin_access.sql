-- Console access management: the admins (app_admins) can see who else has access, give it to someone by email and take
-- it away. Giving access to an email with no FitLab account sends a Supabase invite (edge function admin-access,
-- service role), so console users never go through the app's sign-up.

create or replace function public.admin_list_admins()
returns table (
  user_id uuid,
  email text,
  name text,
  granted_at timestamptz,
  last_sign_in_at timestamptz,
  is_self boolean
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
  select a.user_id, u.email::text, nullif(p.name, ''), a.created_at, u.last_sign_in_at, a.user_id = auth.uid()
  from public.app_admins a
  join auth.users u on u.id = a.user_id
  left join public.profiles p on p.user_id = a.user_id
  order by a.created_at;
end;
$$;

create or replace function public.admin_revoke_access(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'cannot revoke yourself' using errcode = '42501';
  end if;
  delete from public.app_admins where user_id = p_user;
end;
$$;

-- Used only by the admin-access edge function (service role): finds an account by email, case-insensitive.
create or replace function public.admin_find_user_id(p_email text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
$$;

revoke all on function public.admin_list_admins() from public, anon;
revoke all on function public.admin_revoke_access(uuid) from public, anon;
revoke all on function public.admin_find_user_id(text) from public, anon, authenticated;
grant execute on function public.admin_list_admins() to authenticated;
grant execute on function public.admin_revoke_access(uuid) to authenticated;
