import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WidgetSnapshot } from "../lib/widget-snapshot";

const SNAPSHOT_KEY = "widget:streak:v1";
const REMINDER_INDEX_KEY = "widget:reminder:index:v1";

export async function readSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const candidate = value as Partial<WidgetSnapshot>;
    const validDate = candidate.lastDay === null ||
      (typeof candidate.lastDay === "string" &&
        /^\\d{4}-\\d{2}-\\d{2}$/.test(candidate.lastDay) &&
        Number.isFinite(Date.parse(candidate.lastDay + "T00:00:00Z")));
    if (
      !validDate ||
      !Number.isInteger(candidate.streak) || (candidate.streak ?? -1) < 0 ||
      !Number.isInteger(candidate.freezes) || (candidate.freezes ?? -1) < 0 ||
      typeof candidate.language !== "string"
    ) return null;
    return candidate as WidgetSnapshot;
  } catch {
    return null;
  }
}

export function writeSnapshot(snapshot: WidgetSnapshot) {
  return AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
}

export async function nextReminderIndex() {
  try {
    const raw = await AsyncStorage.getItem(REMINDER_INDEX_KEY);
    const current = Number.parseInt(raw ?? "0", 10);
    const next = Number.isFinite(current) && current >= 0 ? current + 1 : 0;
    await AsyncStorage.setItem(REMINDER_INDEX_KEY, String(next));
    return next;
  } catch {
    return 0;
  }
}
