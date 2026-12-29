-- Allow public student profiles to show biographies up to the app's 5,000-word limit.
-- Keep the existing narrowly-scoped SECURITY DEFINER RPC so profile RLS is not bypassed
-- by granting broad SELECT access to the profiles table.

create or replace function public.get_public_profile(target_user_id uuid)
returns table(
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_about text,
  profile_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to view student profiles.';
  end if;
  if target_user_id is null or not exists (
    select 1 from public.profiles p where p.id = target_user_id
  ) then
    raise exception 'That student profile could not be found.';
  end if;

  return query
    select
      p.id,
      p.username,
      p.display_name,
      p.avatar_url,
      left(coalesce(p.profile_about, ''), 100000),
      left(coalesce(p.profile_status, 'Ready to study'), 80)
    from public.profiles p
    where p.id = target_user_id;
end;
$$;

revoke all on function public.get_public_profile(uuid) from public, anon;
grant execute on function public.get_public_profile(uuid) to authenticated;
