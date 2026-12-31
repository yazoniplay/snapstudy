import { createElement } from "react";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetView } from "../lib/widget-snapshot";
import { StreakWidget, STREAK_WIDGET } from "./StreakWidget";
import { StreakLargeWidget, LARGE_STREAK_WIDGET } from "./StreakLargeWidget";
import { StudyReminderWidget, REMINDER_WIDGET } from "./StudyReminderWidget";
import { reminderFor } from "./reminder-copy";
import { nextReminderIndex, readSnapshot } from "./store";

// Keep this handler dependency-light: Android can run it in a cold, headless JS process.
registerWidgetTaskHandler(async ({ renderWidget, widgetAction, widgetInfo }) => {
  const name = widgetInfo.widgetName;
  if (widgetAction === "WIDGET_DELETED") return;

  if (name === STREAK_WIDGET || name === LARGE_STREAK_WIDGET) {
    const Widget = name === STREAK_WIDGET ? StreakWidget : StreakLargeWidget;
    renderWidget(createElement(Widget, { view: widgetView(null) }));
    try {
      const snapshot = await readSnapshot();
      if (snapshot) renderWidget(createElement(Widget, { view: widgetView(snapshot) }));
    } catch (error) {
      console.warn("SnapStudy streak widget snapshot unavailable", error);
    }
    return;
  }

  if (name === REMINDER_WIDGET) {
    try {
      const snapshot = await readSnapshot();
      const language = snapshot?.language ?? "en";
      const index = widgetAction === "WIDGET_UPDATE" ? await nextReminderIndex() : 0;
      renderWidget(createElement(StudyReminderWidget, { copy: reminderFor(language, index) }));
    } catch (error) {
      console.warn("SnapStudy reminder widget could not rotate", error);
      renderWidget(createElement(StudyReminderWidget, { copy: reminderFor("en", 0) }));
    }
  }
});
