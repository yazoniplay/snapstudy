import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

export type PlusFeature =
  | "extra_scans"
  | "extended_history"
  | "ad_free"
  | "customization"
  | "ai_coach"
  | "exam_prep"
  | "smart_review"
  | "export";
export type SubscriptionSource = "none" | "stripe" | "webhook" | "app_store" | "play_store" | "trial";
export type SubscriptionPlan = "free" | "plus" | "pro";
export type PlusEntitlement = { active: boolean; verified: boolean; source: SubscriptionSource; plan: SubscriptionPlan; expiresAt?: string | null };
export type PlusTrialStatus = { used: boolean; active: boolean; startedAt: string | null; expiresAt: string | null };

export const FREE_PLAN = { id: "free", name: "SnapStudy Free" } as const;
export const PLUS_PLAN_PREVIEW = {
  id: "plus-monthly",
  name: "SnapStudy Plus",
  monthlyPriceSEK: 79,
  features: ["extra_scans", "extended_history", "ad_free", "customization", "smart_review", "export"] as PlusFeature[],
} as const;
export const PRO_PLAN_PREVIEW = {
  id: "pro-monthly",
  name: "SnapStudy Pro",
  monthlyPriceSEK: 130,
  features: [...PLUS_PLAN_PREVIEW.features, "ai_coach", "exam_prep"] as PlusFeature[],
} as const;

// A trial is a no-payment preview on this device, not a paid subscription.
const PLUS_TRIAL_KEY = "snapstudy:plus-trial:v1";
const TRIAL_DURATION_MS = 48 * 60 * 60 * 1000;
const NO_TRIAL: PlusTrialStatus = { used: false, active: false, startedAt: null, expiresAt: null };
export const NO_PLUS_ENTITLEMENT: PlusEntitlement = { active: false, verified: false, source: "none", plan: "free", expiresAt: null };

export async function loadPlusTrialStatus(): Promise<PlusTrialStatus> {
  try {
    const raw = await AsyncStorage.getItem(PLUS_TRIAL_KEY);
    if (!raw) return NO_TRIAL;
    const saved = JSON.parse(raw);
    const started = typeof saved.startedAt === "string" ? Date.parse(saved.startedAt) : NaN;
    const expires = typeof saved.expiresAt === "string" ? Date.parse(saved.expiresAt) : NaN;
    if (!Number.isFinite(started) || !Number.isFinite(expires) || expires <= started) {
      return { used: true, active: false, startedAt: null, expiresAt: null };
    }
    return {
      used: true,
      active: expires > Date.now(),
      startedAt: new Date(started).toISOString(),
      expiresAt: new Date(expires).toISOString(),
    };
  } catch {
    return NO_TRIAL;
  }
}

export async function startPlusTrial(): Promise<PlusTrialStatus> {
  const existing = await AsyncStorage.getItem(PLUS_TRIAL_KEY);
  if (existing) throw new Error("The 2-day trial has already been used on this device.");
  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + TRIAL_DURATION_MS);
  const trial: PlusTrialStatus = { used: true, active: true, startedAt: startedAt.toISOString(), expiresAt: expiresAt.toISOString() };
  await AsyncStorage.setItem(PLUS_TRIAL_KEY, JSON.stringify(trial));
  return trial;
}

export async function loadPlusEntitlement(): Promise<PlusEntitlement> {
  try {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      const { data, error } = await supabase
        .from("user_subscriptions")
        .select("status,provider,current_period_end,provider_subscription_id,plan")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (!error && data) {
        // Repair legacy Stripe rows whose billing period wasn't saved by older webhook code.
        if (data.provider === "stripe" && data.status === "active" && !data.current_period_end && data.provider_subscription_id) {
          try {
            await supabase.functions.invoke("refresh-plus-entitlement", { body: {} });
          } catch {
            // If verification is unavailable, fail closed rather than granting indefinite paid access.
          }
          const refreshed = await supabase
            .from("user_subscriptions")
            .select("status,provider,current_period_end,plan")
            .eq("user_id", auth.user.id)
            .maybeSingle();
          if (!refreshed.error && refreshed.data) {
            const expiresAt = refreshed.data.current_period_end || null;
            const active = refreshed.data.status === "active" && refreshed.data.provider === "stripe" && !!expiresAt && Date.parse(expiresAt) > Date.now();
            if (active) return { active: true, verified: true, source: "stripe", plan: refreshed.data.plan === "pro" ? "pro" : "plus", expiresAt };
          }
        }
        // A Google Play renewal the hourly check hasn't picked up yet: ask Google now.
        if (data.provider === "play_store" && data.status === "active" && !(Date.parse(data.current_period_end ?? "") > Date.now())) {
          const { data: play } = await supabase.functions.invoke("play-billing", { body: { action: "refresh" } });
          if (play?.entitled) return { active: true, verified: true, source: "play_store", plan: play.plan === "pro" ? "pro" : "plus", expiresAt: play.expiresAt };
        }
        const expiresAt = data.current_period_end || null;
        const active = data.status === "active" && data.provider !== "none" && !!expiresAt && Date.parse(expiresAt) > Date.now();
        if (active) return { active: true, verified: true, source: data.provider as SubscriptionSource, plan: data.plan === "pro" ? "pro" : "plus", expiresAt };
      }
    }
  } catch {
    // A temporary billing lookup failure should not turn a local no-payment trial into a paid entitlement.
  }
  const trial = await loadPlusTrialStatus();
  if (trial.active) return { active: true, verified: false, source: "trial", plan: "pro", expiresAt: trial.expiresAt };
  return NO_PLUS_ENTITLEMENT;
}

export function hasPlusFeature(entitlement: PlusEntitlement, feature: PlusFeature): boolean {
  const validExpiry = entitlement.expiresAt == null || Date.parse(entitlement.expiresAt) > Date.now();
  const verifiedPaidAccess = entitlement.active && entitlement.verified && validExpiry;
  const activeTrialPreview = entitlement.active && entitlement.source === "trial" && !entitlement.verified && validExpiry;
  if (!verifiedPaidAccess && !activeTrialPreview) return false;
  // Ad-free is reserved for verified paid subscriptions; trial access never removes ads.
  if ((feature === "ad_free" || feature === "ai_coach") && !verifiedPaidAccess) return false;
  const allowedFeatures = entitlement.plan === "pro"
    ? PRO_PLAN_PREVIEW.features
    : entitlement.plan === "plus"
      ? PLUS_PLAN_PREVIEW.features
      : [];
  return allowedFeatures.includes(feature);
}
