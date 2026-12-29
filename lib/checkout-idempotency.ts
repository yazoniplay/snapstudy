export type CheckoutPlan = "plus" | "pro";
type CheckoutStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "snapstudy:checkout-attempt:";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getCheckoutAttemptId(plan: CheckoutPlan, storage: CheckoutStorage, createId: () => string): string {
  const storageKey = PREFIX + plan;
  const existing = storage.getItem(storageKey);
  if (existing && UUID_PATTERN.test(existing)) return existing;
  const id = createId();
  if (!UUID_PATTERN.test(id)) throw new Error("Checkout attempt ID must be a UUID.");
  storage.setItem(storageKey, id);
  return id;
}

export function clearCheckoutAttemptId(plan: CheckoutPlan, storage: CheckoutStorage): void {
  storage.removeItem(PREFIX + plan);
}
