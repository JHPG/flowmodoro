# Flowmodoro

A Flowmodoro timer for the Linux desktop panel.

Unlike Pomodoro's fixed 25-minute blocks, Flowmodoro lets you focus for as long as you are in
flow. When you stop, you earn a break of **one fifth** of the time you focused
(50 min of focus → 10 min of break).

<img src="cosmic/data/screenshot.png" width="360" alt="Flowmodoro popup during a focus session">

## Pick your desktop

| Desktop | Folder | Built with | Install |
|---------|--------|------------|---------|
| [COSMIC](https://system76.com/cosmic) | [`cosmic/`](cosmic/README.md) | Rust, libcosmic | COSMIC Store (once published), Flatpak or from source |
| [DankMaterialShell](https://github.com/AvengeMedia/DankMaterialShell) | [`dms/`](dms/README.md) | QML, JavaScript | from source |

Both versions behave the same and read and write the same files, so your stats follow you when
you switch desktops:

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
