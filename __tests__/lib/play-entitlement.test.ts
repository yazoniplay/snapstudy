import { STORE_PRODUCTS } from "../../lib/billing.types";
import { interpretSubscription, PLAY_PLANS } from "../../supabase/functions/_shared/play-entitlement";

const now = Date.parse("2026-12-31T10:00:00Z");
const purchase = (state: string, expiryTime = "2027-01-31T10:00:00Z", productId = "snapstudy_plus_monthly") => ({
  subscriptionState: "SUBSCRIPTION_STATE_" + state,
  acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
  lineItems: [{ productId, expiryTime }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: "user-1" },
});

describe("Google Play entitlement", () => {
  it("sells the same products on the phone and the server", () => {
    for (const [plan, id] of Object.entries(STORE_PRODUCTS)) expect(PLAY_PLANS[id]).toBe(plan);
  });

  it("grants active, grace period and cancelled-but-paid subscriptions", () => {
    for (const state of ["ACTIVE", "IN_GRACE_PERIOD", "CANCELED"]) {
      expect(interpretSubscription(purchase(state), now)).toMatchObject({ entitled: true, status: "active", plan: "plus", accountId: "user-1", needsAcknowledge: true });
    }
  });

  it("grants nothing once expired, on hold, paused or unpaid", () => {
    expect(interpretSubscription(purchase("ACTIVE", "2026-12-30T10:00:00Z"), now)?.entitled).toBe(false);
    expect(interpretSubscription(purchase("ON_HOLD"), now)).toMatchObject({ entitled: false, status: "past_due" });
    expect(interpretSubscription(purchase("PAUSED"), now)?.entitled).toBe(false);
    expect(interpretSubscription(purchase("PENDING"), now)).toMatchObject({ entitled: false, pending: true });
  });

  it("ignores products SnapStudy does not sell", () => {
    expect(interpretSubscription(purchase("ACTIVE", undefined, "something_else"), now)).toBeNull();
    expect(interpretSubscription({}, now)).toBeNull();
  });
});
