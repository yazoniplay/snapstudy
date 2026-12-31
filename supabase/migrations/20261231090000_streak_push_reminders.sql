-- Server push for people who have stopped opening the app.
-- The phone schedules its own reminders for seven days after it was last seen,
-- so the server only takes over once those have run out.

create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  language text not null default 'en',
  timezone text not null default 'UTC',
  last_seen_at timestamptz not null default now(),
  last_sent_on date
);
create index if not exists push_tokens_user_id_idx on public.push_tokens(user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
grant select, insert, update, delete on public.push_tokens to service_role;

-- Writes go through these functions so that a phone that changes account moves with it.
create or replace function public.register_push_token(p_token text, p_language text, p_timezone text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in to register for reminders'; end if;
  if p_token is null or length(p_token) > 200 or p_token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'Invalid push token';
  end if;
  insert into public.push_tokens as t (token, user_id, language, timezone)
  values (
    p_token,
    v_user,
    case when p_language ~ '^[a-z]{2}$' then p_language else 'en' end,
    case when exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then p_timezone else 'UTC' end
  )
  on conflict (token) do update
    set user_id = excluded.user_id, language = excluded.language, timezone = excluded.timezone, last_seen_at = now();
  delete from public.push_tokens where user_id = v_user and token not in (
    select token from public.push_tokens where user_id = v_user order by last_seen_at desc limit 10
  );
end $$;

create or replace function public.remove_push_token(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

-- Picks the phones whose local time is 19:00 on day 7, 8, 10, 14, 21 or 30 away,
-- and marks them in the same statement so a repeated run cannot send twice.
create or replace function public.claim_due_push_reminders(p_now timestamptz default now())
returns table (token text, language text) language sql security definer set search_path = '' as $$
  update public.push_tokens t
     set last_sent_on = (p_now at time zone t.timezone)::date
   where extract(hour from p_now at time zone t.timezone) = 19
     and (p_now at time zone t.timezone)::date - (t.last_seen_at at time zone t.timezone)::date in (7, 8, 10, 14, 21, 30)
     and t.last_sent_on is distinct from (p_now at time zone t.timezone)::date
  returning t.token, t.language;
$$;

revoke all on function public.register_push_token(text, text, text) from public, anon;
revoke all on function public.remove_push_token(text) from public, anon;
revoke all on function public.claim_due_push_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.register_push_token(text, text, text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;
grant execute on function public.claim_due_push_reminders(timestamptz) to service_role;

-- The scheduler proves itself to the sender with a secret generated here, never committed.
create table if not exists public.server_secrets (name text primary key, value text not null);
alter table public.server_secrets enable row level security;
revoke all on public.server_secrets from anon, authenticated;
grant select on public.server_secrets to service_role;
insert into public.server_secrets (name, value)
values ('cron', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule('send-streak-reminders', '0 * * * *', $job$
  select net.http_post(
    url := 'https://thqxjxrtcvcrnqnnmjzi.supabase.co/functions/v1/send-streak-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select value from public.server_secrets where name = 'cron')
    ),
    body := '{}'::jsonb
  );
$job$);
