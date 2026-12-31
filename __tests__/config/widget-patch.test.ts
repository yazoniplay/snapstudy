import { readFileSync } from "fs";

// Without patches/react-native-android-widget, adding the home screen widget crashes the app.
describe("Android widget library patch", () => {
  it("is applied to the installed version", () => {
    const worker = readFileSync("node_modules/react-native-android-widget/android/src/main/java/com/reactnativeandroidwidget/oss/HeadlessJsTaskWorker.java", "utf8");
    expect(worker).toContain("SnapStudy patch");
    expect(require("../../package.json").scripts.postinstall).toBe("patch-package");
  });
});
