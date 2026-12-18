import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";

const SOURCES = {
  tap: require("../assets/sounds/mixkit-select-click-1109.wav"),
  pageForward: require("../assets/sounds/mixkit-page-forward-single-chime-1107.wav"),
  pageBack: require("../assets/sounds/mixkit-page-back-chime-1108.wav"),
  clickError: require("../assets/sounds/mixkit-click-error-1110.wav"),
  complete: require("../assets/sounds/soundreality-ui-complete-243461.mp3"),
} as const;

export type SoundName = keyof typeof SOURCES;

export const SOUND_STORAGE_KEY = "settings:sound-effects:v1";

let enabled = true;
let hydrated: Promise<void> | null = null;
let modeReady: Promise<void> | null = null;
const loaded = new Map<SoundName, Promise<Audio.Sound>>();
const listeners = new Set<(value: boolean) => void>();

function hydrate() {
  hydrated ??= AsyncStorage.getItem(SOUND_STORAGE_KEY)
    .then(value => { if (value === "off") enabled = false; })
    .catch(() => {});
  return hydrated;
}

/** Effects mix with the student's music and follow the silent switch on iOS. */
function prepareAudioMode() {
  modeReady ??= Audio.setAudioModeAsync({
    playsInSilentModeIOS: false,
    interruptionModeIOS: InterruptionModeIOS.MixWithOthers,
    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
    shouldDuckAndroid: true,
  }).catch(() => {});
  return modeReady;
}

function load(name: SoundName) {
  let sound = loaded.get(name);
  if (!sound) {
    sound = prepareAudioMode().then(() => Audio.Sound.createAsync(SOURCES[name], { volume: 0.7 })).then(result => result.sound);
    sound.catch(() => loaded.delete(name));
    loaded.set(name, sound);
  }
  return sound;
}

/** Play an effect. Never throws: a missing sound must not break studying. */
export async function playSound(name: SoundName) {
  try {
    await hydrate();
    if (!enabled) return;
    const sound = await load(name);
    await sound.replayAsync();
  } catch {
    // Audio is optional feedback.
  }
}

export async function isSoundEnabled() {
  await hydrate();
  return enabled;
}

export async function setSoundEnabled(value: boolean) {
  await hydrate();
  enabled = value;
  listeners.forEach(listener => listener(value));
  await AsyncStorage.setItem(SOUND_STORAGE_KEY, value ? "on" : "off").catch(() => {});
  if (value) void playSound("tap");
}

/** Current on/off state with a setter, for the settings switch. */
export function useSoundEnabled() {
  const [value, setValue] = useState(true);
  useEffect(() => {
    let active = true;
    isSoundEnabled().then(next => { if (active) setValue(next); });
    listeners.add(setValue);
    return () => { active = false; listeners.delete(setValue); };
  }, []);
  const update = useCallback((next: boolean) => { void setSoundEnabled(next); }, []);
  return [value, update] as const;
}

/** Test helper: forget cached state. */
export function resetSoundsForTests() {
  enabled = true; hydrated = null; modeReady = null; loaded.clear(); listeners.clear();
}
