// Ports of the Rust unit tests. Run with `just test` in dms/ (TZ=UTC, so the day
// boundaries in the stats tests are fixed).
import { test, expect, describe } from "bun:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const F = vm.createContext({});
vm.runInContext(readFileSync(new URL("../Flowmodoro.js", import.meta.url), "utf8"), F);

const s = (n) => n * 1000;
const at = s;
const min = (m) => m * 60000;
const run = (msg, phase, now) => {
    const r = F.step(msg, phase, now);
    return [r.next, r.effects];
};
const json = (v) => JSON.parse(JSON.stringify(v));

describe("clock", () => {
    test("formats hours, minutes, seconds", () => {
        expect(F.fmt(s(65))).toBe("01:05");
        expect(F.fmt(s(3725))).toBe("1:02:05");
        expect(F.fmt(s(65) + 999)).toBe("01:05");
    });

    test("a part holds only what its unit can hold", () => {
        // 1:02:05: hours lead, minutes and seconds hold 0..59
        const long = s(3725);
        expect(F.parsePart(long, 60, " 25 ")).toBe(25);
        expect(F.parsePart(long, 60, "59")).toBe(59);
        expect(F.parsePart(long, 60, "60")).toBeNull();
        expect(F.parsePart(long, 1, "60")).toBeNull();
        expect(F.parsePart(long, 3600, "23")).toBe(23);
        expect(F.parsePart(long, 3600, "24")).toBeNull();
        expect(F.parsePart(long, 60, "-5")).toBeNull();
        expect(F.parsePart(long, 60, "")).toBeNull();
        expect(F.parsePart(long, 60, "99999999999999999")).toBeNull();

        expect(F.fmt(F.setPart(s(330), 60, 25))).toBe("25:30");
        expect(F.fmt(F.setPart(s(20000), 60, 59))).toBe("5:59:20");
        expect(F.fmt(F.setPart(s(3725), 1, 0))).toBe("1:02:00");
        expect(F.fmt(F.setPart(s(3725), 3600, 2))).toBe("2:02:05");
    });

    test("under an hour the minutes reach past sixty", () => {
        // 05:12, focus started two hours ago: type 120 in the minutes
        const short = s(312);
        expect(F.parsePart(short, 60, "120")).toBe(120);
        expect(F.fmt(F.setPart(short, 60, 120))).toBe("2:00:12");
        expect(F.parsePart(short, 60, "1439")).toBe(1439);
        expect(F.parsePart(short, 60, "1440")).toBeNull();
        expect(F.parsePart(short, 1, "60")).toBeNull();
        // idle: 00:00
        expect(F.parsePart(0, 60, "90")).toBe(90);
        expect(F.fmt(F.setPart(0, 60, 90))).toBe("1:30:00");
    });
});

describe("phase machine", () => {
    const idle = { kind: "idle" };
    const focus = (t) => ({ kind: "focus", start: t });
    const brk = (a, b) => ({ kind: "break", start: a, end: b });

    test("a focus earns a fifth of its length as a break", () => {
        expect(F.breakFor(min(25))).toBe(min(5));
    });

    test("starting and stopping move the phase", () => {
        expect(json(run({ kind: "start" }, idle, at(1000)))).toEqual([focus(at(1000)), []]);
        expect(json(run({ kind: "start" }, focus(0), at(1000)))).toEqual([focus(at(1000)), []]);
        expect(json(run({ kind: "stop" }, focus(0), at(1000)))).toEqual([idle, []]);
        for (const p of [idle, focus(0)])
            expect(json(run({ kind: "tick" }, p, at(1000)))).toEqual([null, []]);
    });

    test("a sleep ends the focus at the last tick and starts the break there", () => {
        expect(json(run({ kind: "away", lastSeen: at(100) }, focus(0), at(5000)))).toEqual([
            idle,
            [
                { kind: "record", entry: { kind: "focus", start: 0, focus: s(100) } },
                { kind: "record", entry: { kind: "break", start: at(100), earned: s(20), taken: s(20) } },
            ],
        ]);
        const [next] = run({ kind: "away", lastSeen: at(100) }, focus(0), at(110));
        expect(json(next)).toEqual(brk(at(100), at(120)));
    });

    test("a sleep outside a focus or with no focus changes nothing", () => {
        for (const p of [idle, brk(0, at(60))])
            expect(json(run({ kind: "away", lastSeen: at(100) }, p, at(5000)))).toEqual([null, []]);
        expect(json(run({ kind: "away", lastSeen: 0 }, focus(at(100)), at(5000)))).toEqual([null, []]);
    });

    test("a break earns its share and rearms the bells", () => {
        const [next, fx] = run({ kind: "takeBreak" }, focus(0), at(1000));
        expect(json(next)).toEqual(brk(at(1000), at(1200)));
        expect(json(fx)).toEqual([
            { kind: "record", entry: { kind: "focus", start: 0, focus: s(1000) } },
            { kind: "resetBells" },
            { kind: "breakStarted", focus: s(1000), brk: s(200) },
        ]);
        expect(json(run({ kind: "takeBreak" }, brk(0, at(9)), at(1000)))).toEqual([null, []]);
    });

    test("the bells fire once, then again when late", () => {
        const started = brk(at(500), at(1000));
        const over = { kind: "bell", bell: "over" };
        const late = { kind: "bell", bell: "late" };
        expect(json(run({ kind: "tick" }, started, at(1001)))).toEqual([null, [over]]);
        expect(json(run({ kind: "tick" }, started, at(1299)))).toEqual([null, [over]]);
        expect(json(run({ kind: "tick" }, started, at(1000) + F.LATE_NUDGE))).toEqual([null, [over, late]]);
    });

    test("editing starts or corrects a focus session", () => {
        expect(json(run({ kind: "setPart", unit: 60, value: 25 }, idle, at(10000)))).toEqual([focus(at(10000 - 1500)), []]);
        expect(json(run({ kind: "setPart", unit: 60, value: 5 }, focus(0), at(20000)))).toEqual([focus(at(1680)), []]);
        expect(json(run({ kind: "setPart", unit: 60, value: 5 }, brk(0, at(9)), at(20000)))).toEqual([null, []]);
    });

    test("a finished focus and break are recorded but a reset is not", () => {
        expect(run({ kind: "takeBreak" }, focus(at(1000)), at(1000))[1].some((e) => e.kind === "record")).toBe(false);
        expect(json(run({ kind: "stop" }, brk(at(500), at(1000)), at(1300)))).toEqual([
            idle,
            [{ kind: "record", entry: { kind: "break", start: at(500), earned: s(500), taken: s(800) } }],
        ]);
    });
});

describe("reading", () => {
    test("one reading drives both surfaces", () => {
        const r = F.read({ kind: "focus", start: 0 }, at(65));
        expect(r.title).toBe("focus");
        expect(F.panelText(r)).toBe("01:05");
        expect(r.editable).toBe(true);
        expect(json(r.buttons)).toEqual(["stop", "takeBreak"]);
        expect(r.primary).toBe("takeBreak");
        expect(F.fmt(r.detailTime)).toBe("00:13");

        const b = (now) => F.read({ kind: "break", start: 0, end: at(1000) }, now);
        expect(b(at(400)).editable).toBe(false);
        expect(F.panelText(b(at(400)))).toBe("10:00");
        expect(b(at(400)).detail).toBe("rest");
        expect(F.panelText(b(at(1000)))).toBe("00:00");
        expect(F.panelText(b(at(1180)))).toBe("+03:00");
        expect(b(at(1180)).detail).toBe("late");
        expect(F.fmt(b(at(1180)).detailTime)).toBe("03:00");

        const idle = F.read({ kind: "idle" }, 0);
        expect(json(idle.buttons)).toEqual(["start"]);
        expect(idle.editable).toBe(true);
    });
});

describe("files", () => {
    test("the phase survives the round trip, in the applet's format", () => {
        const t = 1_700_000_000_123;
        expect(F.encodeState({ kind: "focus", start: t })).toBe("flowmodoro-state 1\nfocus 1700000000123");
        for (const p of [{ kind: "focus", start: t }, { kind: "break", start: t, end: t + 600000 }])
            expect(json(F.decodeState(F.encodeState(p)))).toEqual(p);
        expect(F.encodeState({ kind: "idle" })).toBe("");
        for (const bad of [
            "flowmodoro-state 1\nbreak 1700000000123",
            "flowmodoro-state 1\nfocus 1 2",
            "flowmodoro-state 1\ngarbage",
            "focus 1700000000123",
            "flowmodoro-state 2\nfocus 1700000000123",
            "",
        ])
            expect(F.decodeState(bad).kind).toBe("idle");
    });

    test("each history entry survives a round trip; garbage is skipped", () => {
        const e = [
            { kind: "focus", start: 1_700_000_000_000, focus: 1500 },
            { kind: "break", start: 1_700_000_100_000, earned: 300000, taken: 420000 },
        ];
        for (const x of e) expect(json(F.decodeEntry(F.encodeEntry(x)))).toEqual(x);
        const text = "flowmodoro-history 1\nfocus 1000 2000\nnonsense\nbreak 1000 300000\n\nbreak 3000 1000 2000 9\n";
        expect(json(F.parseHistory(text))).toEqual([{ kind: "focus", start: 1000, focus: 2000 }]);
    });

    test("appending starts a new file with the header and never joins two lines", () => {
        expect(F.appendHistory("", "focus 1 2")).toBe("flowmodoro-history 1\nfocus 1 2\n");
        expect(F.appendHistory("flowmodoro-history 1\nfocus 1 2\n", "focus 3 4\nbreak 5 6 7"))
            .toBe("flowmodoro-history 1\nfocus 1 2\nfocus 3 4\nbreak 5 6 7\n");
        expect(F.appendHistory("flowmodoro-history 1\nfocus 1 2", "focus 3 4"))
            .toBe("flowmodoro-history 1\nfocus 1 2\nfocus 3 4\n");
    });

    test("only an empty file or one of this version is written to", () => {
        expect(F.historyWritable("")).toBe(true);
        expect(F.historyWritable("flowmodoro-history 1\nfocus 1 2\n")).toBe(true);
        expect(F.historyWritable("flowmodoro-history 2\n")).toBe(false);
        expect(F.historyWritable("focus 1 2\n")).toBe(false);
    });

    test("a history of another version reads as empty", () => {
        expect(F.parseHistory("focus 1000 2000\n")).toEqual([]);
        expect(F.parseHistory("flowmodoro-history 2\nfocus 1000 2000\n")).toEqual([]);
    });
});

describe("stats", () => {
    // 2024-06-15 00:00 UTC, a Saturday
    const TODAY0 = s(1_718_409_600);
    const DAY = s(86_400);
    const now = TODAY0 + s(12 * 3600);
    const focus = (start, length) => ({ kind: "focus", start, focus: length });

    test("today adds up completed focus and the running one", () => {
        const r = F.summarize([focus(TODAY0 + s(3600), min(25)), focus(TODAY0 + s(7200), min(50))], now - min(10), now);
        expect(r.todayFocus).toBe(min(85));
        expect(r.sessions).toBe(3);
        expect(r.avg).toBe(min(28) + s(20));
        expect(r.longest).toBe(min(50));
    });

    test("the week runs from six days ago to today", () => {
        const sum = (r) => r.week.reduce((a, d) => a + d.focus, 0);
        expect(sum(F.summarize([focus(TODAY0 - 7 * DAY + s(3600), min(10))], null, now))).toBe(0);
        const r = F.summarize([focus(TODAY0 - 6 * DAY + s(3600), min(10))], null, now);
        expect(json(r.week[0])).toEqual({ weekday: 6, focus: min(10) });
        expect(r.week[6].weekday).toBe(5);
        expect(sum(r)).toBe(min(10));
    });

    test("a break taken past what it earned is late", () => {
        const b = (taken, earned) => ({ kind: "break", start: TODAY0 + s(3600), earned: min(earned), taken: min(taken) });
        const r = F.summarize([b(12, 10), b(8, 10)], null, now);
        expect(r.late).toBe(1);
        expect(r.lateOver).toBe(min(2));
        expect(r.earned).toBe(min(20));
        expect(r.taken).toBe(min(20));
    });

    test("yesterday's focus is not today", () => {
        const r = F.summarize([focus(TODAY0 - s(3600), min(25))], null, now);
        expect(r.todayFocus).toBe(0);
        expect(r.sessions).toBe(0);
        expect(json(r.week[5])).toEqual({ weekday: 4, focus: min(25) });
    });
});
