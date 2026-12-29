import { clearCheckoutAttemptId, getCheckoutAttemptId } from "../../lib/checkout-idempotency";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: jest.fn((key: string) => values.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: jest.fn((key: string) => { values.delete(key); }),
  };
}

describe("checkout idempotency", () => {
  const firstId = "11111111-1111-4111-8111-111111111111";
  const secondId = "22222222-2222-4222-8222-222222222222";

  test("reuses the same attempt ID for retries of the same plan", () => {
    const storage = createStorage();
    const createId = jest.fn(() => firstId);
    expect(getCheckoutAttemptId("plus", storage, createId)).toBe(firstId);
    expect(getCheckoutAttemptId("plus", storage, createId)).toBe(firstId);
    expect(createId).toHaveBeenCalledTimes(1);
  });

  test("keeps Plus and Pro attempts separate", () => {
    const storage = createStorage();
    expect(getCheckoutAttemptId("plus", storage, () => firstId)).toBe(firstId);
    expect(getCheckoutAttemptId("pro", storage, () => secondId)).toBe(secondId);
  });

  test("replaces a malformed stored token", () => {
    const storage = createStorage();
    storage.setItem("snapstudy:checkout-attempt:plus", "not-a-uuid");
    expect(getCheckoutAttemptId("plus", storage, () => firstId)).toBe(firstId);
    expect(storage.getItem("snapstudy:checkout-attempt:plus")).toBe(firstId);
  });

  test("clears the completed plan without changing the other plan", () => {
    const storage = createStorage();
    storage.setItem("snapstudy:checkout-attempt:plus", firstId);
    storage.setItem("snapstudy:checkout-attempt:pro", secondId);
    clearCheckoutAttemptId("plus", storage);
    expect(storage.getItem("snapstudy:checkout-attempt:plus")).toBeNull();
    expect(storage.getItem("snapstudy:checkout-attempt:pro")).toBe(secondId);
  });
});
