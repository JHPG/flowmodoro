//! The history file: every finished focus and break, one line each, kept forever
//! so the Stats tab survives logout. Pure format and IO; `stats.rs` reads it.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use crate::clock::{at_millis, millis};

#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Entry {
    Focus {
        start: SystemTime,
        focus: Duration,
    },
    Break {
        start: SystemTime,
        earned: Duration,
        taken: Duration,
    },
}

pub(crate) fn encode(e: &Entry) -> String {
    match e {
        Entry::Focus { start, focus } => {
            format!("focus {} {}", millis(*start), focus.as_millis())
        }
        Entry::Break {
            start,
            earned,
            taken,
        } => format!(
            "break {} {} {}",
            millis(*start),
            earned.as_millis(),
            taken.as_millis()
        ),
    }
}

fn dur(s: &str) -> Option<Duration> {
    Some(Duration::from_millis(s.parse().ok()?))
}

/// None for anything that isn't a whole, well-formed line.
pub(crate) fn decode(line: &str) -> Option<Entry> {
    let fields: Vec<&str> = line.split_whitespace().collect();
    match fields.as_slice() {
        ["focus", start, focus] => Some(Entry::Focus {
            start: at_millis(start)?,
            focus: dur(focus)?,
        }),
        ["break", start, earned, taken] => Some(Entry::Break {
            start: at_millis(start)?,
            earned: dur(earned)?,
            taken: dur(taken)?,
        }),
        _ => None,
    }
}

/// First line of the history file; format in `docs/file-format.md`.
const HEADER: &str = "flowmodoro-history 1";

/// A file of this version, or an empty one. Any other is left alone: it may be
/// a newer version this build can't read, and appending would corrupt it.
fn is_ours(text: &str) -> bool {
    text.is_empty() || text.lines().next().map(str::trim) == Some(HEADER)
}

/// Decodes a whole file, skipping lines it can't read; nothing for a foreign file.
fn parse(text: &str) -> Vec<Entry> {
    if !is_ours(text) {
        return Vec::new();
    }
    text.lines().skip(1).filter_map(decode).collect()
}

fn non_empty(var: &str) -> Option<PathBuf> {
    std::env::var_os(var)
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
}

pub(crate) fn path() -> Option<PathBuf> {
    // inside Flatpak XDG_DATA_HOME is the sandbox's; the host's is shared with other shells
    let data = non_empty("HOST_XDG_DATA_HOME")
        .or_else(|| non_empty("XDG_DATA_HOME"))
        .or_else(|| non_empty("HOME").map(|h| h.join(".local/share")))?;
    Some(data.join("flowmodoro").join("history"))
}

/// Errors are ignored, as in `state.rs`: a lost history line must not break the timer.
pub(crate) fn append(e: &Entry) {
    if let Some(path) = path() {
        append_to(&path, e);
    }
}

fn append_to(path: &Path, e: &Entry) {
    if let Some(dir) = path.parent() {
        drop(fs::create_dir_all(dir));
    }
    let text = fs::read_to_string(path).unwrap_or_default();
    if !is_ours(&text) {
        return;
    }
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(path) {
        if text.is_empty() {
            drop(writeln!(file, "{HEADER}"));
        }
        drop(writeln!(file, "{}", encode(e)));
    }
}

/// Missing file = no history yet.
pub(crate) fn load() -> Vec<Entry> {
    path()
        .and_then(|p| fs::read_to_string(p).ok())
        .map(|text| parse(&text))
        .unwrap_or_default()
}

/// Modification time of the history file: lets the Stats tab skip re-reading it.
pub(crate) fn modified() -> Option<SystemTime> {
    fs::metadata(path()?).ok()?.modified().ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::UNIX_EPOCH;

    fn at(s: u64) -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(s)
    }

    #[test]
    fn each_entry_survives_a_round_trip_through_its_line() {
        let focus = Entry::Focus {
            start: at(1_700_000_000),
            focus: Duration::from_millis(1500),
        };
        let brk = Entry::Break {
            start: at(1_700_000_100),
            earned: Duration::from_secs(300),
            taken: Duration::from_secs(420),
        };
        for e in [focus, brk] {
            assert_eq!(decode(&encode(&e)), Some(e));
        }
    }

    #[test]
    fn garbage_and_truncated_lines_are_skipped() {
        let text = "flowmodoro-history 1\nfocus 1000 2000\nnonsense\nbreak 1000 300000\n\nbreak 3000 1000 2000 9\n";
        assert_eq!(
            parse(text),
            vec![Entry::Focus {
                start: at(1),
                focus: Duration::from_secs(2),
            }]
        );
    }

    #[test]
    fn a_file_of_another_version_is_neither_read_nor_written() {
        assert_eq!(parse("focus 1000 2000\n"), vec![]);
        assert_eq!(parse("flowmodoro-history 2\nfocus 1000 2000\n"), vec![]);

        let dir = std::env::temp_dir().join(format!("flowmodoro-history-{}", std::process::id()));
        let path = dir.join("history");
        let e = Entry::Focus {
            start: at(1),
            focus: Duration::from_secs(2),
        };
        append_to(&path, &e);
        append_to(&path, &e);
        let ours = fs::read_to_string(&path).unwrap();
        assert_eq!(
            ours,
            "flowmodoro-history 1\nfocus 1000 2000\nfocus 1000 2000\n"
        );
        assert_eq!(parse(&ours), vec![e.clone(), e.clone()]);

        fs::write(&path, "flowmodoro-history 2\nwhatever\n").unwrap();
        append_to(&path, &e);
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "flowmodoro-history 2\nwhatever\n"
        );
        drop(fs::remove_dir_all(&dir));
    }
}
