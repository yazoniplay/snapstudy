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

GitHub Actions completed on the latest code commit with these results:

| Check | Result |
|---|---|
| `npm install` | Passed |
| `npx tsc --noEmit` | **Failed** — remaining app-wide type errors |
| `npx eslint .` | Passed |
| `deno test supabase/functions` | Passed — 9 tests, 0 failures |
| `npx expo export --platform web` | Passed — `dist` exported |

The TypeScript failure is not caused by the new Deno test files; the remaining diagnostics include existing type issues across `app/_layout.tsx`, `app/ai-lab.tsx`, `app/ai.tsx`, `app/credits.tsx`, `app/friends.tsx`, `app/landing.tsx`, `app/progress.tsx`, `app/snapstudy-ai.tsx`, `app/study.tsx`, `app/study-hub.tsx`, `components/BottomNav.tsx`, `components/SnapStudyHomeDashboard.tsx`, and `components/StudyDashboard.tsx`. The specific diagnostics include unsupported icon names, missing style keys, invalid PromiseLike chaining, animation style overloads, and study-language/quiz typing mismatches. These still need to be fixed before CI can be green.

Database-level checks have **not** been run:

- `supabase/tests/leaderboard_privacy.sql` is present but has not been executed against a Supabase test project.
- The privacy migration has not been applied to the connected Supabase project.
- The opted-out account, hidden-column, and anonymous-role behaviors have therefore not been confirmed against a live database.

No Android/iOS device test has been performed. The successful web export is not evidence that the app works on a device.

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
