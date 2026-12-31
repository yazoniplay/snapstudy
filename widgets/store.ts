import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WidgetSnapshot } from "../lib/widget-snapshot";

const SNAPSHOT_KEY = "widget:streak:v1";

export async function readSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

export function writeSnapshot(snapshot: WidgetSnapshot) {
  return AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
}
