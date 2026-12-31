import type { AppLanguage } from "../lib/language";

// Home screen widgets are Android only for now. See sync.android.tsx.
export const widgetSupported = false;
export function useStreakWidget(_language: AppLanguage) {}
export async function addStreakWidget(): Promise<boolean> {
  return false;
}
