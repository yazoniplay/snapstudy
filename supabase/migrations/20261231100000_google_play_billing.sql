-- One row per user, written by two payment providers. A late "cancelled" or "expired" event
-- from one must not wipe a subscription that is still paid for with the other.
create or replace function public.protect_paid_subscription()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'active' and old.current_period_end > now()
     and new.provider is distinct from old.provider and new.status <> 'active' then
    return null;
  end if;
  return new;
end $$;

drop trigger if exists protect_paid_subscription on public.user_subscriptions;
create trigger protect_paid_subscription
  before update on public.user_subscriptions
  for each row execute function public.protect_paid_subscription();

-- Renewals, cancellations and refunds. Uses the scheduler secret from the reminders migration.
select cron.schedule('refresh-play-subscriptions', '30 * * * *', $job$
  select net.http_post(
    url := 'https://thqxjxrtcvcrnqnnmjzi.supabase.co/functions/v1/play-billing',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select value from public.server_secrets where name = 'cron')
    ),
    body := '{}'::jsonb
  );
$job$);
