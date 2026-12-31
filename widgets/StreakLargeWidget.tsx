"use no memo";
import { FlexWidget, ImageWidget, TextWidget } from "react-native-android-widget";
import type { WidgetView } from "../lib/widget-snapshot";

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
      <ImageWidget image={view.lit ? LIT : UNLIT} imageWidth={82} imageHeight={82} />
      <FlexWidget style={{ flex: 1, flexDirection: "column", justifyContent: "center", marginLeft: 16 }}>
        <TextWidget text={String(view.count)} style={{ fontSize: 48, fontWeight: "bold", color: "#FFFFFF" }} />
        <TextWidget text={view.label} style={{ fontSize: 16, fontWeight: "bold", color: "#9FE3FF" }} />
        <TextWidget text={view.line} maxLines={2} truncate="END" style={{ fontSize: 13, color: "#C7E2FF", marginTop: 6 }} />
        <TextWidget text="SNAPSTUDY" style={{ fontSize: 9, fontWeight: "bold", color: "#73BEDF", marginTop: 8 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
