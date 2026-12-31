export type StorePlan = "plus" | "pro";

/** Must match the subscription ids in Play Console and the server's PLAY_PLANS. */
export const STORE_PRODUCTS: Record<StorePlan, string> = {
  plus: "snapstudy_plus_monthly",
  pro: "snapstudy_pro_monthly",
};

/** Price as Google will charge it, in the buyer's currency. */
export type StorePrices = Partial<Record<StorePlan, string>>;
export type StoreResult = { kind: "success" } | { kind: "pending" } | { kind: "cancelled" } | { kind: "error"; message: string };
