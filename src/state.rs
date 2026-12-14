//! The shared state every applet instance reads and writes, and the one-shot
//! bells beside it. The mechanism is settled in `docs/adr/0001`; read it before
//! proposing to change how the instances find each other.

use crate::clock::{at_millis, millis};
use std::fs;
use std::path::PathBuf;

use crate::phase::{Phase, LATE_NUDGE};
use crate::tr::tr;

// Panel runs one applet process per monitor; they share state through this file.
// Missing file = Idle.

/// A directory, not a file: the Flatpak grants `xdg-run/flowmodoro` as a bind
/// mount, and a rename onto a mounted file fails. Same path inside and outside
/// the sandbox, so other shells (the DMS plugin) see the same phase.
fn state_dir() -> PathBuf {
    std::env::var_os("XDG_RUNTIME_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
        .join("flowmodoro")
}

/// The directory may not exist yet, and a missing directory means state and
/// bells fail silently.
fn ensure_state_dir() {
    drop(fs::create_dir_all(state_dir()));
}

fn state_path() -> PathBuf {
    state_dir().join("state")
}

/// One-shot bell: a marker file whose existence records that this notification
/// already fired, so N applet instances produce one notification.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum Bell {
    Over,
    Late,
}

impl Bell {
    const ALL: [Bell; 2] = [Bell::Over, Bell::Late];

    fn name(self) -> &'static str {
        match self {
            Bell::Over => "over",
            Bell::Late => "late",
        }
    }

    fn path(self) -> PathBuf {
        state_dir().join(self.name())
    }

    /// true exactly once per break: only the instance that creates the marker
    /// gets to notify.
    pub(crate) fn fires(self) -> bool {
        ensure_state_dir();
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(self.path())
            .is_ok()
    }

    /// a new break starts with fresh bells
    pub(crate) fn clear_all() {
        for b in Bell::ALL {
            drop(fs::remove_file(b.path()));
        }
    }

    pub(crate) fn copy(self) -> (&'static str, String) {
        let t = tr();
        match self {
            Bell::Over => (t.break_over, t.break_over_body.into()),
            Bell::Late => (t.still_away, (t.still_away_body)(LATE_NUDGE.as_secs() / 60)),
        }
    }
}

/// First line of the state file; format in `docs/file-format.md`.
const HEADER: &str = "flowmodoro-state 1";

fn encode(p: Phase) -> Option<String> {
    match p {
        Phase::Idle => None,
        Phase::Focus(t) => Some(format!("{HEADER}\nfocus {}", millis(t))),
        Phase::Break(s, e) => Some(format!("{HEADER}\nbreak {} {}", millis(s), millis(e))),
    }
}

/// Any other version reads as Idle: the state only lives until logout.
fn decode(s: &str) -> Phase {
    let mut lines = s.lines();
    if lines.next().map(str::trim) != Some(HEADER) {
        return Phase::Idle;
    }
    let mut w = lines.next().unwrap_or_default().trim().split(' ');
    match (
        w.next().unwrap_or_default(),
        w.next().and_then(at_millis),
        w.next().and_then(at_millis),
    ) {
        ("focus", Some(t), None) => Phase::Focus(t),
        ("break", Some(s), Some(e)) => Phase::Break(s, e),
        _ => Phase::Idle,
    }
}

pub(crate) fn load() -> Phase {
    fs::read_to_string(state_path()).map_or(Phase::Idle, |s| decode(&s))
}

pub(crate) fn save(p: Phase) {
    let path = state_path();
    match encode(p) {
        None => drop(fs::remove_file(path)),
        Some(s) => {
            // write + rename so the other instance never reads a half-written file
            let tmp = path.with_extension(std::process::id().to_string());
            ensure_state_dir();
            if fs::write(&tmp, s).is_ok() {
                let _ = fs::rename(tmp, path);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, UNIX_EPOCH};

    #[test]
    fn the_phase_survives_the_round_trip() {
        let t = UNIX_EPOCH + Duration::from_millis(1_700_000_000_123);
        for p in [
            Phase::Focus(t),
            Phase::Break(t, t + Duration::from_secs(600)),
        ] {
            assert_eq!(decode(&encode(p).unwrap()), p);
        }
        assert_eq!(encode(Phase::Idle), None);
        assert_eq!(
            encode(Phase::Focus(t)).unwrap(),
            "flowmodoro-state 1\nfocus 1700000000123"
        );
        for bad in [
            "flowmodoro-state 1\nbreak 1700000000123",
            "flowmodoro-state 1\nfocus 1 2",
            "flowmodoro-state 1\ngarbage",
            "focus 1700000000123",
            "flowmodoro-state 2\nfocus 1700000000123",
            "",
        ] {
            assert_eq!(decode(bad), Phase::Idle, "{bad:?}");
        }
    }

    #[test]
    fn bells_are_one_shot_per_break() {
        let dir = std::env::temp_dir().join(format!("flowmodoro-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::env::set_var("XDG_RUNTIME_DIR", &dir);
        assert!(Bell::Over.fires());
        assert!(!Bell::Over.fires());
        assert!(Bell::Late.fires());
        assert!(!Bell::Late.fires());
        // a new break re-arms both
        Bell::clear_all();
        assert!(Bell::Over.fires());
        assert!(Bell::Late.fires());
        drop(std::fs::remove_dir_all(&dir));
    }
}
