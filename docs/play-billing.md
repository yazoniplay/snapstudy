# Google Play billing

The Android app sells Plus and Pro through Google Play. The website keeps using Stripe.

## How a purchase is checked

1. The app buys a subscription and stamps it with the student's SnapStudy user id.
2. The `play-billing` edge function asks Google about the purchase token, checks the id,
   writes `user_subscriptions` and acknowledges the purchase.
3. A `pg_cron` job calls the same function hourly to pick up renewals, cancellations and refunds.

An unacknowledged purchase is refunded by Google after three days, so a server that is not set up
never keeps anyone's money without giving them the plan.

## Setup (once)

1. Create a Google Play Console developer account and the app `com.yazoniplay.snapstudy`.
2. Build an app bundle with `eas build --platform android --profile production` and upload it to
   a testing track.
3. Add a payments profile, then create two subscriptions, each with one monthly auto-renewing
   base plan:

   | Product ID | Price |
   | --- | --- |
   | `snapstudy_plus_monthly` | 79 SEK |
   | `snapstudy_pro_monthly` | 130 SEK |

4. In Google Cloud, enable the Google Play Android Developer API and create a service account
   with a JSON key.
5. In Play Console, under Users and permissions, invite the service account's email and let it
   view financial data and manage orders and subscriptions.
6. In Supabase, add the whole JSON key as the edge function secret `GOOGLE_PLAY_SERVICE_ACCOUNT`.
   Never commit the key.
7. Add your Google account as a license tester, install the app from the testing track and buy
   each plan. Also try cancelling, restoring and switching between Plus and Pro.
