import { createElement } from "react";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetView } from "../lib/widget-snapshot";
import { StreakWidget, STREAK_WIDGET } from "./StreakWidget";
import { readSnapshot } from "./store";

// This task can run while the UI process is cold. Keep it local-only and fail-safe.
registerWidgetTaskHandler(async ({ renderWidget, widgetAction, widgetInfo }) => {
  if (widgetInfo.widgetName !== STREAK_WIDGET || widgetAction === "WIDGET_DELETED") return;

  try {
    const snapshot = await readSnapshot();
    renderWidget(createElement(StreakWidget, { view: widgetView(snapshot) }));
  } catch (error) {
    console.warn("SnapStudy streak widget render failed", error);
    // A stale/corrupt snapshot must never prevent the launcher from drawing the widget.
    try {
      renderWidget(createElement(StreakWidget, { view: widgetView(null) }));
    } catch (fallbackError) {
      console.warn("SnapStudy streak widget fallback render failed", fallbackError);
    }
  }
});
