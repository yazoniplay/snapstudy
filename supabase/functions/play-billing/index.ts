import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { interpretSubscription, type PlayEntitlement } from "../_shared/play-entitlement.ts";
import { acknowledge, getSubscription } from "./google.ts";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

/** Writes what Google says into the server-owned subscription row. */
async function record(admin: SupabaseClient, userId: string, token: string, result: PlayEntitlement) {
  const row = {
    user_id: userId,
    status: result.status,
    provider: "play_store",
    product_id: result.productId,
    plan: result.plan,
    provider_customer_id: null,
    provider_subscription_id: token,
    current_period_end: result.expiresAt,
    updated_at: new Date().toISOString(),
  };
  // A lapsed purchase may only update its own row, never replace a different subscription.
  const { error } = result.entitled
    ? await admin.from("user_subscriptions").upsert(row, { onConflict: "user_id" })
    : await admin.from("user_subscriptions").update(row).eq("user_id", userId).eq("provider_subscription_id", token);
  if (error) throw error;
}

async function check(admin: SupabaseClient, account: string, userId: string, token: string) {
  const purchase = await getSubscription(account, token);
  const result = purchase && interpretSubscription(purchase);
  if (!result) return { ok: false as const, error: "Google Play does not recognise this purchase." };
  // The app stamps every purchase with the buyer's account, so a copied token is useless to anyone else.
  if (result.accountId !== userId) return { ok: false as const, error: "This purchase belongs to another SnapStudy account." };
  if (!result.pending) await record(admin, userId, token, result);
  if (result.entitled && result.needsAcknowledge) await acknowledge(account, result.productId, token);
  return { ok: true as const, entitled: result.entitled, pending: result.pending, plan: result.plan, expiresAt: result.expiresAt };
}

/** Hourly: picks up renewals, cancellations and refunds without waiting for the app to open. */
async function refreshAll(admin: SupabaseClient, account: string) {
  const now = Date.now();
  const hour = 3_600_000;
  const soon = new Date(now + hour).toISOString();
  const dayAgo = new Date(now - 24 * hour).toISOString();
  const monthsAgo = new Date(now - 60 * 24 * hour).toISOString();
  const { data, error } = await admin.from("user_subscriptions")
    .select("user_id,provider_subscription_id")
    .eq("provider", "play_store")
    .gt("current_period_end", monthsAgo)
    .or(`current_period_end.lt.${soon},updated_at.lt.${dayAgo}`)
    .order("updated_at")
    .limit(200);
  if (error) throw error;
  let checked = 0;
  for (const row of data ?? []) {
    try {
      await check(admin, account, row.user_id, row.provider_subscription_id);
      checked++;
    } catch (failure) {
      console.error("Could not refresh a Play subscription", failure);
    }
  }
  return checked;
}

// Used by signed-in students and by the hourly job, so it checks each caller itself.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Not configured" }, 503);
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, options);
  const account = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT");

  try {
    const cronHeader = req.headers.get("x-cron-secret");
    if (cronHeader) {
      const { data: secret } = await admin.from("server_secrets").select("value").eq("name", "cron").single();
      if (!secret || cronHeader !== secret.value) return json({ error: "Unauthorized" }, 401);
      return json({ checked: account ? await refreshAll(admin, account) : 0 });
    }

    const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const { data: { user } } = bearer ? await createClient(url, anonKey, options).auth.getUser(bearer) : { data: { user: null } };
    if (!user) return json({ error: "Sign in to SnapStudy first." }, 401);
    if (!account) return json({ error: "Google Play purchases are not set up on the server yet." }, 503);

    const body = await req.json().catch(() => ({}));
    let token = typeof body?.purchaseToken === "string" ? body.purchaseToken : "";
    if (body?.action === "refresh") {
      const { data: row } = await admin.from("user_subscriptions").select("provider,provider_subscription_id").eq("user_id", user.id).maybeSingle();
      token = row?.provider === "play_store" ? row.provider_subscription_id ?? "" : "";
    }
    if (!token || token.length > 1000) return json({ error: "No Google Play purchase to check." }, 400);

    const result = await check(admin, account, user.id, token);
    return result.ok ? json(result) : json({ error: result.error }, 409);
  } catch (error) {
    console.error("Play billing failed", error);
    return json({ error: "Could not reach Google Play. Your purchase is safe and will be checked again." }, 502);
  }
});
