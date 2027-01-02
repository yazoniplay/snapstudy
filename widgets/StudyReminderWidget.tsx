"use no memo";
import { FlexWidget, ImageWidget, TextWidget } from "react-native-android-widget";
import { WIDGET_MASCOT } from "./mascot";

export const REMINDER_WIDGET = "StudyReminder";

export type ReminderCopy = { eyebrow: string; message: string; detail: string; heading: string; action: string; mascot: keyof typeof WIDGET_MASCOT };

export function StudyReminderWidget({ copy }: { copy: ReminderCopy }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${copy.eyebrow}. ${copy.message}. ${copy.detail}`}
      style={{ height: "match_parent", width: "match_parent", backgroundColor: "#EAF7FC", borderRadius: 22, padding: 16, justifyContent: "space-between" }}
    >
      <FlexWidget style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <TextWidget text="✦ SNAPSTUDY" style={{ fontSize: 10, fontWeight: "bold", color: "#087E9B" }} />
        <TextWidget text={copy.heading} style={{ fontSize: 9, fontWeight: "bold", color: "#4D7484" }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: "row", flex: 1, alignItems: "center", width: "match_parent" }}>
      <FlexWidget style={{ flexDirection: "column", flex: 1, justifyContent: "center", marginRight: 8 }}>
        <TextWidget text={copy.eyebrow} style={{ fontSize: 12, fontWeight: "bold", color: "#087E9B" }} />
        <TextWidget text={copy.message} maxLines={3} truncate="END" style={{ fontSize: 19, fontWeight: "bold", color: "#102B50", marginTop: 7 }} />
        <TextWidget text={copy.detail} maxLines={2} truncate="END" style={{ fontSize: 12, color: "#496B7B", marginTop: 6 }} />
      </FlexWidget>
      <ImageWidget image={WIDGET_MASCOT[copy.mascot]} imageWidth={68} imageHeight={68} />
      </FlexWidget>
      <TextWidget text={copy.action} style={{ fontSize: 10, fontWeight: "bold", color: "#087E9B" }} />
    </FlexWidget>
  );
}
