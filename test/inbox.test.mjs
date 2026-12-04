import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { homeDir } from "../core/home.mjs";
import { addQuestion, listQuestions, next, answer, requestVideo, videoLater, acquireListener, listenerAlive, ListenerBusy } from "../core/inbox.mjs";
import { questionContext } from "../core/context.mjs";

let home;
beforeEach(() => {
  process.env.OPENCLASS_HOME = mkdtempSync(join(tmpdir(), "oc-inbox-"));
  home = homeDir();
});
const ask = (text, at = 31.4) => addQuestion(home, "lora-math", { lesson: "01-math-tour", at, text });

describe("inbox", () => {
  it("queue order", async () => {
    const q1 = ask("first?");
    const q2 = ask("second?");
    expect(q1.id).toMatch(/^q001-/);
    expect(q2.id).toMatch(/^q002-/);
    const a = await next(home, { timeoutMs: 2000 });
    const b = await next(home, { timeoutMs: 2000 });
    expect([a.id, b.id]).toEqual([q1.id, q2.id]);
    expect(a.course).toBe("lora-math");
    expect(listQuestions(home, "lora-math").map((q) => q.status)).toEqual(["working", "working"]);
  });

  it("next times out", async () => {
    const t = Date.now();
    expect(await next(home, { timeoutMs: 300, pollMs: 50 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(1000);
  });

  it("answer round trip", async () => {
    const q = ask("why is B tall and thin?");
    await next(home, { timeoutMs: 1000 });
    answer(home, "lora-math", q.id, "Because r is small.");
    const got = listQuestions(home, "lora-math")[0];
    expect(got).toMatchObject({ status: "answered", answer: "Because r is small.", text: "why is B tall and thin?" });
    expect(() => answer(home, "lora-math", "q999-x", "x")).toThrow(/not found/i);
  });

  it("context", () => {
    expect(questionContext(home, "lora-math", "01-math-tour", 31.4)).toMatchObject({ scene: "grid", sceneAt: 4.4 });
    expect(questionContext(home, "lora-math", "01-math-tour", 31.4).script).toContain("rank-one update");
    expect(ask("q").context.scene).toBe("grid");
    expect(questionContext(home, "lora-math", "01-math-tour", 999).scene).toBe("outer");
  });

  it("stale lock is taken over", () => {
    writeFileSync(join(home, ".listener.json"), JSON.stringify({ pid: 999999, beat: Date.now(), waiting: true }));
    const release = acquireListener(home);
    expect(listenerAlive(home)).toBe(true);
    release();
    expect(existsSync(join(home, ".listener.json"))).toBe(false);
    expect(listenerAlive(home)).toBe(false);
  });

  it("live lock refuses", async () => {
    const child = spawn("sleep", ["5"]);
    try {
      writeFileSync(join(home, ".listener.json"), JSON.stringify({ pid: child.pid, beat: Date.now(), waiting: true }));
      expect(() => acquireListener(home)).toThrow(ListenerBusy);
      await expect(next(home, { timeoutMs: 100 })).rejects.toThrow(ListenerBusy);
    } finally {
      child.kill();
    }
  });

  it("idle between calls still counts as listening", async () => {
    await next(home, { timeoutMs: 50, pollMs: 10 });
    expect(listenerAlive(home)).toBe(true);
  });

  it("a claimed question comes back when its listener is gone", async () => {
    const q = ask("lost?");
    expect((await next(home, { timeoutMs: 500 })).id).toBe(q.id);
    // the session dies: its lock goes stale
    writeFileSync(join(home, ".listener.json"), JSON.stringify({ pid: 999999, beat: Date.now() - 3600_000, waiting: false }));
    expect((await next(home, { timeoutMs: 500 }))?.id).toBe(q.id);
  });

  it("a claimed question comes back after 10 minutes", async () => {
    const q = ask("slow?");
    await next(home, { timeoutMs: 500 });
    const f = join(home, "lora-math/questions", q.id, "question.json");
    const j = JSON.parse(readFileSync(f, "utf8"));
    writeFileSync(f, JSON.stringify({ ...j, claimed: Date.now() - 11 * 60_000 }));
    expect((await next(home, { timeoutMs: 500 }))?.id).toBe(q.id);
  });

  it("an idle listener goes quiet after 3 minutes; answering keeps it alive", async () => {
    const q = ask("x?");
    await next(home, { timeoutMs: 200 });
    writeFileSync(join(home, ".listener.json"), JSON.stringify({ pid: process.pid, beat: Date.now() - 4 * 60_000, waiting: false }));
    expect(listenerAlive(home)).toBe(false);
    writeFileSync(join(home, ".listener.json"), JSON.stringify({ pid: process.pid, beat: Date.now() - 2.5 * 60_000, waiting: false }));
    answer(home, "lora-math", q.id, "y");
    expect(JSON.parse(readFileSync(join(home, ".listener.json"), "utf8")).beat).toBeGreaterThan(Date.now() - 5000);
  });

  it("bad input", () => {
    expect(() => ask("x", -1)).toThrow();
    expect(() => ask("   ")).toThrow();
    expect(() => addQuestion(home, "lora-math", { lesson: "99-nope", at: 1, text: "x" })).toThrow(/lesson/);
    expect(() => addQuestion(home, "nope", { lesson: "01-math-tour", at: 1, text: "x" })).toThrow(/not found/i);
  });

  it("a question can carry marks on the frame (clamped, at most 12)", () => {
    const q = addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 31.4, text: "why these?", marks: [{ x: 100, y: 200, w: 0, h: 0 }, { x: 1900, y: 1000, w: 300, h: 300 }] });
    expect(q.marks).toEqual([{ x: 100, y: 200, w: 0, h: 0 }, { x: 1900, y: 1000, w: 20, h: 80 }]);
    expect(() => addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 1, text: "x", marks: [{ x: "a", y: 1 }] })).toThrow(/marks/);
    expect(() => addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 1, text: "x", marks: Array(13).fill({ x: 1, y: 1, w: 0, h: 0 }) })).toThrow(/marks/);
    expect(ask("no marks").marks).toEqual([]);
  });

  it("the marked still shows the frame the learner asked about, with the marks drawn", async () => {
    const q = addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 31.4, text: "this?", marks: [{ x: 960, y: 540, w: 200, h: 120 }] });
    const { markedStill } = await import("../engine/still.mjs");
    const file = await markedStill(home, "lora-math", q);
    expect(file).toBe(join(home, "lora-math/questions", q.id, "marked.png"));
    const png = readFileSync(file);
    expect(png.readUInt32BE(16)).toBe(960);
  }, 60_000);

  it("video requests: only for answered questions, stored in question.json, handed out with next", async () => {
    const q = ask("why?");
    expect(() => requestVideo(home, "lora-math", q.id)).toThrow(/no answer/);
    await next(home, { timeoutMs: 1000 });
    answer(home, "lora-math", q.id, "Because.", { suggestVideo: true });
    expect(listQuestions(home, "lora-math")[0]).toMatchObject({ suggestVideo: true });
    expect(listQuestions(home, "lora-math")[0].video).toBeUndefined();
    expect(requestVideo(home, "lora-math", q.id).video).toBe("requested");
    expect(requestVideo(home, "lora-math", q.id).video).toBe("requested"); // asking twice changes nothing
    const later = ask("second?");
    const v = await next(home, { timeoutMs: 1000 });
    expect(v).toMatchObject({ id: q.id, kind: "video", answer: "Because.", video: "making" });
    expect(listQuestions(home, "lora-math")[0].video).toBe("making");
    const n = await next(home, { timeoutMs: 1000 });
    expect(n).toMatchObject({ id: later.id, kind: "question" }); // the video is claimed: not handed out again
    expect(await next(home, { timeoutMs: 200, pollMs: 50 })).toBeNull();
    expect(videoLater(home, "lora-math", q.id).video).toBe("later");
    expect(await next(home, { timeoutMs: 200, pollMs: 50 })).toBeNull();
  });

  it("video requests and questions come oldest first", async () => {
    const a = ask("a?");
    await next(home, { timeoutMs: 1000 });
    answer(home, "lora-math", a.id, "A.");
    requestVideo(home, "lora-math", a.id);
    await new Promise((r) => setTimeout(r, 5));
    const b = ask("b?");
    expect(await next(home, { timeoutMs: 1000 })).toMatchObject({ id: a.id, kind: "video" }); // requested before b was asked
    expect(await next(home, { timeoutMs: 1000 })).toMatchObject({ id: b.id, kind: "question" });
  });
});
