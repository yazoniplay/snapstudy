"use no memo";
import { FlexWidget, ImageWidget, TextWidget } from "react-native-android-widget";
import type { WidgetView } from "../lib/widget-snapshot";
import { WIDGET_MASCOT } from "./mascot";

export const STREAK_WIDGET = "Streak";

const LIT = require("../assets/streak/widget-lit.png");
const UNLIT = require("../assets/streak/widget-unlit.png");

/** Drawn with Android widget primitives, not React Native views. */
export function StreakWidget({ view }: { view: WidgetView }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${view.count} ${view.label}. ${view.line}`}
      style={{ height: "match_parent", width: "match_parent", alignItems: "center", justifyContent: "center", backgroundColor: "#0B2A5B", borderRadius: 24, padding: 10 }}
    >
      <ImageWidget image={WIDGET_MASCOT[view.mascot]} imageWidth={52} imageHeight={52} />
      <FlexWidget style={{ flexDirection: "row", alignItems: "center", flexGap: 4 }}>
        <ImageWidget image={view.lit ? LIT : UNLIT} imageWidth={26} imageHeight={26} />
        <TextWidget text={String(view.count)} style={{ fontSize: 28, fontWeight: "bold", color: "#FFFFFF" }} />
      </FlexWidget>
      <TextWidget text={view.label} style={{ fontSize: 13, fontWeight: "bold", color: "#9FE3FF" }} />
      <TextWidget text={view.line} maxLines={2} truncate="END" style={{ fontSize: 11, color: "#C7E2FF", textAlign: "center", marginTop: 4 }} />
    </FlexWidget>
  );
}
