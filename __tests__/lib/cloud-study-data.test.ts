jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    getAllKeys: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: jest.fn(), getSession: jest.fn() },
    from: jest.fn(),
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "@supabase/supabase-js";
import { deleteStudySession, loadStudyData, saveStudyData, syncPendingStudyData } from "../../lib/cloud-study-data";
import { supabase } from "../../lib/supabase";

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);
const removeItem = jest.mocked(AsyncStorage.removeItem);
const getAllKeys = jest.mocked(AsyncStorage.getAllKeys);
const getUser = jest.mocked(supabase.auth.getUser);
const getSession = jest.mocked(supabase.auth.getSession);
const from = jest.mocked(supabase.from);

const query = {
  select: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  maybeSingle: jest.fn(),
  upsert: jest.fn(),
  delete: jest.fn().mockReturnThis(),
};

const user = { id: "user-1" } as User;

describe("cloud study data persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getItem.mockReset().mockResolvedValue(null);
    getAllKeys.mockReset().mockResolvedValue([]);
    getUser.mockReset().mockResolvedValue({ data: { user }, error: null });
    getSession.mockReset().mockResolvedValue({ data: { session: { user } }, error: null } as never);
    from.mockReset().mockReturnValue(query as never);
    query.maybeSingle.mockReset().mockResolvedValue({ data: null, error: null });
    query.upsert.mockReset().mockResolvedValue({ error: null });
    setItem.mockReset().mockResolvedValue(undefined);
    removeItem.mockReset().mockResolvedValue(undefined);
  });

  test("uses the local cache when authentication is unavailable", async () => {
    const cached = { completed: true };
    getItem.mockImplementation(async key => key === "snapstudy:planner" ? JSON.stringify(cached) : null);
    getUser.mockRejectedValue(new Error("No session"));

    await expect(loadStudyData("planner", { completed: false })).resolves.toEqual(cached);
    expect(from).not.toHaveBeenCalled();
  });

  test("uses cloud data and refreshes the local cache", async () => {
    const cloudValue = { completed: true, source: "cloud" };
    query.maybeSingle.mockResolvedValue({
      data: { data_value: cloudValue },
      error: null,
    });

    await expect(loadStudyData("planner", { completed: false })).resolves.toEqual(cloudValue);
    expect(setItem).toHaveBeenCalledWith(
      "snapstudy:planner",
      JSON.stringify(cloudValue),
    );
  });

  test("migrates an existing local value when no cloud row exists", async () => {
    const cached = { completed: true };
    getItem.mockImplementation(async key => key === "snapstudy:planner" ? JSON.stringify(cached) : null);

    await expect(loadStudyData("planner", { completed: false })).resolves.toEqual(cached);

    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        data_key: "planner",
        data_value: cached,
      }),
      { onConflict: "user_id,data_key" },
    );
  });

  test("falls back to cached data when the cloud query fails", async () => {
    const cached = { completed: true };
    getItem.mockImplementation(async key => key === "snapstudy:planner" ? JSON.stringify(cached) : null);
    query.maybeSingle.mockResolvedValue({
      data: null,
      error: new Error("Cloud unavailable"),
    });

    await expect(loadStudyData("planner", { completed: false })).resolves.toEqual(cached);
  });

  test("writes locally first and then syncs to the signed-in account", async () => {
    const value = { completed: true };

    await saveStudyData("planner", value);

    expect(setItem).toHaveBeenCalledWith("snapstudy:planner", JSON.stringify(value));
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        data_key: "planner",
        data_value: value,
      }),
      { onConflict: "user_id,data_key" },
    );
  });

  test("uploads pending local edits before an older cloud snapshot replaces them", async () => {
    const localValue = { completed: true, source: "offline" };
    const pending = {
      userId: "user-1",
      updatedAt: "2026-12-29T12:00:00.000Z",
    };
    getItem.mockImplementation(async key => {
      if (key === "snapstudy:planner") return JSON.stringify(localValue);
      if (key === "snapstudy:owner:planner") return "user-1";
      if (key === "snapstudy:pending-cloud-sync:planner") return JSON.stringify(pending);
      return null;
    });
    query.maybeSingle.mockResolvedValue({
      data: { data_value: { completed: false, source: "stale-cloud" }, updated_at: "2026-12-29T11:00:00.000Z" },
      error: null,
    });

    await expect(loadStudyData("planner", { completed: false })).resolves.toEqual(localValue);
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-1", data_key: "planner", data_value: localValue, updated_at: pending.updatedAt }),
      { onConflict: "user_id,data_key" },
    );
    expect(removeItem).toHaveBeenCalledWith("snapstudy:pending-cloud-sync:planner");
  });

  test("replays queued offline study edits when connectivity returns", async () => {
    const localValue = { completed: true, source: "offline" };
    const pending = {
      userId: "user-1",
      updatedAt: "2026-12-29T12:00:00.000Z",
    };
    getAllKeys.mockResolvedValue(["snapstudy:pending-cloud-sync:planner"]);
    getItem.mockImplementation(async key => {
      if (key === "snapstudy:planner") return JSON.stringify(localValue);
      if (key === "snapstudy:owner:planner") return "user-1";
      if (key === "snapstudy:pending-cloud-sync:planner") return JSON.stringify(pending);
      return null;
    });
    query.maybeSingle.mockResolvedValue({
      data: { data_value: { completed: false, source: "older-cloud" }, updated_at: "2026-12-29T11:00:00.000Z" },
      error: null,
    });

    await expect(syncPendingStudyData()).resolves.toBe(1);
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-1", data_key: "planner", data_value: localValue, updated_at: pending.updatedAt }),
      { onConflict: "user_id,data_key" },
    );
    expect(removeItem).toHaveBeenCalledWith("snapstudy:pending-cloud-sync:planner");
  });

  test("does not upload pending edits belonging to another signed-in account", async () => {
    getAllKeys.mockResolvedValue(["snapstudy:pending-cloud-sync:planner"]);
    getItem.mockImplementation(async key => key === "snapstudy:pending-cloud-sync:planner"
      ? JSON.stringify({ userId: "other-user", updatedAt: "2026-12-29T12:00:00.000Z" })
      : null);

    await expect(syncPendingStudyData()).resolves.toBe(0);
    expect(query.upsert).not.toHaveBeenCalled();
  });

  test("migrates saved session payloads and their language with the session list", async () => {
    getItem.mockImplementation(async (key) => {
      if (key === "snapstudy:sessions") return JSON.stringify([{ id: "session-1" }, { title: "No ID" }]);
      if (key === "snapstudy:session:session-1") return JSON.stringify({ summary: "Cells" });
      if (key === "snapstudy:session-language:session-1") return "sv";
      return null;
    });

    await expect(loadStudyData("sessions", [])).resolves.toEqual([
      { id: "session-1" },
      { title: "No ID" },
    ]);

    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        data_key: "session:session-1",
        data_value: { summary: "Cells", _language: "sv" },
      }),
      { onConflict: "user_id,data_key" },
    );
  });

  test("keeps the local save when cloud sync fails", async () => {
    query.upsert.mockResolvedValue({ error: new Error("Cloud unavailable") });

    await expect(saveStudyData("planner", { completed: true })).resolves.toBeUndefined();
    expect(setItem).toHaveBeenCalled();
  });

  test("deletes local and cloud session payloads for UUID session IDs", async () => {
    const sessionId = "123e4567-e89b-12d3-a456-426614174000";

    await expect(deleteStudySession(sessionId)).resolves.toBeUndefined();

    expect(removeItem).toHaveBeenCalledWith("snapstudy:session:" + sessionId);
    expect(removeItem).toHaveBeenCalledWith("snapstudy:session-language:" + sessionId);
    expect(from).toHaveBeenCalledWith("study_sessions");
    expect(query.delete).toHaveBeenCalledTimes(3);
  });

  test("does not query the UUID-only sessions table for legacy timestamp IDs", async () => {
    await deleteStudySession("1791539392108");

    expect(from).toHaveBeenCalledTimes(2);
    expect(from).not.toHaveBeenCalledWith("study_sessions");
  });

  test("still deletes local session data when signed out", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null } as never);

    await deleteStudySession("session-offline");

    expect(removeItem).toHaveBeenCalledWith("snapstudy:session:session-offline");
    expect(from).not.toHaveBeenCalled();
  });
});
