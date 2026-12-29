-- Allow public student profiles to show biographies up to the app's 5,000-word limit.
-- Preserve the existing self-or-accepted-friends visibility rule.

create or replace function public.get_public_profile(target_user_id uuid)
returns table(
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_about text,
  profile_status text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    left(coalesce(p.profile_about, ''), 100000),
    left(coalesce(p.profile_status, 'Ready to study'), 80)
  from public.profiles p
  where auth.uid() is not null
    and p.id = target_user_id
    and (
      p.id = auth.uid()
      or exists (
        select 1
        from public.friendships f
        where f.status = 'accepted'
          and (
            (f.user_a = auth.uid() and f.user_b = p.id)
            or (f.user_b = auth.uid() and f.user_a = p.id)
          )
      )
    );
$function$;

revoke all on function public.get_public_profile(uuid) from public, anon;
grant execute on function public.get_public_profile(uuid) to authenticated;
