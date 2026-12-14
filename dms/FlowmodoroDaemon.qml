import QtQuick
import Quickshell
import Quickshell.Io
import qs.Common
import "Flowmodoro.js" as F

// The timer, instantiated once per shell. Every bar pill reaches it through
// PluginService.pluginDaemonInstances["flowmodoro"], so all monitors show the
// same phase (the COSMIC applet needed a shared file for that; here the file
// only makes the phase survive `dms restart`). Same state and history formats
// as the COSMIC applet, so switching desktops keeps the stats.
Item {
    id: root

    property string pluginId: "flowmodoro"
    property var pluginService: null

    readonly property string statePath: (Quickshell.env("XDG_RUNTIME_DIR") || "/tmp") + "/flowmodoro/state"
    readonly property string historyPath: (Quickshell.env("XDG_DATA_HOME") || Quickshell.env("HOME") + "/.local/share") + "/flowmodoro/history"
    readonly property string notifyIcon: Qt.resolvedUrl("assets/flowmodoro.png").toString().replace("file://", "")

    property var phase: F.IDLE
    property var history: []
    // the history file as last read or written; "" when there is none yet, null
    // when it couldn't be read (FileView's `loaded` stays false for a file it created)
    property var historyText: null
    // refreshed every tick, so everything bound to `reading` moves with the clock
    property real now: Date.now()
    readonly property var reading: F.read(phase, now)
    readonly property string panelText: F.panelText(reading)
    readonly property var summary: F.summarize(history, phase.kind === "focus" ? phase.start : null, now)

    // one-shot bells of the current break; plain object, nothing binds to it
    property var bells: ({ over: false, late: false })
    property real lastTick: Date.now()

    function act(action) {
        dispatch({ kind: action });
    }

    function setPart(unit, value) {
        dispatch({ kind: "setPart", unit: unit, value: value });
    }

    /// the popout calls this on open: an idle clock doesn't tick, but the stats
    /// still need today's date
    function touch() {
        now = Date.now();
    }

    function dispatch(msg) {
        const t = Date.now();
        now = t;
        const r = F.step(msg, phase, t);
        const lines = [];
        r.effects.forEach(e => {
            switch (e.kind) {
            case "bell":
                if (!bells[e.bell]) {
                    bells[e.bell] = true;
                    if (e.bell === "over")
                        notify(I18n.trFor("flowmodoro", "Break over"), I18n.trFor("flowmodoro", "Time to get back to focus"));
                    else
                        notify(I18n.trFor("flowmodoro", "Still on break"), I18n.trFor("flowmodoro", "The break ended %1 minutes ago").arg(F.LATE_NUDGE / 60000));
                }
                break;
            case "resetBells":
                bells = { over: false, late: false };
                break;
            case "breakStarted":
                notify(I18n.trFor("flowmodoro", "Break"), I18n.trFor("flowmodoro", "Focused %1 → %2 break").arg(F.fmt(e.focus)).arg(F.fmt(e.brk)));
                break;
            case "record":
                lines.push(F.encodeEntry(e.entry));
                break;
            }
        });
        if (lines.length > 0)
            append(lines.join("\n"));
        if (r.next) {
            phase = r.next;
            stateFile.setText(F.encodeState(r.next));
        }
    }

    function tick() {
        const t = Date.now();
        const last = lastTick;
        lastTick = t;
        // a long gap between ticks means the machine slept; the machine ends the focus there
        dispatch(t - last > F.AWAY_GAP ? { kind: "away", lastSeen: last } : { kind: "tick" });
    }

    function notify(summary, body) {
        Quickshell.execDetached(["dms", "notify", "-a", "Flowmodoro", "-i", notifyIcon, summary, body]);
    }

    // The file is rewritten whole, so only from the content this daemon last read
    // or wrote: after a failed read the line is dropped, never the file. A file of
    // another version is left alone. A lost line must not break the timer.
    function append(lines) {
        if (historyText === null || !F.historyWritable(historyText))
            return;
        historyText = F.appendHistory(historyText, lines);
        history = F.parseHistory(historyText);
        historyFile.setText(historyText);
    }

    // `dms ipc call flowmodoro start|takeBreak|stop|status`, for keybinds
    IpcHandler {
        target: "flowmodoro"

        function start(): string {
            root.act("start");
            return root.panelText;
        }
        function takeBreak(): string {
            root.act("takeBreak");
            return root.panelText;
        }
        function stop(): string {
            root.act("stop");
            return root.panelText;
        }
        function status(): string {
            return root.phase.kind + " " + root.panelText;
        }
    }

    FileView {
        id: stateFile
        path: root.statePath
        blockLoading: true
        printErrors: false
    }

    FileView {
        id: historyFile
        path: root.historyPath
        watchChanges: true
        printErrors: false
        onFileChanged: reload()
        onLoaded: {
            root.historyText = text();
            root.history = F.parseHistory(root.historyText);
        }
        onLoadFailed: error => {
            root.historyText = error === FileViewError.FileNotFound ? "" : null;
            root.history = [];
        }
    }

    // idle has nothing to tick for; a focus ticks to spot sleeps, a break for its bells
    Timer {
        interval: 1000
        repeat: true
        running: root.phase.kind !== "idle"
        onRunningChanged: if (running)
            root.lastTick = Date.now()
        onTriggered: root.tick()
    }

    Component.onCompleted: {
        phase = F.decodeState(stateFile.text());
        now = Date.now();
        // bells already due rang before the restart: don't ring them again
        const fx = F.step({ kind: "tick" }, phase, now).effects;
        fx.forEach(e => bells[e.bell] = true);
    }
}
