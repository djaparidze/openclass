import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { homeDir } from "../core/home.mjs";
import { addQuestion, listQuestions, next, answer, acquireListener, listenerAlive, ListenerBusy } from "../core/inbox.mjs";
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

  it("bad input", () => {
    expect(() => ask("x", -1)).toThrow();
    expect(() => ask("   ")).toThrow();
    expect(() => addQuestion(home, "lora-math", { lesson: "99-nope", at: 1, text: "x" })).toThrow(/lesson/);
    expect(() => addQuestion(home, "nope", { lesson: "01-math-tour", at: 1, text: "x" })).toThrow(/not found/i);
  });
});
