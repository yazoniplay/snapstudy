jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "@supabase/supabase-js";
import { loadStudyData, saveStudyData } from "../../lib/cloud-study-data";
import { supabase } from "../../lib/supabase";

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);
const getUser = jest.mocked(supabase.auth.getUser);
const from = jest.mocked(supabase.from);

const query = {
  select: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  maybeSingle: jest.fn(),
  upsert: jest.fn(),
};

const user = { id: "user-1" } as User;

describe("cloud study data persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    from.mockReturnValue(query as never);
    getUser.mockResolvedValue({ data: { user }, error: null });
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    query.upsert.mockResolvedValue({ error: null });
    setItem.mockResolvedValue(undefined);
  });

  test("uses the local cache when authentication is unavailable", async () => {
    const cached = { completed: true };
    getItem.mockResolvedValue(JSON.stringify(cached));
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
    getItem.mockResolvedValue(JSON.stringify(cached));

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
    getItem.mockResolvedValue(JSON.stringify(cached));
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

  test("keeps the local save when cloud sync fails", async () => {
    query.upsert.mockResolvedValue({ error: new Error("Cloud unavailable") });

    await expect(saveStudyData("planner", { completed: true })).resolves.toBeUndefined();
    expect(setItem).toHaveBeenCalled();
  });
});
