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
create policy "Users can read their own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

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
    p.id,
    case when p.show_name_avatar then coalesce(nullif(p.display_name,''),nullif(p.username,''),'Student')
      else 'Student ' || (1000 + (abs(hashtext(p.id::text)) % 9000))::text end,
    case when p.show_name_avatar then p.username else null end,
    case when p.show_name_avatar then p.avatar_url else null end,
    case when p.show_streak_xp then coalesce(p.weekly_xp,0) else 0 end,
    p.weekly_league,
    case when p.show_streak_xp then coalesce(p.current_streak,0) else 0 end,
    case when p.show_streak_xp then coalesce(p.longest_streak,0) else 0 end
  from public.profiles p
  where auth.uid() is not null
    and p.leaderboard_opt_in is true
    and p.consent_set_at is not null
    and (
      (p.birth_year is not null and p.birth_year <= extract(year from now())::integer - 16)
      or p.guardian_consent_at is not null
    )
  order by p.weekly_league, p.weekly_xp desc
  limit 200;
$$;

revoke all on function public.get_weekly_leaderboard() from public, anon;
grant execute on function public.get_weekly_leaderboard() to authenticated;
