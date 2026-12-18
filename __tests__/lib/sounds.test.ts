const mockReplay = jest.fn(() => Promise.resolve());
const mockCreate = jest.fn(() => Promise.resolve({ sound: { replayAsync: mockReplay } }));

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("expo-av", () => ({
  Audio: { setAudioModeAsync: jest.fn(() => Promise.resolve()), Sound: { createAsync: (...args: unknown[]) => (mockCreate as (...a: unknown[]) => unknown)(...args) } },
  InterruptionModeIOS: { MixWithOthers: 1 },
  InterruptionModeAndroid: { DuckOthers: 2 },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { isSoundEnabled, playSound, resetSoundsForTests, setSoundEnabled, SOUND_STORAGE_KEY } from "../../lib/sounds";

describe("sounds", () => {
  beforeEach(async () => { jest.clearAllMocks(); resetSoundsForTests(); await AsyncStorage.clear(); });

  it("plays an effect and loads each file once", async () => {
    await playSound("pageForward");
    await playSound("pageForward");
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockReplay).toHaveBeenCalledTimes(2);
  });

  it("stays silent when turned off and remembers the choice", async () => {
    await setSoundEnabled(false);
    expect(await AsyncStorage.getItem(SOUND_STORAGE_KEY)).toBe("off");
    await playSound("clickError");
    expect(mockReplay).not.toHaveBeenCalled();
  });

  it("reads the saved choice on first use", async () => {
    await AsyncStorage.setItem(SOUND_STORAGE_KEY, "off");
    expect(await isSoundEnabled()).toBe(false);
  });

  it("does not throw when audio fails", async () => {
    mockCreate.mockRejectedValueOnce(new Error("no audio") as never);
    await expect(playSound("complete")).resolves.toBeUndefined();
  });
});
