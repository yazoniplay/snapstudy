# ADR-001: Salvage usable lesson content

- **Status:** Accepted
- **Date:** 2026-12-03
- **Phase:** 1.1

## Context

The lesson parser rejected an entire provider response when any global requirement failed, including a summary that was written as paragraphs, a small number of missing flashcards, or a few malformed quiz questions. This caused otherwise useful provider output to be discarded and triggered another provider attempt.

## Decision

Move lesson parsing into the pure shared module `supabase/functions/_shared/lesson-parser.ts`. Validate and retain each flashcard, quiz question, and written-practice item independently. Drop malformed items, cap oversized fields and collections, coerce answer letters to zero-based indices, and repair common truncated JSON responses.

Return `partial` and `issues` metadata when the response is usable but incomplete. A response is rejected for insufficient content only when it has no summary and fewer than four valid flashcards and fewer than four valid quiz questions. The study screen displays the generated item counts for partial lessons.

## Consequences

- A recoverable provider response no longer causes a full provider fallback.
- The frontend can distinguish complete from partial lessons without changing existing saved-session fields; the new metadata is optional.
- Parser behavior is covered by Deno tests for partial cards, truncation, malformed quiz items, prose summaries, answer-letter coercion, valid output, and unusable output.
- Provider quality still needs measurement against a representative corpus; parser salvage is not a substitute for improving weak lesson content.
