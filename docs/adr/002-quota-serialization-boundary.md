# ADR-002: Complete quota reservations only after response serialization

- **Status:** Accepted
- **Date:** 2026-12-03
- **Phase:** 1.2

## Context

The lesson endpoint reserved an AI quota unit before provider execution, then marked the reservation complete before serializing the final HTTP response. If serialization failed after provider success, the outer error path could no longer release the reservation.

## Decision

Serialize the complete lesson response before marking the reservation complete. The shared `serializeStudyResponse` helper invokes the completion callback only after `JSON.stringify` succeeds. If serialization throws, the callback is not invoked and the handler's existing error path still sees an outstanding reservation and attempts its release.

## Consequences

- Provider success followed by response-serialization failure no longer silently consumes a quota unit.
- The serialization boundary is covered by Deno tests for successful completion and circular-data failure.
- The database release RPC remains responsible for idempotent refund behavior; its concurrency and idempotency guarantees still require dedicated integration tests.
