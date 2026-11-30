-- Run after applying 20261130100000_privacy_consent_leaderboard.sql
-- This integration test uses Supabase roles and existing profile rows.
begin;

-- Anonymous clients must not see any profile rows (permission denial is also safe).
set local role anon;
do $$
declare visible_rows bigint := 0;
begin
  begin
    select count(*) into visible_rows from public.profiles;
  exception when insufficient_privilege then
    visible_rows := 0;
  end;
  if visible_rows <> 0 then
    raise exception 'Anonymous role can read % profile rows', visible_rows;
  end if;
end $$;
reset role;

-- Select test identities using service_role, then test them as authenticated.
set local role service_role;
create temporary table privacy_test_ids as
select
  (select id from public.profiles where consent_set_at is null or leaderboard_opt_in is false limit 1) as opted_out_user,
  (select id from public.profiles where show_name_avatar is false limit 1) as hidden_profile,
  (select id from public.profiles where leaderboard_opt_in is true and consent_set_at is not null
    and ((birth_year is not null and birth_year <= extract(year from now())::integer - 17) or guardian_consent_at is not null)
    limit 1) as opted_in_viewer,
  (select id from public.profiles where leaderboard_opt_in is false or consent_set_at is null limit 1) as opted_out_target;
do $$
begin
  if exists(select 1 from public.profiles where consent_set_at is null and leaderboard_opt_in is true) then
    raise exception 'A profile with consent_set_at NULL is enrolled in the leaderboard';
  end if;
end $$;
reset role;

set local role authenticated;
do $$
declare viewer_id uuid; target_id uuid; visible_rows bigint;
begin
  select opted_out_user,hidden_profile into viewer_id,target_id from pg_temp.privacy_test_ids;
  if viewer_id is not null then
    perform set_config('request.jwt.claim.sub',viewer_id::text,true);
    select count(*) into visible_rows from public.get_weekly_leaderboard();
    if visible_rows <> 0 then
      raise exception 'An opted-out viewer can see leaderboard rows';
    end if;
  end if;
  if opted_in_id is not null and opted_out_id is not null then
    perform set_config('request.jwt.claim.sub',opted_in_id::text,true);
    if exists(select 1 from public.get_weekly_leaderboard() where id=md5(opted_out_id::text)::uuid or id=opted_out_id) then
      raise exception 'An opted-out profile appears on the leaderboard';
    end if;
  end if;
  if viewer_id is not null and target_id is not null and viewer_id <> target_id then
    perform set_config('request.jwt.claim.sub',viewer_id::text,true);
    select count(*) into visible_rows from public.profiles where id=target_id;
    if visible_rows <> 0 then
      raise exception 'A user can read another profile row containing hidden fields';
    end if;
  end if;
end $$;
reset role;

rollback;
