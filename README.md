# Flowmodoro

A Flowmodoro timer for the Linux desktop panel.

Unlike Pomodoro's fixed 25-minute blocks, Flowmodoro lets you focus for as long as you are in
flow. When you stop, you earn a break of **one fifth** of the time you focused
(50 min of focus → 10 min of break).

| COSMIC | Dux Modular Shell |
|--------|-------------------|
| <img src="cosmic/data/screenshot.png" width="320" alt="Flowmodoro popup on COSMIC during a focus"> | <img src="dms/screenshots/popout.png" width="320" alt="Flowmodoro popout on Dux Modular Shell during a focus"> |

## Features

- **Focus without a fixed block:** start a focus and stop when you're done; the break you earn
  grows with it (one fifth of the focus).
- **Live clock in the panel:** an icon while idle, the elapsed time during a focus, the remaining
  time during a break.
- **Breaks that wait for you:** a break never ends by itself. Once it runs out the panel counts up
  (`+mm:ss`) and the popup shows how late you are, until you press *End break*.
- **Fix a timer you forgot to start:** click the hours, minutes or seconds in the popup clock and
  type the right value; under an hour, `120` in the minutes makes two hours. Editing while idle
  starts a focus with that time already counted.
- **Notifications:** when a break starts, when it ends, and once more if you're still on it
  5 minutes later.
- **Sleep counts as rest:** if the computer sleeps during a focus, the focus ends when it went to
  sleep and the break starts there.
- **One timer for every monitor:** every panel shows the same phase, and it survives a panel or
  shell restart.
- **Stats tab:** today's focus, number of sessions, average and longest focus, breaks taken
  (with the break earned and how many ran late), and bars for the last seven days.
- **Stats that follow you:** both versions write the same history file, so switching between
  COSMIC and Dux Modular Shell keeps your stats.
- **Three languages:** English, Brazilian Portuguese and Spanish.

## Pick your desktop

| Desktop | Folder | Built with | Install |
|---------|--------|------------|---------|
| [COSMIC](https://system76.com/cosmic) | [`cosmic/`](cosmic/README.md) | Rust, libcosmic | COSMIC Store (once published), Flatpak or from source |
| [Dux Modular Shell](https://github.com/duxlabs-dev/dux-shell) | [`dms/`](dms/README.md) | QML, JavaScript | from source |

Both versions read and write the same files:

- the current phase in `$XDG_RUNTIME_DIR/flowmodoro/state`, cleared on logout;
- every finished focus and break in `$XDG_DATA_HOME/flowmodoro/history` (`~/.local/share` by
  default).

The format is in [`docs/file-format.md`](docs/file-format.md).

## Contributing

- Each version has its own README with build and test steps. `just test` at the root runs every
  version's tests.
- The logic is written once per version (Rust in `cosmic/src/`, JavaScript in
  `dms/Flowmodoro.js`). A behaviour change or a bug fix belongs in both.
- A file format change starts in `docs/file-format.md` and bumps the version in the header.
- Terms used across the code are defined in [`CONTEXT.md`](CONTEXT.md); design decisions are in
  [`docs/adr/`](docs/adr).

## License

[GPL-3.0-only](LICENSE)
