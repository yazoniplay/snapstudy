import { useEffect } from "react";
import { AppState } from "react-native";
import { requestPinWidget, requestWidgetUpdate } from "react-native-android-widget";
import { loadGamification, subscribeXPRewards } from "../lib/gamification";
import type { AppLanguage } from "../lib/language";
import { supabase } from "../lib/supabase";
import { snapshotFromState, widgetView } from "../lib/widget-snapshot";
import { STREAK_WIDGET, StreakWidget } from "./StreakWidget";
import { writeSnapshot } from "./store";

export const widgetSupported = true;

let refreshPromise: Promise<void> | null = null;
let queuedLanguage: AppLanguage | null = null;

async function refresh(language: AppLanguage) {
  queuedLanguage = language;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    while (queuedLanguage !== null) {
      const nextLanguage = queuedLanguage;
      queuedLanguage = null;
      const snapshot = snapshotFromState(await loadGamification(), nextLanguage);
      await writeSnapshot(snapshot);
      await requestWidgetUpdate({
        widgetName: STREAK_WIDGET,
        renderWidget: () => <StreakWidget view={widgetView(snapshot)} />,
      });
    }
  })()
    .catch(error => {
      console.warn("Could not update the streak widget", error);
    })
    .finally(() => {
      refreshPromise = null;
      if (queuedLanguage !== null) void refresh(queuedLanguage);
    });

  return refreshPromise;
}

/** Keeps the home screen widget in step with the app. */
export function useStreakWidget(language: AppLanguage) {
  useEffect(() => {
    void refresh(language);
    // Refresh when returning to the app; do not start cloud work while backgrounding.
    const app = AppState.addEventListener("change", state => {
      if (state === "active") void refresh(language);
    });
    const unsubscribe = subscribeXPRewards(() => { void refresh(language); });
    // Deferred, because Supabase calls inside this callback deadlock.
    const { data: auth } = supabase.auth.onAuthStateChange(event => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => { void refresh(language); }, 0);
    });
    return () => { app.remove(); unsubscribe(); auth.subscription.unsubscribe(); };
  }, [language]);
}

/** Asks the launcher to place the widget. False when the launcher cannot. */
export function addStreakWidget() {
  return requestPinWidget({ widgetName: STREAK_WIDGET });
}
