-- The leaderboard ranked by profiles.weekly_xp, but nothing ever writes that column, so every
-- student showed 0 XP. XP actually lives in each student's synced gamification data
-- (user_study_data, key 'gamification:v1', an `events` array of {xp, date, ...}).
-- Compute this week's XP from those events instead, and stop showing a stale streak once a
-- student has missed a day (profiles.current_streak is only updated when they study).
--
-- Written defensively: users can write their own study data, so malformed values must never make
-- this function error for everyone. Dates compare as ISO text, xp is validated before casting, and
-- one student's weekly total is capped.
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
  with bounds as (
    select
      date_trunc('week', now() at time zone 'Europe/Stockholm')::date as week_start,
      (now() at time zone 'Europe/Stockholm')::date as today
  ),
  week_xp as (
    select
      d.user_id,
      least(50000, coalesce(sum(
        case when (e.value ->> 'xp') ~ '^[0-9]{1,6}$' then (e.value ->> 'xp')::integer else 0 end
      ), 0))::integer as xp
    from public.user_study_data d
    cross join bounds b
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(d.data_value -> 'events') = 'array' then d.data_value -> 'events' else '[]'::jsonb end
    ) as e(value)
    where d.data_key = 'gamification:v1'
      and (e.value ->> 'date') >= b.week_start::text
      and (e.value ->> 'date') <= b.today::text
    group by d.user_id
  )
  select
    case when p.id = auth.uid() then p.id else md5(p.id::text)::uuid end,
    case
      when p.show_name_avatar then coalesce(nullif(p.display_name, ''), nullif(p.username, ''), 'Student')
      else 'Student ' || (1000 + mod(abs(hashtextextended(p.id::text, 0)), 9000))::text
    end,
    null::text,
    case when p.show_name_avatar then p.avatar_url else null end,
    case when p.show_streak_xp then coalesce(w.xp, 0) else null end,
    p.weekly_league,
    case
      when p.show_streak_xp then
        case when p.last_study_date >= b.today - 1 then coalesce(p.current_streak, 0) else 0 end
      else null
    end,
    case when p.show_streak_xp then coalesce(p.longest_streak, 0) else null end
  from public.profiles p
  cross join bounds b
  left join week_xp w on w.user_id = p.id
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
  order by coalesce(w.xp, 0) desc, p.created_at asc
  limit 200;
$$;

revoke all on function public.get_weekly_leaderboard() from public, anon;
grant execute on function public.get_weekly_leaderboard() to authenticated;
