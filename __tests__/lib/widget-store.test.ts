import AsyncStorage from "@react-native-async-storage/async-storage";
import { readSnapshot, writeSnapshot } from "../../widgets/store";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

describe("widget snapshot storage", () => {
  beforeEach(() => AsyncStorage.clear());

  it("gives the widget back the streak that was saved", async () => {
    const snapshot = { lastDay: "2026-12-31", streak: 4, freezes: 1, language: "en" };
    await writeSnapshot(snapshot);
    expect(await readSnapshot()).toEqual(snapshot);
  });
});
