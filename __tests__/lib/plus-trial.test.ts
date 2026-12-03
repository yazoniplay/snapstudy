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

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  loadPlusEntitlement,
  loadPlusTrialStatus,
  startPlusTrial,
} from "../../lib/plus";
import { supabase } from "../../lib/supabase";

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);
const getUser = jest.mocked(supabase.auth.getUser);

describe("Plus trial storage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getItem.mockResolvedValue(null);
    setItem.mockResolvedValue(undefined);
    getUser.mockResolvedValue({ data: { user: null }, error: null });
  });

  test("returns an unused trial when no trial is stored", async () => {
    await expect(loadPlusTrialStatus()).resolves.toEqual({
      used: false,
      active: false,
      startedAt: null,
      expiresAt: null,
    });
  });

  test("marks malformed stored trial dates as used but inactive", async () => {
    getItem.mockResolvedValue(JSON.stringify({
      startedAt: "not-a-date",
      expiresAt: "also-not-a-date",
    }));

    await expect(loadPlusTrialStatus()).resolves.toMatchObject({
      used: true,
      active: false,
      startedAt: null,
      expiresAt: null,
    });
  });

  test("loads an active trial with normalized ISO timestamps", async () => {
    const startedAt = new Date(Date.now() - 60_000);
    const expiresAt = new Date(startedAt.getTime() + 48 * 60 * 60 * 1000);
    getItem.mockResolvedValue(JSON.stringify({
      startedAt: startedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    }));

    const result = await loadPlusTrialStatus();

    expect(result.used).toBe(true);
    expect(result.active).toBe(true);
    expect(result.startedAt).toBe(startedAt.toISOString());
    expect(result.expiresAt).toBe(expiresAt.toISOString());
  });

  test("starts a two-day trial exactly once on this device", async () => {
    const result = await startPlusTrial();

    expect(result.used).toBe(true);
    expect(result.active).toBe(true);
    expect(Date.parse(result.expiresAt!) - Date.parse(result.startedAt!))
      .toBe(48 * 60 * 60 * 1000);
    expect(setItem).toHaveBeenCalledWith(
      "snapstudy:plus-trial:v1",
      JSON.stringify(result),
    );
  });

  test("refuses to start a second device trial", async () => {
    getItem.mockResolvedValue(JSON.stringify({ used: true }));

    await expect(startPlusTrial()).rejects.toThrow("already been used");
    expect(setItem).not.toHaveBeenCalled();
  });

  test("fails closed when no paid account entitlement or active trial exists", async () => {
    await expect(loadPlusEntitlement()).resolves.toMatchObject({
      active: false,
      verified: false,
      source: "none",
    });
  });

  test("returns a local trial as unverified access, never as paid access", async () => {
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + 60_000);
    getItem.mockResolvedValue(JSON.stringify({
      startedAt: startedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    }));

    await expect(loadPlusEntitlement()).resolves.toMatchObject({
      active: true,
      verified: false,
      source: "trial",
    });
  });
});
