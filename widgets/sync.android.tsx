import { useEffect } from "react";
import { AppState, InteractionManager } from "react-native";
import { getWidgetInfo, requestPinWidget, requestWidgetUpdate } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { subscribeXPRewards } from "../lib/gamification";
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
    // Do not touch the native widget manager unless the user has actually
    // placed a SnapStudy widget. This avoids unnecessary native work at launch.
    const installed = await getWidgetInfo(STREAK_WIDGET);
    if (!installed.length) {
      queuedLanguage = null;
      return;
    }

    while (queuedLanguage !== null) {
      const nextLanguage = queuedLanguage;
      queuedLanguage = null;

      // Read the local cache only. Never perform network/Supabase work from a
      // widget refresh, so a slow connection cannot stall or destabilize app startup.
      let state: any = null;
      try {
        const raw = await AsyncStorage.getItem("snapstudy:gamification:v1");
        if (raw) state = JSON.parse(raw);
      } catch (error) {
        console.warn("Could not read local streak data for widget", error);
      }

      const safeState = {
        events: Array.isArray(state?.events) ? state.events.filter((event: any) =>
          event && typeof event.id === "string" &&
          typeof event.date === "string" &&
          Number.isFinite(Number(event.xp)) &&
          typeof event.kind === "string"
        ) : [],
        streakFreezes: Number.isFinite(Number(state?.streakFreezes)) ? Math.max(0, Number(state.streakFreezes)) : 0,
        streakFreezeDates: Array.isArray(state?.streakFreezeDates)
          ? state.streakFreezeDates.filter((date: unknown) => typeof date === "string")
          : [],
      };

      const snapshot = snapshotFromState(safeState, nextLanguage);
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

/** Keeps the home screen widget updated without doing cloud work during startup. */
export function useStreakWidget(language: AppLanguage) {
  useEffect(() => {
    let disposed = false;
    let unsubscribeXP = () => {};
    let authSubscription: { unsubscribe: () => void } | null = null;

    const task = InteractionManager.runAfterInteractions(() => {
      if (disposed) return;
      void refresh(language);

      // Subscribe after the app has settled; XP changes update the local cache first.
      unsubscribeXP = subscribeXPRewards(() => { void refresh(language); });
      const { data } = supabase.auth.onAuthStateChange(event => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
          setTimeout(() => { if (!disposed) void refresh(language); }, 0);
        }
      });
      authSubscription = data.subscription;
    });

    const app = AppState.addEventListener("change", state => {
      if (state === "active" && !disposed) void refresh(language);
    });

    return () => {
      disposed = true;
      task.cancel();
      app.remove();
      unsubscribeXP();
      authSubscription?.unsubscribe();
    };
  }, [language]);
}

/** Opens Android's native launcher prompt to place the widget. */
export function addStreakWidget() {
  return requestPinWidget({ widgetName: STREAK_WIDGET });
}
