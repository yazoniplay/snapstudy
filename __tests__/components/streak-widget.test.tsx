import { buildWidgetTree } from "react-native-android-widget/src/api/build-widget-tree";
import { StreakWidget } from "../../widgets/StreakWidget";

// Runs the library's own converter, which throws on anything Android cannot draw.
it("converts to a native widget tree with the count and message", () => {
  const tree = buildWidgetTree(<StreakWidget view={{ count: 7, lit: true, mascot: "cheer", label: "days streak", line: "Done for today" }} />);
  const json = JSON.stringify(tree);
  expect(json).toContain('"text":"7"');
  expect(json).toContain("Done for today");
  expect(json).toContain("OPEN_APP");
});
