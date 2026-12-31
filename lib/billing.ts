// Store purchases exist on Android only. The website sells through Stripe. See billing.android.ts.
import type { StorePlan, StorePrices, StoreResult } from "./billing.types";

export const storeSupported = false;
export async function loadStorePrices(): Promise<StorePrices> {
  return {};
}
export function subscribeStoreResults(_listener: (result: StoreResult) => void) {
  return () => {};
}
export async function buyPlan(_plan: StorePlan): Promise<void> {}
export async function restorePurchases(): Promise<boolean> {
  return false;
}
export async function manageSubscription(_plan: StorePlan): Promise<void> {}
export function useStoreSync() {}
