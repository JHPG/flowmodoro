# Flowmodoro for Dux Modular Shell

Part of [Flowmodoro](../README.md); the same timer also runs on [COSMIC](../cosmic/README.md),
sharing the stats.

A [Dux Modular Shell](https://github.com/duxlabs-dev/dux-shell) (DMS) plugin: a bar pill
that shows an icon while idle and the clock during a phase, with a popout holding the *Timer* and
*Stats* tabs.

| Bar pill | Popout |
|----------|--------|
| ![Flowmodoro pill in the bar during a focus](screenshots/bar.png) | ![Flowmodoro popout on the Timer tab](screenshots/popout.png) |

## Features

- **Focus without a fixed block:** start a focus and stop when you're done; the break you earn is
  one fifth of the focus.
- **Live clock in the bar:** an icon while idle, the elapsed time during a focus, the remaining
  time during a break. Works on horizontal and vertical bars.
- **Breaks that wait for you:** a break never ends by itself. Once it runs out the pill counts up
  (`+mm:ss`) and the popout shows how late you are, until you press *End break*.
- **Fix a timer you forgot to start:** click the hours, minutes or seconds in the popout clock,
  type the right value and press <kbd>Enter</kbd>; <kbd>Esc</kbd> cancels. Under an hour, `120`
  in the minutes makes two hours. Editing while idle starts a focus with that time already
  counted.
- **Notifications** (in the DMS notification center): when a break starts, when it ends, and once more if
  you're still on it 5 minutes later.
- **Sleep counts as rest:** if the computer sleeps during a focus, the focus ends when it went to
  sleep and the break starts there.
- **One timer for every monitor:** a daemon owns the timer and every bar's pill shows it. The
  phase is kept in `$XDG_RUNTIME_DIR/flowmodoro/state`, so it survives `dms restart`.
- **Stats tab:** today's focus, number of sessions, average and longest focus, breaks taken (with
  the break earned and how many ran late), and bars for the last seven days.
- **Stats shared with COSMIC:** every finished focus and break goes to
  `$XDG_DATA_HOME/flowmodoro/history`, the same file as the COSMIC applet
  ([format](../docs/file-format.md)).
- **Keybinds:** `dms ipc call flowmodoro start|takeBreak|stop|status`, for example in Hyprland:
  `bind = SUPER, F, exec, dms ipc call flowmodoro start`.
- **Language:** follows the DMS locale (Settings → Locale). English, Brazilian Portuguese and
  Spanish; translations in [`translations/`](translations).

## Install

Requirements: DMS 1.6.0 or newer.

1. **Clone:** `git clone https://github.com/JHPG/flowmodoro.git`.
2. **Link the plugin:** `ln -sfn "$PWD/flowmodoro/dms" ~/.config/dms/plugins/flowmodoro`.
3. **Enable it:** Settings → Plugins → Flowmodoro.
4. **Add it to a bar:** Settings → Bars, then add Flowmodoro to the bar widgets.

With [`just`](https://github.com/casey/just), `just install` in this folder does steps 2 and 3.

## Development

From `dms/`:

```sh
just test         # the logic's unit tests (bun)
just reload       # restart DMS after an edit (a plugin reload keeps the old daemon code)
```

The logic lives in [`Flowmodoro.js`](Flowmodoro.js): pure functions, no QML and no IO, tested in
[`tests/`](tests). [`FlowmodoroDaemon.qml`](FlowmodoroDaemon.qml) owns the timer and the files,
[`FlowmodoroWidget.qml`](FlowmodoroWidget.qml) draws the pill and the popout, and
[`components/`](components) holds the two tabs.

## License

[GPL-3.0-only](../LICENSE)
