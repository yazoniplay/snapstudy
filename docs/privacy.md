# DRAFT: requires legal review before launch

_Last updated: 30 November 2026_

This document describes the intended SnapStudy data flows. It is not a final privacy notice. Retention schedules, legal bases, processor contracts, international-transfer mechanisms, and the product's handling of children must be verified before release.

## Data controller and contact

The controller's legal name, postal address, privacy contact, and data-protection contact (if required) must be added before launch.

## Data recipients and purposes

### AI model providers

**Data sent:** When a student asks SnapStudy to analyze notes, the submitted note text and/or selected note images are sent to the configured AI model provider. When a student uses AI Chat or AI Study Coach, the chat messages and relevant study context are sent to an AI model provider. For AI Study Coach, weak-topic names are sent to personalize tutoring. If the student separately opts in, the selected study set's summary, up to eight flashcards and up to five quiz-question prompts are also sent. The Coach does not send the student's entire study history.

**Purpose:** Generate study materials and personalized explanations.

**Legal basis:** The proposed basis for optional AI Study Coach context is consent (GDPR Article 6(1)(a)). The basis for student-requested note analysis and chat must be confirmed by legal review; possible contract necessity (Article 6(1)(b)) must not be assumed without reviewing the service design.

**Retention:** SnapStudy does not intentionally retain provider prompts as a separate content archive. Provider-side prompt retention, abuse-monitoring logs, and model-training settings vary by provider and must be checked and documented for every configured provider before launch. Do not enable a provider whose retention and training terms have not been reviewed.

### Voice synthesis provider

**Data sent:** The text of the AI Coach's generated reply, the selected voice identifier, and language settings are sent to a third-party voice synthesis provider to create audio. The Coach does not intentionally send the student's full study history to the voice provider. Generated audio is returned to the app for playback.

**Purpose:** Convert the Coach's reply into speech.

**Legal basis:** Consent for the optional AI Study Coach voice feature (Article 6(1)(a), proposed; legal review required).

**Retention:** SnapStudy does not intentionally store the generated audio after playback. Provider-side request logs and retention must be confirmed from the applicable contract and settings before launch.

### Hosting and database provider

**Data processed:** Account identifiers and authentication data; profile fields; birth year and consent records; study materials and progress; weak-topic records; leaderboard settings; friend relationships; messages, reactions, and uploaded avatars/chat images; operational and security logs.

**Purpose:** Operate accounts, save study progress, support friend features, enforce consent and visibility settings, and secure the service.

**Legal basis:** Contract necessity for core account and study features; legitimate interests for service security and abuse prevention; consent for optional leaderboard participation and optional data sharing. The final basis and balancing assessment require legal review.

**Retention:** Account data is retained while the account is active and until deletion is requested, subject to legally required records and backup expiry. Backups and infrastructure logs may persist for a limited period after deletion; exact periods must be obtained from the hosting provider and documented before launch.

### Payment provider

**Data processed:** Subscription identifiers, transaction status, billing contact details, and payment metadata required to manage a purchase. Full payment-card details should be handled by the payment provider and not stored by SnapStudy.

**Purpose:** Process purchases, subscriptions, refunds, and required financial records.

**Legal basis:** Contract necessity and legal obligations relating to accounting and tax records.

**Retention:** The payment provider's statutory and contractual retention periods apply. SnapStudy must document the exact provider retention schedule and the financial records it must retain before launch.

## AI usage limits

The free plan includes five AI requests per UTC calendar day, shared across AI chat and study-material generation. The counter resets at 00:00 UTC. SnapStudy Plus has a higher daily allowance. Usage counters are stored per account and date to enforce the limit.

## Leaderboard and social visibility

Leaderboard participation is off by default and requires an explicit choice. Display name/avatar and streak/XP visibility are separate settings and default off. Students are compared only within their league. If age is unknown, the account is treated as a minor for leaderboard defaults. Users under 16 must not appear unless a valid guardian-consent process has been completed. The current implementation stores a guardian-consent timestamp field, but the guardian verification and consent-capture workflow still requires implementation and legal review.

## International transfers

Some AI model and voice providers may process data outside the EU/EEA. Before enabling each provider, SnapStudy must identify processing locations, document the transfer mechanism (such as an applicable adequacy decision or Standard Contractual Clauses), complete any required transfer assessment, and verify supplementary measures. Do not assume that a provider's general privacy statement is sufficient.

## Your rights and choices

Subject to applicable law, users may request:

- **Access:** a copy of personal data processed about them.
- **Export:** a portable copy of their account and study data. The current in-app export covers local preferences and local study data only; a complete server-side JSON export remains to be implemented.
- **Deletion:** deletion of the account, profile, social messages/reactions, avatar, and chat images through the in-app deletion control. Some records may remain temporarily in backups or where retention is legally required.
- **Withdraw consent:** turn off leaderboard participation or AI Study Coach consent. Withdrawal does not affect processing that took place before withdrawal.

Requests can be made through the privacy contact listed above, which must be supplied before launch.

## Children and young people

The product collects birth year during onboarding to apply age-appropriate defaults. Unknown age is treated as minor status. Under-16 accounts must remain hidden from the leaderboard unless a guardian has provided valid consent. A guardian identity/authority verification process, age-assurance assessment, and child-specific transparency review are still required before launch.

## Security and deletion

Access to profile rows is restricted by row-level security. Public leaderboard data is returned through a server-side function that applies consent and visibility rules. AI Coach context is filtered server-side to weak-topic names and, only after a separate opt-in, the selected study set's limited summary, flashcards and quiz prompts. Account deletion is performed through an authenticated server-side function; storage and database deletion behavior must be tested in the production Supabase project.

## Contact and complaints

Add the controller's contact details and the relevant supervisory authority/complaint route before launch.
