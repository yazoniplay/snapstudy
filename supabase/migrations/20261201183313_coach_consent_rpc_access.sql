create or replace function public.get_ai_coach_consent()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Sign in required'; end if;
  select jsonb_build_object(
    'accepted',p.ai_coach_consent_accepted,
    'version',p.ai_coach_consent_version,
    'sessionTopicsOptIn',p.ai_coach_session_topics_opt_in
  ) into v_result
  from public.profiles p
  where p.id=v_user_id;
  if v_result is null then raise exception 'Profile not found'; end if;
  return v_result;
end;
$$;

create or replace function public.save_ai_coach_consent(
  p_accepted boolean,
  p_session_topics_opt_in boolean,
  p_version text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Sign in required'; end if;
  if p_version is null or length(p_version)>40 then raise exception 'Invalid consent version'; end if;
  update public.profiles
  set ai_coach_consent_at=now(),
      ai_coach_consent_version=p_version,
      ai_coach_consent_accepted=coalesce(p_accepted,false),
      ai_coach_session_topics_opt_in=coalesce(p_accepted,false) and coalesce(p_session_topics_opt_in,false),
      updated_at=now()
  where id=v_user_id;
  if not found then raise exception 'Profile not found'; end if;
  return true;
end;
$$;

revoke all on function public.get_ai_coach_consent() from public,anon;
grant execute on function public.get_ai_coach_consent() to authenticated;
revoke all on function public.save_ai_coach_consent(boolean,boolean,text) from public,anon;
grant execute on function public.save_ai_coach_consent(boolean,boolean,text) to authenticated;