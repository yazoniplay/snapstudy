"use no memo";
import { FlexWidget, ImageWidget, TextWidget } from "react-native-android-widget";
import type { WidgetView } from "../lib/widget-snapshot";
import { WIDGET_MASCOT } from "./mascot";

export const LARGE_STREAK_WIDGET = "StreakLarge";

const LIT = require("../assets/streak/widget-lit.png");
const UNLIT = require("../assets/streak/widget-unlit.png");

/** Wide home-screen version of the streak card. */
export function StreakLargeWidget({ view }: { view: WidgetView }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${view.count} ${view.label}. ${view.line}`}
      style={{ height: "match_parent", width: "match_parent", flexDirection: "row", alignItems: "center", backgroundColor: "#0B2A5B", borderRadius: 24, padding: 18 }}
    >
      <ImageWidget image={WIDGET_MASCOT[view.mascot]} imageWidth={92} imageHeight={92} />
      <FlexWidget style={{ flex: 1, flexDirection: "column", justifyContent: "center", marginLeft: 16 }}>
        <FlexWidget style={{ flexDirection: "row", alignItems: "center", flexGap: 6 }}>
          <ImageWidget image={view.lit ? LIT : UNLIT} imageWidth={34} imageHeight={34} />
          <TextWidget text={String(view.count)} style={{ fontSize: 36, fontWeight: "bold", color: "#FFFFFF" }} />
        </FlexWidget>
        <TextWidget text={view.label} style={{ fontSize: 16, fontWeight: "bold", color: "#9FE3FF" }} />
        <TextWidget text={view.line} maxLines={2} truncate="END" style={{ fontSize: 13, color: "#C7E2FF", marginTop: 6 }} />
        <TextWidget text="SNAPSTUDY" style={{ fontSize: 9, fontWeight: "bold", color: "#73BEDF", marginTop: 8 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
