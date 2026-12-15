// The Flowmodoro logic, ported from the COSMIC applet's `src/` (clock.rs,
// phase.rs, reading.rs, state.rs, history.rs, stats.rs). Pure: no QML, no IO,
// no strings, so `bun test` drives it directly. All instants and durations are
// milliseconds; anything shown is floored to whole seconds, as in Rust.
//
// A phase is { kind: "idle" } | { kind: "focus", start } |
// { kind: "break", start, end }.

// ponytail: fixed Flowmodoro ratio, make configurable if 1/5 doesn't fit
var BREAK_RATIO = 5;
// ponytail: fixed 5-minute lateness nudge, make configurable if it gets annoying
var LATE_NUDGE = 5 * 60 * 1000;
// a tick gap this long means the machine slept or stalled; focus ticks are 1 s.
// Shorter sleeps still count as focus.
var AWAY_GAP = 60 * 1000;

var IDLE = { kind: "idle" };

function focus(start) {
    return { kind: "focus", start: start };
}

function brk(start, end) {
    return { kind: "break", start: start, end: end };
}

// ---------------------------------------------------------------- clock

/// How long has passed since `t`; zero if `t` lies in the future.
function since(t, now) {
    return Math.max(0, now - t);
}

function pad2(n) {
    return n < 10 ? "0" + n : String(n);
}

/// Time split as [unit in seconds, text]: [h,] mm, ss
function parts(ms) {
    var s = Math.floor(ms / 1000);
    if (s >= 3600)
        return [[3600, String(Math.floor(s / 3600))], [60, pad2(Math.floor(s / 60) % 60)], [1, pad2(s % 60)]];
    return [[60, pad2(Math.floor(s / 60))], [1, pad2(s % 60)]];
}

function fmt(ms) {
    return parts(ms).map(function (p) { return p[1]; }).join(":");
}

/// Replace one part (h, min or s) of `elapsed` with `v`; other parts unchanged.
function setPart(elapsedMs, unit, v) {
    var e = Math.floor(elapsedMs / 1000);
    var cur = unit === 3600 ? Math.floor(e / 3600) : Math.floor(e / unit) % 60;
    return (e - cur * unit + v * unit) * 1000;
}

/// Typed value for one part of the clock showing `clockMs`. The leftmost part
/// takes anything up to a day (under an hour, 120 minutes makes 2:00:00), since
/// there is no part to its left to carry into; the others hold only 0..59.
/// null for anything else.
function parsePart(clockMs, unit, text) {
    var t = String(text).trim();
    if (!/^\d+$/.test(t))
        return null;
    var v = parseInt(t, 10);
    var leftmost = parts(clockMs)[0][0] === unit;
    return v < (leftmost ? 86400 / unit : 60) ? v : null;
}

// ---------------------------------------------------------------- phase machine

/// The break a focus earns.
function breakFor(focusMs) {
    return Math.floor(focusMs / BREAK_RATIO);
}

/// How long the phase has been running; a break counts down, so zero.
function elapsed(phase, now) {
    return phase.kind === "focus" ? since(phase.start, now) : 0;
}

function startBreak(fx, focusMs, brkMs) {
    fx.push({ kind: "resetBells" });
    fx.push({ kind: "breakStarted", focus: focusMs, brk: brkMs });
}

/// What a message does to a phase. Returns { next, effects }; `next` null means
/// the phase doesn't move, so nothing is written.
///
/// msg: { kind: "start" | "takeBreak" | "stop" | "tick" }
///    | { kind: "away", lastSeen }   the machine slept after `lastSeen`
///    | { kind: "setPart", unit, value }
///
/// effects: { kind: "bell", bell: "over" | "late" } | { kind: "resetBells" }
///    | { kind: "breakStarted", focus, brk } | { kind: "record", entry }
function step(msg, phase, now) {
    var fx = [];
    var next = null;
    switch (msg.kind) {
    case "tick":
        if (phase.kind === "break" && now >= phase.end) {
            fx.push({ kind: "bell", bell: "over" });
            if (since(phase.end, now) >= LATE_NUDGE)
                fx.push({ kind: "bell", bell: "late" });
        }
        break;
    // the machine slept: the focus ends at the last tick it saw and the break
    // starts there, so the sleep is rest, never focus
    case "away":
        if (phase.kind !== "focus")
            break;
        var slept = since(phase.start, msg.lastSeen);
        if (slept === 0)
            break;
        fx.push({ kind: "record", entry: { kind: "focus", start: phase.start, focus: slept } });
        var earned = breakFor(slept);
        // the whole break passed while asleep: record it taken in full
        if (now >= msg.lastSeen + earned) {
            fx.push({ kind: "record", entry: { kind: "break", start: msg.lastSeen, earned: earned, taken: earned } });
            next = IDLE;
            break;
        }
        startBreak(fx, slept, earned);
        next = brk(msg.lastSeen, msg.lastSeen + earned);
        break;
    case "setPart":
        // a break clock is not editable
        if (phase.kind !== "break")
            next = focus(now - setPart(elapsed(phase, now), msg.unit, msg.value));
        break;
    case "start":
        next = focus(now);
        break;
    case "stop":
        // a break that ends is recorded; a focus stopped with Reset is discarded
        if (phase.kind === "break")
            fx.push({ kind: "record", entry: { kind: "break", start: phase.start, earned: since(phase.start, phase.end), taken: since(phase.start, now) } });
        next = IDLE;
        break;
    case "takeBreak":
        // nothing to earn a break from outside a focus session
        if (phase.kind !== "focus")
            break;
        var length = since(phase.start, now);
        // a zero-length focus would drag the averages down, so it isn't kept
        if (length > 0)
            fx.push({ kind: "record", entry: { kind: "focus", start: phase.start, focus: length } });
        var b = breakFor(length);
        startBreak(fx, length, b);
        next = brk(now, now + b);
        break;
    }
    return { next: next, effects: fx };
}

// ---------------------------------------------------------------- reading

/// What a phase looks like at one instant, so the pill and the popout can't each
/// decide. `title`/`detail` are keys the widget turns into words.
function read(phase, now) {
    if (phase.kind === "focus") {
        var e = since(phase.start, now);
        return { title: "focus", clock: e, over: 0, detail: "earned", detailTime: breakFor(e), editable: true, buttons: ["stop", "takeBreak"], primary: "takeBreak" };
    }
    if (phase.kind === "break") {
        var rest = Math.max(0, phase.end - now);
        var over = since(phase.end, now);
        return { title: "break", clock: rest, over: over, detail: over === 0 ? "rest" : "late", detailTime: over === 0 ? rest : over, editable: false, buttons: ["stop"], primary: "stop" };
    }
    return { title: "ready", clock: 0, over: 0, detail: "idleHint", detailTime: 0, editable: true, buttons: ["start"], primary: "start" };
}

/// What the bar shows: the clock, counting up as "+mm:ss" once a break is over.
function panelText(reading) {
    return reading.over === 0 ? fmt(reading.clock) : "+" + fmt(reading.over);
}

// ---------------------------------------------------------------- state file

/// The shared state file's line, same format as the COSMIC applet; "" for idle.
// First lines of the state and history files; format in docs/file-format.md.
var STATE_HEADER = "flowmodoro-state 1";
var HISTORY_HEADER = "flowmodoro-history 1";

function encodeState(p) {
    if (p.kind === "focus")
        return STATE_HEADER + "\nfocus " + p.start;
    if (p.kind === "break")
        return STATE_HEADER + "\nbreak " + p.start + " " + p.end;
    return "";
}

function num(s) {
    return /^\d+$/.test(s) ? parseInt(s, 10) : null;
}

/// Any other version reads as idle: the state only lives until logout.
function decodeState(text) {
    var lines = String(text).split("\n");
    if (lines[0].trim() !== STATE_HEADER)
        return IDLE;
    var w = (lines[1] || "").trim().split(" ");
    if (w[0] === "focus" && w.length === 2 && num(w[1]) !== null)
        return focus(num(w[1]));
    if (w[0] === "break" && w.length === 3 && num(w[1]) !== null && num(w[2]) !== null)
        return brk(num(w[1]), num(w[2]));
    return IDLE;
}

// ---------------------------------------------------------------- history file

function encodeEntry(e) {
    if (e.kind === "focus")
        return "focus " + e.start + " " + e.focus;
    return "break " + e.start + " " + e.earned + " " + e.taken;
}

/// null for anything that isn't a whole, well-formed line.
function decodeEntry(line) {
    var f = line.trim().split(/\s+/);
    var n = f.slice(1).map(num);
    if (n.some(function (v) { return v === null; }))
        return null;
    if (f[0] === "focus" && n.length === 2)
        return { kind: "focus", start: n[0], focus: n[1] };
    if (f[0] === "break" && n.length === 3)
        return { kind: "break", start: n[0], earned: n[1], taken: n[2] };
    return null;
}

/// true for an empty file or one of this version: anything else may be newer
/// than this build, and writing to it would corrupt it.
function historyWritable(text) {
    return text === "" || String(text).split("\n")[0].trim() === HISTORY_HEADER;
}

/// The whole file after appending `lines` (entries joined by "\n"): a new file
/// starts with the header, and a last line missing its newline gets one.
function appendHistory(text, lines) {
    if (text === "")
        return HISTORY_HEADER + "\n" + lines + "\n";
    return text + (text.endsWith("\n") ? "" : "\n") + lines + "\n";
}

/// Nothing for a file of another version: it may be newer than this build.
function parseHistory(text) {
    var lines = String(text).split("\n");
    if (lines[0].trim() !== HISTORY_HEADER)
        return [];
    return lines.slice(1).map(decodeEntry).filter(function (e) { return e !== null; });
}

// ---------------------------------------------------------------- stats

/// Local civil day of an instant, as a comparable "YYYY-M-D" key.
function dayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
}

/// The numbers behind the Stats tab. `live` is the start of a focus still
/// running; it counts as a session of its start day, with its length so far.
/// week: oldest first, [{ weekday: Monday = 0 … Sunday = 6, focus }], today last.
function summarize(entries, live, now) {
    var s = { todayFocus: 0, sessions: 0, avg: 0, longest: 0, earned: 0, taken: 0, late: 0, lateOver: 0, week: [] };
    var today = new Date(now);
    var days = [];
    for (var i = 6; i >= 0; i--) {
        // noon steps clear of DST jumps
        var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i, 12);
        days.push(dayKey(d.getTime()));
        s.week.push({ weekday: (d.getDay() + 6) % 7, focus: 0 });
    }
    var todayKey = days[6];

    var focuses = entries.filter(function (e) { return e.kind === "focus"; }).map(function (e) { return [e.start, e.focus]; });
    if (live !== null && live !== undefined)
        focuses.push([live, since(live, now)]);
    focuses.forEach(function (f) {
        var key = dayKey(f[0]);
        var k = days.indexOf(key);
        if (k < 0)
            return;
        s.week[k].focus += f[1];
        if (key === todayKey) {
            s.todayFocus += f[1];
            s.sessions += 1;
            s.longest = Math.max(s.longest, f[1]);
        }
    });
    if (s.sessions > 0)
        s.avg = Math.floor(s.todayFocus / s.sessions);

    entries.forEach(function (e) {
        if (e.kind !== "break" || dayKey(e.start) !== todayKey)
            return;
        s.earned += e.earned;
        s.taken += e.taken;
        if (e.taken > e.earned) {
            s.late += 1;
            s.lateOver += e.taken - e.earned;
        }
    });
    return s;
}
