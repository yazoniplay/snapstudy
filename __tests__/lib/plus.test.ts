jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: jest.fn() },
  },
}));

import { hasPlusFeature, type PlusEntitlement } from "../../lib/plus";

describe("hasPlusFeature", () => {
  const paid: PlusEntitlement = {
    active: true,
    verified: true,
    source: "stripe",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };

  test("grants a listed feature to a verified paid entitlement", () => {
    expect(hasPlusFeature(paid, "ai_coach")).toBe(true);
  });

  test("grants ad-free access only to verified paid subscribers", () => {
    expect(hasPlusFeature(paid, "ad_free")).toBe(true);
  });

  test("does not grant ad-free access during a trial preview", () => {
    const trial: PlusEntitlement = {
      active: true,
      verified: false,
      source: "trial",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    };

    expect(hasPlusFeature(trial, "ai_coach")).toBe(true);
    expect(hasPlusFeature(trial, "ad_free")).toBe(false);
  });

  test("rejects expired entitlements", () => {
    const expired: PlusEntitlement = {
      ...paid,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    };

    expect(hasPlusFeature(expired, "ai_coach")).toBe(false);
  });
});
