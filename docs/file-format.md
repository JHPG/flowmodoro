# File format

Every Flowmodoro implementation (the COSMIC applet in `cosmic/`, the DMS plugin in `dms/`)
reads and writes the same two files, so the timer and the stats carry over between desktops.
This page is the contract between them: change it first, then every implementation.

All instants are Unix milliseconds; all durations are milliseconds. Fields are separated by one
space, lines end with `\n`.

## State file

The current phase, shared by every applet instance of a session.

- **Path:** `$XDG_RUNTIME_DIR/flowmodoro/state`. It is a directory so the Flatpak can be granted
  it (`--filesystem=xdg-run/flowmodoro:create`): a rename onto a bind-mounted file fails.
- **Lifetime:** cleared on logout, like everything in `$XDG_RUNTIME_DIR`.
- **Content:**

  ```
  flowmodoro-state 1
  <phase>
  ```

  | Phase | Line |
  |-------|------|
  | Focus | `focus <start>` |
  | Break | `break <start> <end>` |
  | Idle  | no file, or an empty file |

- **Writes** go to a temporary file in the same directory, then a rename, so no reader sees half
  a file.
- **Readers** treat anything else, a different version included, as idle.

The COSMIC applet also keeps one-shot bell markers beside it (`over`, `late`); they are private
to the applet (see `adr/0001`).

## History file

Every finished focus and break, kept forever for the Stats tab.

- **Path:** `$XDG_DATA_HOME/flowmodoro/history` (`~/.local/share` when unset). Under Flatpak it is
  the host's data directory (`$HOST_XDG_DATA_HOME`), granted with
  `--filesystem=xdg-data/flowmodoro:create`.
- **Content:** a header line, then one entry per line, appended in order:

  ```
  flowmodoro-history 1
  focus <start> <focus>
  break <start> <earned> <taken>
  ```

  | Field | Meaning |
  |-------|---------|
  | `focus` | how long the focus lasted |
  | `earned` | the break the focus earned |
  | `taken` | how long the break actually ran |

- **Writers** start a missing or empty file with the header, and never write to a file whose
  first line is a different header: it may be a newer version they can't read.
- **Readers** skip lines they can't decode, and read a file with a different header as empty.

## Changing the format

1. Bump the version number in the header.
2. Update this page.
3. Update every implementation in the same change, with tests.
