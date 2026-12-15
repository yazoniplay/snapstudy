# SnapStudy

**Turn your study materials into a smarter way to learn.**

SnapStudy is an AI-powered study platform built by [OpenMinde AI](https://github.com/yazoniplay). It helps students turn notes and learning materials into structured study sessions, then supports them with active recall, practice, planning, and progress tracking.

SnapStudy is built for web, iOS, and Android with a shared React Native codebase.

---

## The learning experience

SnapStudy brings the core study workflow into one place:

1. **Bring your material** — capture or provide notes and learning content.
2. **Generate study resources** — create structured summaries, flashcards, quizzes, and written practice.
3. **Practice actively** — use recall-based activities and an AI study coach to work through difficult topics.
4. **Track understanding** — review progress, mastery, and topics that need more attention.
5. **Build consistency** — plan study sessions, use focus tools, and work toward goals.

## What’s included

### AI-powered studying
- Turn notes into structured summaries.
- Generate flashcards for active recall.
- Create multiple-choice quizzes and written practice.
- Get help from an AI study coach.
- Use an extensible provider-fallback system for AI generation.

### Learning and progress
- Track study activity and learning progress.
- Calculate topic mastery and identify weaker areas.
- Support revision with learning-focused study workflows.
- Review previous study activity.

### Planning and focus
- Organize study sessions and tasks.
- Use focus tools to stay on track.
- Build consistent study habits.

### Motivation and social learning
- Earn XP, levels, achievements, and quest rewards.
- Use leaderboards and friend features.
- Chat with friends, including supported message interactions.

---

## Product architecture

SnapStudy uses a shared Expo and React Native application with Supabase-powered backend services.

| Layer | Technology |
| --- | --- |
| Application | React Native, React 19, Expo SDK 54 |
| Navigation | Expo Router |
| Language | TypeScript |
| Backend | Supabase |
| Authentication | Supabase Auth |
| Database | PostgreSQL with Row Level Security |
| Server-side logic | Supabase Edge Functions |
| File storage | Supabase Storage |
| Payments | Stripe integration |
| Testing | Jest, Jest Expo, React Native Testing Library |
| Quality checks | ESLint, TypeScript |

### AI provider architecture

AI generation is handled server-side through Supabase Edge Functions. The provider layer supports configurable provider ordering and fallback behavior, so a failed or unavailable provider does not have to end the request immediately.

Provider credentials belong in Supabase Edge Function secrets. **Never commit API keys or expose private provider credentials in client-side application code.**

The provider configuration and implementation live in the Supabase functions and should be reviewed before changing production behavior.

### Backend and data

The backend uses Supabase services for authentication, relational data, file storage, and server-side operations. Database migrations define schema changes and policies. Row Level Security should remain enabled and correctly scoped for user-owned data.

---

## Repository structure

The repository is organized around the application, shared code, backend services, and automated checks.

| Path | Purpose |
| --- | --- |
| `app/` | Expo Router screens and routes |
| `components/` | Reusable interface components |
| `lib/` | Shared application logic and utilities |
| `supabase/functions/` | Server-side Edge Functions |
| `supabase/migrations/` | Database schema and policy migrations |
| `__tests__/` | Automated tests |
| `.github/workflows/` | GitHub Actions workflows |

---

## Getting started

### Requirements

- Node.js (LTS recommended)
- npm
- A configured Supabase project
- Expo Go or an iOS/Android development environment for device testing

### Install dependencies

```bash
git clone https://github.com/yazoniplay/snapstudy.git
cd snapstudy
npm install
```

### Configure the environment

Configure the public Supabase connection values required by the app using the environment-variable names referenced in the application configuration.

Configure private service credentials as Supabase Edge Function secrets. Do not put service-role keys, payment secrets, or AI provider keys in public Expo variables, source files, or commits.

### Run the application

```bash
npm start
```

Run a specific platform:

```bash
npm run android
npm run ios
npm run web
```

### Development checks

```bash
npm run lint
npm run typecheck
npm test
```

### Web export

```bash
npm run export:web
```

---

## Backend development

Supabase Edge Functions are located in `supabase/functions/`, and database migrations are stored in `supabase/migrations/`.

When changing backend behavior:

1. Review the function and any related database policies.
2. Add or update migrations when the schema changes.
3. Keep authorization and entitlement checks server-side.
4. Keep secrets in the Supabase project configuration.
5. Test the affected function and user flow before deploying.

Deploy an individual function with the Supabase CLI after linking the correct project:

```bash
supabase functions deploy <function-name>
```

Do not deploy migrations or functions to a production project until the target project and changes have been verified.

---

## Security principles

- Keep private API credentials out of the client bundle and Git history.
- Enforce access to user data with Supabase Row Level Security.
- Perform privileged operations on trusted server-side code.
- Validate payment events and subscription entitlements on the backend.
- Treat user-generated study material and uploaded files as private user data.
- Review data export, deletion, retention, and consent behavior when changing data flows.

---

## Contributing

Changes should be focused and verifiable.

- Keep TypeScript types accurate.
- Prefer shared components and utilities over duplicated implementations.
- Add tests for important business logic and regressions.
- Avoid committing secrets, generated build output, or local environment files.
- Run linting, type checking, and relevant tests before submitting changes.

---

## About OpenMinde AI

SnapStudy is developed by **OpenMinde AI**, a product-focused software initiative exploring useful applications of AI.

- **Repository:** [yazoniplay/snapstudy](https://github.com/yazoniplay/snapstudy)
- **Organization:** [OpenMinde AI](https://github.com/yazoniplay)

---

*SnapStudy — study with purpose.*
