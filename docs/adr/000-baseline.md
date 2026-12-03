# ADR-000: Baseline and verification guardrails

- **Status:** Accepted as the Phase 0 starting record
- **Date:** 2026-12-03
- **Repository:** `yazoniplay/snapstudy`
- **Baseline commit:** `19e97393905eb43b981598b78fb231c510aa4d15`

## Context

Phase 0 needs a reproducible record of what is already verified before changing the build or test system. The baseline was inspected from the `main` branch and the GitHub Actions run for the baseline commit:

- CI run: [#144](https://github.com/yazoniplay/snapstudy/actions/runs/46719271155)
- Web deployment run: [#1011](https://github.com/yazoniplay/snapstudy/actions/runs/46719271203)

The CI run completed successfully on 2026-12-01. Its executed steps were dependency installation, `npx tsc --noEmit`, `npx eslint .`, `deno test supabase/functions`, `deno check supabase/functions/study-chat/index.ts`, and `npx expo export --platform web`.

## Observed baseline

| Area | Observed state |
|---|---|
| TypeScript | `npx tsc --noEmit` passed on baseline CI |
| ESLint | `npx eslint .` passed on baseline CI |
| Deno tests | 9 passed, 0 failed |
| Edge Function type-check | Only `supabase/functions/study-chat/index.ts` is checked |
| Expo web export | Passed; output exported to `dist` |
| App test harness | No Jest configuration or app test script; no app tests found in the repository inventory |
| Package scripts | `lint` and `export:web` exist; `typecheck` and `test` are absent |
| Dependency lockfile | No `package-lock.json` found at repository root; CI currently runs `npm install` |
| TypeScript scope | `tsconfig.json` is strict and excludes `supabase/functions` |
| Branch protection | The `main` branch API reports protection disabled and no required status checks |

The nine Deno tests are distributed across the shared chat-input, study-context, weak-topic-mastery test files and analyze-notes tests. This is a useful existing foundation, not evidence of comprehensive Edge Function coverage.

The earlier reported TypeScript errors in individual screens are **not present in this baseline CI result**. Do not reintroduce or duplicate fixes for issues that are already resolved.

## Decisions

1. Preserve the existing Expo SDK 54 / React Native 0.81 application and its current route/storage contracts while adding verification.
2. Keep `app/-ai.tsx`: inspection of the current route inventory identifies it as a legacy compatibility route, so it is not safe to classify as dead code.
3. Add a Jest + React Native Testing Library harness before adding application tests. Prefer pure, deterministic logic tests first.
4. Add explicit npm scripts for typecheck and tests, then make CI call those scripts.
5. Expand Deno type-checking to every Edge Function only after validating the complete set; a single checked function is not a sufficient gate.
6. Do not claim Phase 0 complete until the full required gate set passes on the resulting commit. No test result in this record is a substitute for rerunning tests after changes.

## Consequences

- Existing CI is green but incomplete: it has no app test gate and checks only one Edge Function with `deno check`.
- The lack of a committed npm lockfile means dependency resolution is not pinned in CI.
- Branch protection is not enforcing the successful CI workflow on `main`; repository settings must be updated separately if the owner wants server-enforced required checks.
- Coverage is currently unmeasured. The Phase 0 target of at least 60% coverage of `lib/` remains open until an instrumented test run reports it.

## Phase 0 exit criteria

- `npm run typecheck`, `npm run lint`, `npm run test`, `deno test supabase/functions`, comprehensive `deno check`, and Expo web export all pass.
- At least 10 app tests exist and pass.
- `lib/` coverage is at least 60%.
- CI runs each gate and the result is green on `main`.
