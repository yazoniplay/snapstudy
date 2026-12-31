// Turns Google's answer about a purchase into what SnapStudy should grant. Pure, so it is unit tested.
export const PLAY_PLANS: Record<string, "plus" | "pro"> = {
  snapstudy_plus_monthly: "plus",
  snapstudy_pro_monthly: "pro",
};

type AccountIds = { obfuscatedExternalAccountId?: string };
export type PlaySubscription = {
  subscriptionState?: string;
  acknowledgementState?: string;
  lineItems?: { productId?: string; expiryTime?: string }[];
  externalAccountIdentifiers?: AccountIds;
  outOfAppPurchaseContext?: { expiredExternalAccountIdentifiers?: AccountIds };
};

export type PlayEntitlement = {
  entitled: boolean;
  pending: boolean;
  status: "active" | "past_due" | "expired";
  plan: "plus" | "pro";
  productId: string;
  expiresAt: string | null;
  accountId: string | null;
  needsAcknowledge: boolean;
};

/** A cancelled subscription stays paid for until it runs out. */
const PAID_STATES = new Set(["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"]);

/** Returns null for products SnapStudy does not sell. */
export function interpretSubscription(purchase: PlaySubscription, now = Date.now()): PlayEntitlement | null {
  const item = (purchase.lineItems ?? [])
    .filter(line => line.productId && PLAY_PLANS[line.productId])
    .sort((a, b) => Date.parse(b.expiryTime ?? "") - Date.parse(a.expiryTime ?? ""))[0];
  if (!item?.productId) return null;
  const state = purchase.subscriptionState ?? "";
  const expiry = Date.parse(item.expiryTime ?? "");
  const entitled = PAID_STATES.has(state) && expiry > now;
  return {
    entitled,
    pending: state === "SUBSCRIPTION_STATE_PENDING",
    status: entitled ? "active" : state === "SUBSCRIPTION_STATE_ON_HOLD" ? "past_due" : "expired",
    plan: PLAY_PLANS[item.productId],
    productId: item.productId,
    expiresAt: Number.isFinite(expiry) ? new Date(expiry).toISOString() : null,
    accountId: purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId
      ?? purchase.outOfAppPurchaseContext?.expiredExternalAccountIdentifiers?.obfuscatedExternalAccountId
      ?? null,
    needsAcknowledge: purchase.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING",
  };
}
