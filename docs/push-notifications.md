# Streak reminder notifications

Two layers, so a student gets one reminder an evening and never two:

1. **On the phone** (`lib/reminders.ts`): 19:00 for the next seven days, rescheduled whenever the app is used. Needs no setup.
2. **From the server** (`send-streak-reminders`): on day 7, 8, 10, 14, 21 and 30 away. Needs the steps below.

## Turning on the server layer for Android

1. `npx eas-cli init` in the project, and commit the `extra.eas.projectId` it adds to `app.json`.
2. Create a Firebase project, add an Android app with package `com.yazoniplay.snapstudy`, save `google-services.json` in the project root and set `expo.android.googleServicesFile` in `app.json`.
3. Upload the FCM V1 service account key with `npx eas-cli credentials`. Do not commit that key.
4. Build a new APK: `npx eas-cli build -p android --profile preview`.

The database table, the hourly schedule and the function are already deployed.
