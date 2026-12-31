const { withAndroidManifest, withDangerousMod, createRunOncePlugin } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

function withUnlockWidgetRefresh(config) {
  config = withAndroidManifest(config, config => {
    const app = config.modResults.manifest.application?.[0];
    if (!app) return config;
    app.receiver = app.receiver || [];
    const name = "com.yazoniplay.snapstudy.widget.UnlockRefreshReceiver";
    const exists = app.receiver.some(receiver => receiver.$?.["android:name"] === name);
    if (!exists) {
      app.receiver.push({
        $: {
          "android:name": name,
          "android:enabled": "true",
          "android:exported": "false",
        },
        "intent-filter": [
          { action: [{ $: { "android:name": "android.intent.action.USER_PRESENT" } }] },
        ],
      });
    }
    return config;
  });

  config = withDangerousMod(config, ["android", async config => {
    const packageDir = path.join(
      config.modRequest.platformProjectRoot,
      "app/src/main/java/com/yazoniplay/snapstudy/widget"
    );
    fs.mkdirSync(packageDir, { recursive: true });
    fs.writeFileSync(
      path.join(packageDir, "UnlockRefreshReceiver.kt"),
      `package com.yazoniplay.snapstudy.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.reactnativeandroidwidget.RNWidgetJsCommunication

/**
 * Refreshes the rotating study reminder whenever Android reports that the
 * user has unlocked the device. The widget library runs the JS task off-process.
 */
class UnlockRefreshReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_USER_PRESENT) return
        RNWidgetJsCommunication.requestWidgetUpdate(context, "StudyReminder")
    }
}
`
    );
    return config;
  }]);

  return config;
}

module.exports = createRunOncePlugin(withUnlockWidgetRefresh, "with-unlock-widget-refresh", "1.0.0");
