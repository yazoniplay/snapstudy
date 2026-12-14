//! Pure study logic for SNAPSTUDY, ported from `lib/gamification.ts` and `lib/weak-topic-mastery.ts`.
//!
//! The crate has no I/O and no clock: callers pass dates and timestamps in, so every function is
//! deterministic and testable. Storage and UI stay in the Expo app.

pub mod level;

pub use level::{get_level, get_rank, Level, Rank};
