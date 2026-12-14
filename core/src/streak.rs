//! Daily study streaks. Port of `getStreak` in `lib/gamification.ts`.

use crate::date::{parse_day, Day};
use std::collections::BTreeSet;

/// Stops counting back at this many days. The TypeScript loop breaks once `current > 4000`, so it
/// reports 4001 at the cap.
const MAX_STREAK_SCAN: u32 = 4001;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Streak {
    /// Consecutive days ending today, or ending yesterday if today has no activity yet.
    pub current: u32,
    /// Longest run of consecutive days ever.
    pub best: u32,
    pub active_today: bool,
}

/// Streak for a set of active days (study activity plus streak-freeze days) as of `today`.
/// Dates that are not valid `YYYY-MM-DD` are ignored; duplicates count once. Returns `None` only
/// if `today` itself is not a valid date.
pub fn get_streak<S: AsRef<str>>(active_days: &[S], today: &str) -> Option<Streak> {
    let today = parse_day(today)?;
    let days: BTreeSet<Day> = active_days
        .iter()
        .filter_map(|d| parse_day(d.as_ref()))
        .collect();

    let mut cursor = if days.contains(&today) {
        today
    } else {
        today - 1
    };
    let mut current = 0;
    while days.contains(&cursor) && current < MAX_STREAK_SCAN {
        current += 1;
        cursor -= 1;
    }

    let (mut best, mut run, mut previous) = (0, 0, None::<Day>);
    for &day in &days {
        run = if previous == Some(day - 1) {
            run + 1
        } else {
            1
        };
        best = best.max(run);
        previous = Some(day);
    }

    Some(Streak {
        current,
        best,
        active_today: days.contains(&today),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const TODAY: &str = "2026-12-14";

    #[test]
    fn empty_history_has_no_streak() {
        let s = get_streak::<&str>(&[], TODAY).unwrap();
        assert_eq!(
            s,
            Streak {
                current: 0,
                best: 0,
                active_today: false
            }
        );
    }

    #[test]
    fn counts_consecutive_days_ending_today() {
        let s = get_streak(&["2026-12-12", "2026-12-13", "2026-12-14"], TODAY).unwrap();
        assert_eq!(
            s,
            Streak {
                current: 3,
                best: 3,
                active_today: true
            }
        );
    }

    #[test]
    fn keeps_the_streak_alive_until_the_day_is_over() {
        let s = get_streak(&["2026-12-12", "2026-12-13"], TODAY).unwrap();
        assert_eq!(
            s,
            Streak {
                current: 2,
                best: 2,
                active_today: false
            }
        );
    }

    #[test]
    fn a_missed_day_resets_current_but_keeps_best() {
        let s = get_streak(
            &[
                "2026-12-01",
                "2026-12-02",
                "2026-12-03",
                "2026-12-04",
                "2026-12-13",
            ],
            TODAY,
        )
        .unwrap();
        assert_eq!(
            s,
            Streak {
                current: 1,
                best: 4,
                active_today: false
            }
        );
    }

    #[test]
    fn two_missed_days_end_the_streak() {
        let s = get_streak(&["2026-12-10", "2026-12-11"], TODAY).unwrap();
        assert_eq!((s.current, s.best), (0, 2));
    }

    #[test]
    fn duplicates_and_invalid_dates_are_ignored() {
        let s = get_streak(
            &[
                "2026-12-14",
                "2026-12-14",
                "nope",
                "2026-02-30",
                "2026-12-13",
            ],
            TODAY,
        )
        .unwrap();
        assert_eq!((s.current, s.best), (2, 2));
    }

    #[test]
    fn runs_across_month_and_year_boundaries() {
        let s = get_streak(&["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01").unwrap();
        assert_eq!((s.current, s.best), (3, 3));
    }

    #[test]
    fn rejects_an_invalid_today() {
        assert_eq!(get_streak(&["2026-12-14"], "14/12/2026"), None);
    }

    #[test]
    fn scan_is_bounded() {
        let days: Vec<String> = (0..4100)
            .map(|i| crate::date::format_day(20_000 - i))
            .collect();
        let today = crate::date::format_day(20_000);
        let s = get_streak(&days, &today).unwrap();
        assert_eq!(s.current, MAX_STREAK_SCAN);
        assert_eq!(s.best, 4100);
    }
}
