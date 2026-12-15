<div align="center">

<img src="https://raw.githubusercontent.com/yazoniplay/snapstudy/main/assets/icon.png" width="104" alt="SnapStudy app icon" />

# SnapStudy

### Make every study session count.

**An AI-powered study platform that turns your notes into a complete learning workflow.**

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2054-111827?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.81-20232A?logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Rust core](https://img.shields.io/badge/Rust-core%20crate-000000?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![Backend](https://img.shields.io/badge/Backend-Supabase-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)

[Explore the code](https://github.com/yazoniplay/snapstudy) · [Report a bug](https://github.com/yazoniplay/snapstudy/issues) · [Open a discussion](https://github.com/yazoniplay/snapstudy/discussions)

</div>

---

## The idea

Studying shouldn't mean endlessly rereading the same page.

SnapStudy takes the material a student already has and helps turn it into something they can actively learn from: explanations, flashcards, quizzes, written practice, and a guided study workflow. Progress tools help students see what they understand and what deserves another look.

It brings **AI-assisted study creation, active recall, learning progress, planning, and motivation** together in one application.

## Inside SnapStudy

| | Capability | What it does |
|:--:|---|---|
| 📷 | **Capture & create** | Start with study notes and learning material, including camera and image-picker workflows. |
| ✦ | **AI study generation** | Create summaries, flashcards, multiple-choice quizzes, and written practice. |
| 💬 | **AI Study Coach** | Ask questions and get explanations with relevant study context. |
| 🧠 | **Knowledge mastery** | Track demonstrated understanding across recall, explanation, application, and transfer. |
| 🎯 | **Weak-topic insights** | Identify topics that may need more practice. |
| 🗓️ | **Study planning** | Organize work and build a more consistent study routine. |
| ⏱️ | **Focus tools** | Give study sessions a dedicated place and structure. |
| 🏆 | **Progress & motivation** | Earn XP, progress through levels, maintain streaks, and complete quests and achievements. |
| 👥 | **Social learning** | Connect with friends, chat, and participate in leaderboard experiences. |
| 📚 | **Study library** | Keep study material and previous work organized. |

> Feature availability can depend on authentication, account settings, platform support, backend configuration, and subscription entitlement.

## How the learning loop works

<div align="center">

```mermaid
flowchart LR
    A["Your notes"] --> B["AI study generation"]
    B --> C["Summaries"]
    B --> D["Flashcards"]
    B --> E["Quizzes & written practice"]
    C --> F["Study & practice"]
    D --> F
    E --> F
    F --> G["Learning evidence"]
    G --> H["Mastery & weak-topic insights"]
    H --> I["Plan the next review"]
    I --> F
```

</div>

The goal is not just to generate more study content. It's to help students **practice, build evidence of understanding, and decide what to review next**.

## A closer look at the learning model

SnapStudy's concept-mastery logic is designed around evidence of understanding rather than treating a single quiz score as the whole picture.

The TypeScript mastery engine models four skills:

- **Recall** — retrieve information.
- **Explain** — express an idea in your own words.
- **Apply** — use knowledge in a problem or situation.
- **Transfer** — use an idea in a new context.

It considers independent activities, sessions, study days, assistance, and demonstrated outcomes. A missed answer is treated as a diagnostic signal; it does not automatically erase knowledge demonstrated earlier.

The implementation lives in `lib/knowledge-mastery.ts`, with tests in `__tests__/lib/knowledge-mastery.test.ts`.

---

## Technology

SnapStudy is built as an Expo application with a Supabase backend and a separate Rust library for selected deterministic study logic.

| Area | Stack |
|---|---|
| App | React Native 0.81 · React 19 · Expo SDK 54 |
| Routing | Expo Router 6 |
| Language | TypeScript 5.9 |
| UI | React Native components · shared theme system |
| Backend | Supabase |
| Identity | Supabase Auth |
| Data | PostgreSQL · Row Level Security |
| Server-side workflows | Supabase Edge Functions (Deno) |
| File storage | Supabase Storage |
| AI | Server-side provider adapter and fallback architecture |
| Payments | Stripe Checkout and webhook integration |
| Native builds | Expo / EAS configuration |
| Web | Expo web export |
| Pure logic crate | Rust 2021 · `snapstudy-core` |
| Tests & quality | Jest · React Native Testing Library · Deno tests · ESLint · TypeScript |

### System overview

```mermaid
flowchart TB
    subgraph Clients["SnapStudy clients"]
      WEB["Web"]
      IOS["iOS"]
      AND["Android"]
    end

    APP["Expo / React Native application"]
    AUTH["Supabase Auth"]
    DB[("PostgreSQL + RLS")]
    STORAGE[("Supabase Storage")]
    EDGE["Supabase Edge Functions"]
    AI["Configured AI providers"]
    STRIPE["Stripe Checkout & webhooks"]
    RUST["Rust snapstudy-core crate"]

    WEB --> APP
    IOS --> APP
    AND --> APP
    APP --> AUTH
    APP --> DB
    APP --> STORAGE
    APP --> EDGE
    EDGE --> AI
    EDGE --> STRIPE
    APP -. "separate deterministic library" .-> RUST
```

The Rust crate is a standalone, dependency-free library for deterministic logic such as dates, levels, ranks, and streak calculations. The application also contains TypeScript implementations. The crate is **not represented as a native module currently wired into the React Native runtime**.

### AI provider architecture

AI requests are routed through Supabase Edge Functions rather than calling private model APIs directly from the app. The notes-analysis function supports configurable provider ordering and fallback behavior, along with response parsing and validation.

Provider credentials must be stored as Supabase Edge Function secrets. Do not commit provider keys, Stripe secrets, service-role keys, or other private credentials.

### Data and access control

Supabase provides authentication, relational storage, file storage, and server-side operations. Database migrations define schema changes and access policies. Row Level Security is an important part of the trust boundary: client-side UI checks are not a replacement for backend authorization.

---

## Repository map

```text
snapstudy/
├── app/                    # Expo Router screens and routes
├── assets/                 # App icon and static assets
├── components/             # Shared interface components
├── lib/                    # Client-side logic and services
├── core/                   # Standalone Rust study-logic crate
│   ├── Cargo.toml
│   └── src/
├── supabase/
│   ├── functions/           # Deno Edge Functions
│   ├── migrations/          # Database migrations and RLS policies
│   └── tests/               # Supabase SQL tests
├── __tests__/               # Jest and React Native tests
├── docs/
│   ├── adr/                 # Architecture decision records
│   ├── payments-setup.md
│   └── privacy.md
├── .github/workflows/       # CI and build workflows
├── app.json
├── package.json
└── README.md
```

## Run it locally

### Requirements

- Node.js 22 (matches the repository CI workflow)
- npm
- A Supabase project for authenticated and backend-powered flows
- Expo Go or a suitable native development environment for device testing
- Rust toolchain only if you want to work on `core/`

### 1. Clone and install

```bash
git clone https://github.com/yazoniplay/snapstudy.git
cd snapstudy
npm ci
```

### 2. Configure Supabase

The app reads these public client settings:

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable client key |

Create a local `.env` file for development:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

The repository currently contains fallback values in `lib/supabase.ts`; explicit environment configuration is recommended when setting up a separate development project.

**Never put a Supabase service-role key, Stripe secret, webhook signing secret, or AI provider key in an `EXPO_PUBLIC_*` variable.** Anything bundled into the client must be treated as public.

### 3. Start the app

```bash
npm start
```

Platform shortcuts:

```bash
npm run android
npm run ios
npm run web
```

### 4. Run checks

```bash
npm run typecheck
npm run lint
npm test
npm run export:web
```

### 5. Work on the Rust core

From the repository root:

```bash
cd core
cargo test
```

The crate has no external dependencies and keeps its calculations deterministic: callers provide dates and timestamps instead of relying on hidden I/O or a system clock.

---

## Backend development

Supabase functions are in `supabase/functions/`; migrations are in `supabase/migrations/`.

Typical function deployment:

```bash
supabase functions deploy <function-name>
```

Before deploying backend changes:

1. Confirm the Supabase project and environment.
2. Review authorization, validation, and related RLS policies.
3. Add a migration when the database schema or policies change.
4. Configure private credentials as Edge Function secrets.
5. Run relevant Deno tests and type checks.
6. Verify the affected flow in a non-production environment first.

Payment setup and current prerequisites are documented in [docs/payments-setup.md](docs/payments-setup.md).

## Quality and continuous integration

The GitHub Actions CI workflow on `main` and pull requests runs:

- Dependency installation with `npm ci`
- TypeScript type checking
- ESLint
- Jest app tests with coverage enabled
- Supabase Edge Function Deno tests
- Deno type checking for Edge Function TypeScript files
- Expo web export

Run the same core checks locally before pushing. A green workflow is evidence for the checks it actually runs; it is not a substitute for testing every production integration or device-specific flow.

## Privacy and security

SnapStudy handles study materials and account-related information, so security and privacy are part of the product architecture—not optional add-ons.

- Keep private credentials on the server.
- Enforce data access with Row Level Security and server-side authorization.
- Validate subscription entitlements on trusted backend code.
- Treat uploaded notes, images, messages, and study history as user data.
- Review consent, retention, export, and deletion flows before production changes.

**Privacy documentation status:** [docs/privacy.md](docs/privacy.md) is explicitly marked as a draft requiring legal review. It must not be treated as a final privacy notice or a claim that every described compliance workflow is complete.

## Project documentation

- [Architecture decision records](docs/adr/)
- [Payment setup and integration status](docs/payments-setup.md)
- [Privacy documentation draft](docs/privacy.md)
- [Change history](CHANGES.md)

## Contributing

Contributions should be focused, typed, and testable.

1. Keep changes scoped to a clear behavior or fix.
2. Preserve existing route, data, and entitlement contracts unless the change intentionally updates them.
3. Add regression tests for important logic.
4. Keep secrets and local configuration out of commits.
5. Run type checking, linting, tests, and relevant backend checks.

## About

SnapStudy is built by **OpenMinde AI**.

- **Repository:** [yazoniplay/snapstudy](https://github.com/yazoniplay/snapstudy)
- **Organization and projects:** [github.com/yazoniplay](https://github.com/yazoniplay)

<div align="center">

**SnapStudy**  
*Understand. Practice. Improve.*

</div>
