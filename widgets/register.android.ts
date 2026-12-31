import { createElement } from "react";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetView } from "../lib/widget-snapshot";
import { StreakWidget, STREAK_WIDGET } from "./StreakWidget";
import { readSnapshot } from "./store";

// Android may start this task in a cold/headless JS runtime. Always draw a
// safe widget immediately, then replace it with the saved snapshot if available.
registerWidgetTaskHandler(async ({ renderWidget, widgetAction, widgetInfo }) => {
  if (widgetInfo.widgetName !== STREAK_WIDGET || widgetAction === "WIDGET_DELETED") return;

  renderWidget(createElement(StreakWidget, { view: widgetView(null) }));

  try {
    const snapshot = await readSnapshot();
    if (snapshot) {
      renderWidget(createElement(StreakWidget, { view: widgetView(snapshot) }));
    }
  } catch (error) {
    console.warn("SnapStudy streak widget snapshot unavailable", error);
  }
});
