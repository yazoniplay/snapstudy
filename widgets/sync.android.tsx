import { useEffect } from "react";
import { AppState, InteractionManager } from "react-native";
import { getWidgetInfo, requestPinWidget, requestWidgetUpdate } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { subscribeXPRewards } from "../lib/gamification";
import type { AppLanguage } from "../lib/language";
import { supabase } from "../lib/supabase";
import { snapshotFromState, widgetView } from "../lib/widget-snapshot";
import { STREAK_WIDGET, StreakWidget } from "./StreakWidget";
import { LARGE_STREAK_WIDGET, StreakLargeWidget } from "./StreakLargeWidget";
import { REMINDER_WIDGET, StudyReminderWidget } from "./StudyReminderWidget";
import { reminderFor } from "./reminder-copy";
import { readReminderIndex, writeSnapshot } from "./store";

export const widgetSupported = true;

let refreshPromise: Promise<void> | null = null;
let queuedLanguage: AppLanguage | null = null;

async function refresh(language: AppLanguage) {
  queuedLanguage = language;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const [small, large, reminder] = await Promise.all([
      getWidgetInfo(STREAK_WIDGET),
      getWidgetInfo(LARGE_STREAK_WIDGET),
      getWidgetInfo(REMINDER_WIDGET),
    ]);
    if (!small.length && !large.length && !reminder.length) {
      queuedLanguage = null;
      return;
    }

    while (queuedLanguage !== null) {
      const nextLanguage = queuedLanguage;
      queuedLanguage = null;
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

      if (small.length) {
        await requestWidgetUpdate({
          widgetName: STREAK_WIDGET,
          renderWidget: () => <StreakWidget view={widgetView(snapshot)} />,
        });
      }
      if (large.length) {
        await requestWidgetUpdate({
          widgetName: LARGE_STREAK_WIDGET,
          renderWidget: () => <StreakLargeWidget view={widgetView(snapshot)} />,
        });
      }
      if (reminder.length) {
        const reminderIndex = await readReminderIndex();
        await requestWidgetUpdate({
          widgetName: REMINDER_WIDGET,
          renderWidget: () => <StudyReminderWidget copy={reminderFor(nextLanguage, reminderIndex)} />,
        });
      }
    }
  })()
    .catch(error => console.warn("Could not update SnapStudy widgets", error))
    .finally(() => {
      refreshPromise = null;
      if (queuedLanguage !== null) void refresh(queuedLanguage);
    });

  return refreshPromise;
}

export function useStreakWidget(language: AppLanguage) {
  useEffect(() => {
    let disposed = false;
    let unsubscribeXP = () => {};
    let authSubscription: { unsubscribe: () => void } | null = null;
    const task = InteractionManager.runAfterInteractions(() => {
      if (disposed) return;
      void refresh(language);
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

export function addStreakWidget() {
  return requestPinWidget({ widgetName: STREAK_WIDGET });
}
export function addLargeStreakWidget() {
  return requestPinWidget({ widgetName: LARGE_STREAK_WIDGET });
}
export function addStudyReminderWidget() {
  return requestPinWidget({ widgetName: REMINDER_WIDGET });
}
