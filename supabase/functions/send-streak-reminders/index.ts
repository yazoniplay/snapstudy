import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { batches, buildMessages, deadTokens, type DueToken } from "../_shared/reminder-push.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// Called hourly by pg_cron. There is no user session, so it checks the scheduler's secret instead.
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Not configured" }, 503);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: secret, error: secretError } = await admin.from("server_secrets").select("value").eq("name", "cron").single();
  if (secretError || !secret) return json({ error: "Not configured" }, 503);
  if (req.headers.get("x-cron-secret") !== secret.value) return json({ error: "Unauthorized" }, 401);

  const { data: due, error } = await admin.rpc("claim_due_push_reminders");
  if (error) {
    console.error("Could not select due reminders", error.message);
    return json({ error: "Could not select reminders" }, 500);
  }

  let sent = 0;
  for (const batch of batches(buildMessages((due ?? []) as DueToken[]))) {
    // A failed batch is logged and skipped: a missed nudge is better than a repeated one.
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(batch),
    }).catch(() => null);
    if (!response?.ok) {
      console.error("Expo push request failed", response?.status);
      continue;
    }
    const tickets = (await response.json())?.data ?? [];
    sent += batch.length;
    const dead = deadTokens(batch, tickets);
    if (dead.length) await admin.from("push_tokens").delete().in("token", dead);
  }
  return json({ sent });
});
