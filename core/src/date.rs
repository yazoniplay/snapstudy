//! Calendar-day arithmetic on `YYYY-MM-DD` strings, with no time zone and no clock.
//!
//! The app already resolves "today" in the user's local time zone, so the core only needs to count
//! days. Uses the proleptic Gregorian civil-date algorithms (H. Hinnant), valid for any year.

/// A calendar day as a count of days since 1970-01-01.
pub type Day = i64;

/// Parse `YYYY-MM-DD`. Returns `None` for anything else, including impossible dates like `2026-02-30`.
pub fn parse_day(text: &str) -> Option<Day> {
    let mut parts = text.split('-');
    let year: i64 = parts.next()?.parse().ok()?;
    let month: i64 = parts.next()?.parse().ok()?;
    let day: i64 = parts.next()?.parse().ok()?;
    if parts.next().is_some()
        || !(1..=12).contains(&month)
        || day < 1
        || day > days_in_month(year, month)
    {
        return None;
    }
    Some(days_from_civil(year, month, day))
}

/// Format a day back to `YYYY-MM-DD`.
pub fn format_day(day: Day) -> String {
    let (y, m, d) = civil_from_days(day);
    format!("{y:04}-{m:02}-{d:02}")
}

fn is_leap(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

fn days_in_month(year: i64, month: i64) -> i64 {
    match month {
        2 if is_leap(year) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

fn days_from_civil(year: i64, month: i64, day: i64) -> Day {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn civil_from_days(days: Day) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    (y, m, d)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn epoch_is_day_zero() {
        assert_eq!(parse_day("1970-01-01"), Some(0));
        assert_eq!(parse_day("1970-01-02"), Some(1));
        assert_eq!(parse_day("1969-12-31"), Some(-1));
    }

    #[test]
    fn round_trips_across_month_year_and_leap_boundaries() {
        for text in [
            "2024-02-29",
            "2026-12-14",
            "2026-12-31",
            "2027-01-01",
            "2000-02-29",
            "1900-03-01",
            "0001-01-01",
        ] {
            assert_eq!(format_day(parse_day(text).unwrap()), text);
        }
    }

    #[test]
    fn consecutive_days_differ_by_one() {
        let d = |t| parse_day(t).unwrap();
        assert_eq!(d("2026-12-31") + 1, d("2027-01-01"));
        assert_eq!(d("2024-02-28") + 2, d("2024-03-01"));
        assert_eq!(d("2026-02-28") + 1, d("2026-03-01"));
        assert_eq!(d("1900-02-28") + 1, d("1900-03-01"));
    }

    #[test]
    fn rejects_malformed_and_impossible_dates() {
        for bad in [
            "",
            "2026-12",
            "2026-13-01",
            "2026-00-10",
            "2026-02-30",
            "2026-04-31",
            "2025-02-29",
            "2026-12-14-1",
            "abc",
        ] {
            assert_eq!(parse_day(bad), None, "{bad}");
        }
    }
}
