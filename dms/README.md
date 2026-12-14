# Flowmodoro for DankMaterialShell

Part of [Flowmodoro](../README.md); the same timer also runs on [COSMIC](../cosmic/README.md),
sharing the stats.

A [DankMaterialShell](https://github.com/AvengeMedia/DankMaterialShell) (DMS) plugin: a bar pill
that shows an icon while idle and the clock during a phase, with a popout holding the *Timer* and
*Stats* tabs.

## How it works

The timer behaves as in the [COSMIC applet](../cosmic/README.md#how-it-works): focus as long as
you like, earn a break of one fifth, edit the clock if you started late, get notified when the
break starts, ends, and 5 minutes after it ended.

- **One timer per shell:** a daemon owns the timer; every monitor's pill shows it.
- **Survives `dms restart`:** the phase is kept in `$XDG_RUNTIME_DIR/flowmodoro/state`.
- **Stats:** every finished focus and break goes to `$XDG_DATA_HOME/flowmodoro/history`, the same
  file as the COSMIC applet ([format](../docs/file-format.md)).
- **Language:** follows the DMS locale (Settings → Locale). English, Brazilian Portuguese and
  Spanish; translations in [`translations/`](translations).
- **Keybinds:** `dms ipc call flowmodoro start|takeBreak|stop|status`.

## Install

Requirements: DMS 1.6.0 or newer and `notify-send` (package `libnotify`).

1. **Clone:** `git clone https://github.com/JHPG/flowmodoro.git`.
2. **Link the plugin:** `ln -sfn "$PWD/flowmodoro/dms" ~/.config/dms/plugins/flowmodoro`.
3. **Enable it:** Settings → Plugins → Flowmodoro.
4. **Add it to a bar:** Settings → DankBar layout → Flowmodoro.

With [`just`](https://github.com/casey/just), `just install` in this folder does steps 2 and 3.

## Development

From `dms/`:

```sh
just test         # the logic's unit tests (bun)
just reload       # reload the plugin after an edit
```

The logic lives in [`Flowmodoro.js`](Flowmodoro.js): pure functions, no QML and no IO, tested in
[`tests/`](tests). [`FlowmodoroDaemon.qml`](FlowmodoroDaemon.qml) owns the timer and the files,
[`FlowmodoroWidget.qml`](FlowmodoroWidget.qml) draws the pill and the popout, and
[`components/`](components) holds the two tabs.

## License

[GPL-3.0-only](../LICENSE)
