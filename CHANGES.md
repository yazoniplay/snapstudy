# SnapStudy privacy and correctness hardening

Base reference: `1513e6efa073d4f814bfdd3a48c117092ba4b9ea`

All changes in this work were committed directly to `main`.

## Implemented

### Phase 1 — AI pipeline and weak-topic correctness

- Replaced the notes JSON scanner with string-aware brace scanning and a trailing-comma repair pass that skips quoted string values.
- Added Deno tests for escaped quotes, braces inside nested string values, and actual trailing commas.
- Removed AI Horde and its anonymous volunteer-worker routing.
- Removed the Gemini URL sentinel; Gemini now has a separate request function.
- Removed hard-coded provider fallback model guesses. Provider model IDs must be configured explicitly. A TODO remains to verify each configured model against the provider's live model list.
- Moved chat message normalization into a shared server helper. It accepts only `user` and `assistant` roles, drops client-supplied `system` messages, and caps history at 12 messages / 16,000 characters, with the combined study/research context separately capped at 8,000 characters.
- Added a server-side allowlist for Coach study context. It accepts weak-topic names and only includes session topic names when the session-topic opt-in is true. Session summaries are excluded.
- Added tests for system-message rejection, message limits, mastered-topic filtering, and session-topic opt-in.
- Added `lib/weak-topic-mastery.ts` and used it in study mode, AI quizzes, and AI flashcards. Two correct answers in a row mark an item mastered; a wrong answer resets the streak.
- AI Coach requests no longer send a client-created system prompt. The server owns its system prompt and context allowlist.
- Added a Plus entitlement check to `study-chat` for requests marked as AI Study Coach.
- Added the missing `coach-tts` Edge Function with authenticated user validation and server-side Plus entitlement checking. The Cartesia model ID must be set as `CARTESIA_MODEL_ID`; it is intentionally not guessed.

### Phase 2 — consent and privacy

- Added a migration with explicit leaderboard consent timestamps, independent identity/stat visibility settings, birth-year and guardian-consent fields, weekly XP/league fields, and AI Coach consent fields.
- Changed leaderboard enrollment defaults to off and backfilled rows with no consent timestamp to opted out.
- Removed the automatic `leaderboard_opt_in: true` update from Account.
- Added a default-off leaderboard choice and birth-year collection during onboarding.
- Added a one-time default-off prompt for existing users who have never chosen.
- Added independent name/avatar and streak/XP visibility controls, plus a one-tap leave action.
- Replaced direct leaderboard table reads with `get_weekly_leaderboard()`, which returns only opted-in users in the viewer's league and applies anonymous naming and stat visibility on the server.
- Restricted direct profile-row reads to the authenticated owner. Public profile and social discovery RPCs were tightened to return only permitted profile fields to friends or opted-in discoverable users.
- Added a first-session AI Coach consent screen with an optional session-topic toggle and a versioned consent record. Voice provider access is deferred until consent is accepted. Added a one-tap Account control to withdraw that consent.
- Added an authenticated server-side `delete-my-data` function and a destructive confirmation modal. It deletes profile/social records and attempts to remove avatar and chat-image storage objects before deleting the auth user.
- Added `supabase/tests/leaderboard_privacy.sql` for post-migration checks of anonymous profile reads, opted-out leaderboard visibility, hidden profile rows, and null-consent enrollment.
- Added `docs/privacy.md`, marked as a draft, and linked it from Account.
- The current export remains local-only. A complete server-side JSON export is listed below as unfinished.

### Phase 3 — engineering baseline

- Added an Expo flat-config ESLint setup.
- Added CI checks for TypeScript, ESLint, Deno tests, and Expo web export.
- Excluded Deno Edge Functions from the app's TypeScript project so they are checked by Deno rather than the React Native TypeScript compiler.

## Verification status

The following tests were added but have **not yet been confirmed passing** in a completed CI run:

- JSON extraction Deno tests.
- Chat system-message rejection and context-size tests.
- Weak-topic mastery and coach-context tests.
- Study-context session-topic opt-in tests.

GitHub Actions initially failed during Node setup because npm caching was enabled without a lockfile. The cache setting was removed. A new CI run was triggered for the updated workflow; its final result must be checked before release.

Not yet verified:

- `npx tsc --noEmit` on the final commit.
- `deno test supabase/functions` on the final commit.
- `npx expo export --platform web` on the final commit.
- SQL migration application against the actual Supabase project.
- RLS integration tests using anonymous and authenticated database roles.
- That an account with `consent_set_at IS NULL` remains opted out after migration.
- That an opted-out account is absent from the leaderboard RPC in a live database.
- That another user cannot read hidden profile columns in the deployed database.
- That the deletion function removes every storage object and database record in the production project.
- Any real-device testing. No device test has been performed, so app behavior on Android/iOS is not claimed as verified.

## Outstanding work before launch

1. **Leaderboard league progression:** the schema and RPC now expose weekly XP and league fields, but a trusted server-side XP-award pipeline, weekly reset, promotion/demotion job, and league-specific ranking rules are not implemented. Do not treat the leaderboard as a finished weekly league system yet.
2. **Guardian consent:** birth year is collected and under-16/unknown-age users remain hidden by default. A guardian identity/authority verification and consent-capture workflow is not implemented. Under-16 users therefore cannot currently opt in through the app.
3. **Full JSON export:** implement a server-side export covering profile, study data, messages, reactions, and uploaded files.
4. **RLS integration tests:** add and run database-level tests for anonymous reads, opt-in filtering, and hidden-column access.
5. **Migration deployment:** apply the new SQL migration to Supabase and verify all functions and policies against the deployed schema.
6. **Provider audit:** verify configured model IDs, provider data-processing terms, retention, training settings, and EU/EEA transfer mechanisms. Set `CARTESIA_MODEL_ID` to a verified model ID.
7. **Coach TTS deployment:** deploy the new Edge Function and configure its secrets before using voice mode.
8. **Formatting last:** Prettier and the readability-only split of `app/account.tsx`, `app/progress.tsx`, and `components/SnapStudyHomeDashboard.tsx` were not performed. Keep that work in its own separate commit.

## Required legal review

The following must be reviewed by qualified counsel before launch:

- The privacy policy and controller/contact details.
- GDPR legal bases for each processing purpose, including optional AI processing and leaderboard visibility.
- Minors' handling, age assurance, and valid guardian consent.
- International transfers to AI and voice providers outside the EU/EEA, including transfer mechanisms and assessments.
- Provider retention, training, logging, and deletion terms.
