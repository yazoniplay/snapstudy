alter table public.profiles
  add column if not exists consent_set_at timestamptz,
  add column if not exists show_name_avatar boolean not null default false,
  add column if not exists show_streak_xp boolean not null default false,
  add column if not exists birth_year integer,
  add column if not exists guardian_consent_at timestamptz,
  add column if not exists weekly_xp integer not null default 0,
  add column if not exists weekly_league text not null default 'Bronze'
    check (weekly_league in ('Bronze','Silver','Gold','Platinum','Diamond'));

alter table public.profiles alter column leaderboard_opt_in set default false;
update public.profiles
set leaderboard_opt_in=false,
    show_name_avatar=false,
    show_streak_xp=false
where consent_set_at is null;

drop policy if exists "Public leaderboard profiles are visible" on public.profiles;
drop policy if exists "Authenticated users can read eligible profiles" on public.profiles;
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.get_weekly_leaderboard()
returns table(
  id uuid,
  display_name text,
  username text,
  avatar_url text,
  weekly_xp integer,
  league text,
  current_streak integer,
  longest_streak integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when p.id=auth.uid() then p.id else md5(p.id::text)::uuid end,
    case when p.show_name_avatar then coalesce(nullif(p.display_name,''),nullif(p.username,''),'Student')
      else 'Student ' || (1000 + mod(abs(hashtextextended(p.id::text,0)),9000))::text end,
    case when p.show_name_avatar then p.username else null end,
    case when p.show_name_avatar then p.avatar_url else null end,
    case when p.show_streak_xp then coalesce(p.weekly_xp,0) else null end,
    p.weekly_league,
    case when p.show_streak_xp then coalesce(p.current_streak,0) else null end,
    case when p.show_streak_xp then coalesce(p.longest_streak,0) else null end
  from public.profiles p
  where auth.uid() is not null
    and p.leaderboard_opt_in is true
    and p.consent_set_at is not null
    and (
      (p.birth_year is not null and p.birth_year <= extract(year from now())::integer - 17)
      or p.guardian_consent_at is not null
    )
    and exists (
      select 1 from public.profiles viewer
      where viewer.id=auth.uid()
        and viewer.leaderboard_opt_in is true
        and viewer.consent_set_at is not null
        and ((viewer.birth_year is not null and viewer.birth_year <= extract(year from now())::integer - 17) or viewer.guardian_consent_at is not null)
    )
    and p.weekly_league=(select viewer.weekly_league from public.profiles viewer where viewer.id=auth.uid())
  order by p.weekly_xp desc
  limit 200;
$$;

revoke all on function public.get_weekly_leaderboard() from public, anon;
grant execute on function public.get_weekly_leaderboard() to authenticated;

-- Public profile details are available only to the owner or an accepted friend.
create or replace function public.get_public_profile(target_user_id uuid)
returns table(id uuid, username text, display_name text, avatar_url text, profile_about text, profile_status text)
language sql stable security definer set search_path = ''
as $$
 select p.id,p.username,p.display_name,p.avatar_url,left(coalesce(p.profile_about,''),160),left(coalesce(p.profile_status,'Ready to study'),80)
 from public.profiles p
 where auth.uid() is not null and p.id=target_user_id
 and (p.id=auth.uid() or exists(
   select 1 from public.friendships f
   where f.status='accepted' and ((f.user_a=auth.uid() and f.user_b=p.id) or (f.user_b=auth.uid() and f.user_a=p.id))
 ));
$$;
revoke all on function public.get_public_profile(uuid) from public, anon;
grant execute on function public.get_public_profile(uuid) to authenticated;

create or replace function public.search_social_profiles(search_term text)
returns table(id uuid, username text, display_name text, avatar_url text)
language plpgsql stable security definer set search_path = ''
as $$
begin
 if auth.uid() is null then raise exception 'Sign in to find friends.'; end if;
 if length(trim(coalesce(search_term,''))) < 2 then return; end if;
 return query
 select p.id,p.username,p.display_name,p.avatar_url
 from public.profiles p
 where p.id<>auth.uid() and p.leaderboard_opt_in is true and p.consent_set_at is not null
 and (coalesce(p.username,'') ilike '%'||trim(search_term)||'%' or coalesce(p.display_name,'') ilike '%'||trim(search_term)||'%')
 order by case when lower(coalesce(p.username,''))=lower(trim(search_term)) then 0 else 1 end,p.display_name
 limit 20;
end;
$$;
revoke all on function public.search_social_profiles(text) from public, anon;
grant execute on function public.search_social_profiles(text) to authenticated;

create or replace function public.get_social_profiles(target_ids uuid[])
returns table(id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = ''
as $$
 select p.id,p.username,p.display_name,p.avatar_url
 from public.profiles p
 where auth.uid() is not null
 and p.id=any(coalesce(target_ids,array[]::uuid[]))
 and exists(
   select 1 from public.friendships f
   where f.status='accepted' and ((f.user_a=auth.uid() and f.user_b=p.id) or (f.user_b=auth.uid() and f.user_a=p.id))
 );
$$;
revoke all on function public.get_social_profiles(uuid[]) from public, anon;
grant execute on function public.get_social_profiles(uuid[]) to authenticated;

create or replace function public.suggest_social_profiles(limit_count integer default 8)
returns table(id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = ''
as $$
 select p.id,p.username,p.display_name,p.avatar_url
 from public.profiles p
 where auth.uid() is not null and p.id<>auth.uid()
 and p.leaderboard_opt_in is true and p.consent_set_at is not null
 and not exists(select 1 from public.friendships f where (f.user_a=auth.uid() and f.user_b=p.id) or (f.user_b=auth.uid() and f.user_a=p.id))
 order by p.display_name nulls last,p.username
 limit greatest(1,least(coalesce(limit_count,8),20));
$$;
revoke all on function public.suggest_social_profiles(integer) from public, anon;
grant execute on function public.suggest_social_profiles(integer) to authenticated;

alter table public.profiles
  add column if not exists ai_coach_consent_at timestamptz,
  add column if not exists ai_coach_consent_version text,
  add column if not exists ai_coach_consent_accepted boolean not null default false,
  add column if not exists ai_coach_session_topics_opt_in boolean not null default false;
