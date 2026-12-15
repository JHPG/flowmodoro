//! Clock parts: the arithmetic and the text behind `[h:]mm:ss`.

use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// How long has passed since `t`; zero if `t` lies in the future.
pub(crate) fn since(t: SystemTime, now: SystemTime) -> Duration {
    now.duration_since(t).unwrap_or_default()
}

/// Milliseconds since the Unix epoch: the unit the state and history files store.
pub(crate) fn millis(t: SystemTime) -> u128 {
    t.duration_since(UNIX_EPOCH).unwrap_or_default().as_millis()
}

/// Reads a millisecond count written by `millis` back into an instant.
pub(crate) fn at_millis(s: &str) -> Option<SystemTime> {
    Some(UNIX_EPOCH + Duration::from_millis(s.parse().ok()?))
}

/// Time split as (unit in seconds, text): [h,] mm, ss
pub(crate) fn parts(d: Duration) -> Vec<(u64, String)> {
    let s = d.as_secs();
    if s >= 3600 {
        vec![
            (3600, (s / 3600).to_string()),
            (60, format!("{:02}", s / 60 % 60)),
            (1, format!("{:02}", s % 60)),
        ]
    } else {
        vec![
            (60, format!("{:02}", s / 60)),
            (1, format!("{:02}", s % 60)),
        ]
    }
}

pub(crate) fn fmt(d: Duration) -> String {
    parts(d)
        .into_iter()
        .map(|(_, t)| t)
        .collect::<Vec<_>>()
        .join(":")
}

/// Replace one part (h, min or s) of `elapsed` with `v`; other parts unchanged.
/// `parse_part` caps `v`, so only the leftmost part can grow past its unit.
pub(crate) fn set_part(elapsed: Duration, unit: u64, v: u64) -> Duration {
    let e = elapsed.as_secs();
    let cur = if unit == 3600 {
        e / 3600
    } else {
        e / unit % 60
    };
    Duration::from_secs(e - cur * unit + v * unit)
}

/// Typed value for one part of the clock showing `clock`. The leftmost part takes
/// anything up to a day (under an hour, 120 minutes makes 2:00:00), since there is
/// no part to its left to carry into; the others hold only what their unit can:
/// 0..=59. A value the clock can't hold is rejected, which leaves the confirm
/// button disabled.
pub(crate) fn parse_part(clock: Duration, unit: u64, s: &str) -> Option<u64> {
    let leftmost = parts(clock).first().is_some_and(|&(u, _)| u == unit);
    let limit = if leftmost { 86_400 / unit } else { 60 };
    s.trim().parse().ok().filter(|&v| v < limit)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_clock_formats_hours_minutes_seconds() {
        assert_eq!(fmt(Duration::from_secs(65)), "01:05");
        assert_eq!(fmt(Duration::from_secs(3725)), "1:02:05");
    }

    #[test]
    fn a_part_holds_only_what_its_unit_can_hold() {
        let d = |s| Duration::from_secs(s);
        // 1:02:05: hours lead, minutes and seconds hold 0..=59
        let long = d(3725);
        assert_eq!(parse_part(long, 60, " 25 "), Some(25));
        assert_eq!(parse_part(long, 60, "59"), Some(59));
        assert_eq!(parse_part(long, 60, "60"), None);
        assert_eq!(parse_part(long, 1, "60"), None);
        assert_eq!(parse_part(long, 3600, "23"), Some(23));
        assert_eq!(parse_part(long, 3600, "24"), None);
        assert_eq!(parse_part(long, 60, "-5"), None);
        assert_eq!(parse_part(long, 60, "99999999999999999"), None);

        // 05:30 → minutes=25 → 25:30, and no carry into the hours
        assert_eq!(fmt(set_part(d(330), 60, 25)), "25:30");
        assert_eq!(fmt(set_part(d(20000), 60, 59)), "5:59:20");
        assert_eq!(fmt(set_part(d(3725), 1, 0)), "1:02:00");
        assert_eq!(fmt(set_part(d(3725), 3600, 2)), "2:02:05");
    }

    #[test]
    fn under_an_hour_the_minutes_reach_past_sixty() {
        let d = |s| Duration::from_secs(s);
        // 05:12, focus started two hours ago: type 120 in the minutes
        let short = d(312);
        assert_eq!(parse_part(short, 60, "120"), Some(120));
        assert_eq!(fmt(set_part(short, 60, 120)), "2:00:12");
        assert_eq!(parse_part(short, 60, "1439"), Some(1439));
        assert_eq!(parse_part(short, 60, "1440"), None);
        assert_eq!(parse_part(short, 1, "60"), None);
        // idle: 00:00
        assert_eq!(fmt(set_part(d(0), 60, 90)), "1:30:00");
        assert_eq!(parse_part(d(0), 60, "90"), Some(90));
    }
}
