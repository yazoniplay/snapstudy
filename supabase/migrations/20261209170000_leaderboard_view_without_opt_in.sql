-- Viewing the leaderboard must not require the viewer to publish their own profile.
-- Only participating entries must meet the existing opt-in, age and consent checks.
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
    case when p.id = auth.uid() then p.id else md5(p.id::text)::uuid end,
    case
      when p.show_name_avatar then coalesce(nullif(p.display_name, ''), nullif(p.username, ''), 'Student')
      else 'Student ' || (1000 + mod(abs(hashtextextended(p.id::text, 0)), 9000))::text
    end,
    null::text,
    case when p.show_name_avatar then p.avatar_url else null end,
    case when p.show_streak_xp then coalesce(p.weekly_xp, 0) else null end,
    p.weekly_league,
    case when p.show_streak_xp then coalesce(p.current_streak, 0) else null end,
    case when p.show_streak_xp then coalesce(p.longest_streak, 0) else null end
  from public.profiles p
  where auth.uid() is not null
    and p.leaderboard_opt_in is true
    and p.consent_set_at is not null
    and (
      (p.birth_year is not null and p.birth_year <= extract(year from now())::integer - 17)
      or p.guardian_consent_at is not null
    )
    and p.weekly_league = (
      select viewer.weekly_league
      from public.profiles viewer
      where viewer.id = auth.uid()
    )
  order by p.weekly_xp desc, p.created_at asc
  limit 200;
$$;

revoke all on function public.get_weekly_leaderboard() from public, anon;
grant execute on function public.get_weekly_leaderboard() to authenticated;
