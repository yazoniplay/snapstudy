import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetView } from "../lib/widget-snapshot";
import { StreakWidget } from "./StreakWidget";
import { readSnapshot } from "./store";

// Android calls this when the widget is added, resized, and every half hour.
registerWidgetTaskHandler(async ({ renderWidget, widgetAction }) => {
  if (widgetAction === "WIDGET_DELETED") return;
  renderWidget(<StreakWidget view={widgetView(await readSnapshot())} />);
});
