//! XP levels and rank titles. Port of `getLevel` and `getRank` in `lib/gamification.ts`.

/// Hard stop for the level loop, matching the TypeScript implementation.
const MAX_LEVEL: u32 = 1000;

#[derive(Debug, Clone, PartialEq)]
pub struct Level {
    pub level: u32,
    pub floor_xp: u64,
    pub next_xp: u64,
    pub progress_xp: u64,
    pub needed_xp: u64,
    /// Fraction of the current level completed, in `0.0..=1.0`.
    pub progress: f64,
}

/// Level for a total XP amount. Level N+1 starts at `N * N * 100` XP, so level 2 needs 100 XP,
/// level 3 needs 400, level 4 needs 900. NaN and negative input count as zero; positive infinity
/// reaches the level cap, as in the TypeScript original.
pub fn get_level(total_xp: f64) -> Level {
    // `as u64` saturates, so +inf becomes u64::MAX and NaN becomes 0.
    let xp = if total_xp > 0.0 {
        total_xp.floor() as u64
    } else {
        0
    };
    let (mut level, mut floor_xp, mut next_xp) = (1u32, 0u64, 100u64);
    while xp >= next_xp && level < MAX_LEVEL {
        level += 1;
        floor_xp = next_xp;
        next_xp = u64::from(level) * u64::from(level) * 100;
    }
    let progress_xp = xp - floor_xp;
    let needed_xp = next_xp - floor_xp;
    let progress = (progress_xp as f64 / needed_xp.max(1) as f64).clamp(0.0, 1.0);
    Level {
        level,
        floor_xp,
        next_xp,
        progress_xp,
        needed_xp,
        progress,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rank {
    pub title: &'static str,
    /// Title of the next rank, empty at the top.
    pub next: &'static str,
    pub icon: &'static str,
}

pub fn get_rank(level: u32) -> Rank {
    let (title, next, icon) = match level {
        100.. => ("Legendary Scholar", "", "👑"),
        50..=99 => ("Grand Sage", "Legendary Scholar", "🌌"),
        25..=49 => ("Master Scholar", "Grand Sage", "🏆"),
        15..=24 => ("Knowledge Seeker", "Master Scholar", "🔮"),
        10..=14 => ("Rising Scholar", "Knowledge Seeker", "✨"),
        5..=9 => ("Apprentice", "Rising Scholar", "📖"),
        _ => ("Novice Scholar", "Apprentice", "🌱"),
    };
    Rank { title, next, icon }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn starts_at_level_one() {
        let l = get_level(0.0);
        assert_eq!(
            (l.level, l.floor_xp, l.next_xp, l.progress_xp, l.needed_xp),
            (1, 0, 100, 0, 100)
        );
        assert_eq!(l.progress, 0.0);
    }

    #[test]
    fn level_thresholds_are_n_squared_times_100() {
        assert_eq!(get_level(99.0).level, 1);
        assert_eq!(get_level(100.0).level, 2);
        assert_eq!(get_level(399.0).level, 2);
        assert_eq!(get_level(400.0).level, 3);
        assert_eq!(get_level(900.0).level, 4);
    }

    #[test]
    fn reports_progress_inside_a_level() {
        let l = get_level(250.0);
        assert_eq!(
            (l.level, l.floor_xp, l.next_xp, l.progress_xp, l.needed_xp),
            (2, 100, 400, 150, 300)
        );
        assert!((l.progress - 0.5).abs() < 1e-9);
    }

    #[test]
    fn treats_bad_input_as_zero_and_floors_fractions() {
        assert_eq!(get_level(-50.0).level, 1);
        assert_eq!(get_level(f64::NAN).level, 1);
        assert_eq!(get_level(f64::NEG_INFINITY).level, 1);
        assert_eq!(get_level(100.9).level, 2);
    }

    #[test]
    fn stops_at_the_level_cap() {
        assert_eq!(get_level(1e15).level, 1000);
        assert_eq!(get_level(f64::INFINITY).level, 1000);
    }

    #[test]
    fn rank_boundaries() {
        assert_eq!(get_rank(1).title, "Novice Scholar");
        assert_eq!(get_rank(4).title, "Novice Scholar");
        assert_eq!(get_rank(5).title, "Apprentice");
        assert_eq!(get_rank(10).title, "Rising Scholar");
        assert_eq!(get_rank(15).title, "Knowledge Seeker");
        assert_eq!(get_rank(25).title, "Master Scholar");
        assert_eq!(get_rank(50).title, "Grand Sage");
        assert_eq!(get_rank(100).title, "Legendary Scholar");
        assert_eq!(get_rank(100).next, "");
    }
}
