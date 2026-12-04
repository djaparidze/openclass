import { describe, it, expect, beforeEach } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addQuestion, listQuestions, requestVideo } from "../core/inbox.mjs";

let home;
const oc = (args, input) => spawnSync(process.execPath, ["bin/openclass.mjs", ...args, "--home", home], { encoding: "utf8", input, timeout: 60_000 });
beforeEach(() => { home = mkdtempSync(join(tmpdir(), "oc-cli-")); });

describe("cli", () => {
  it("--help lists the commands", () => {
    const r = oc(["--help"]);
    expect(r.status).toBe(0);
    for (const c of ["serve", "next", "answer", "new", "build", "check", "still", "thumb", "list", "video"]) expect(r.stdout).toContain(`openclass ${c}`);
  });

  it("new then list", () => {
    const r = oc(["new", "--title", "Fourier, slowly", "--description", "waves"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("fourier-slowly");
    expect(oc(["list"]).stdout).toContain("Fourier, slowly");
    expect(oc(["new", "--title", ""]).status).toBe(1);
  });

  it("next times out with exit 2", () => {
    oc(["list"]); // seeds the example
    const r = oc(["next", "--timeout", "1"]);
    expect(r.status).toBe(2);
    expect(r.stdout).toContain("no question yet");
  });

  it("next then answer", () => {
    oc(["list"]);
    const q = addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 31.4, text: "why is B tall and thin?" });
    const r = oc(["next", "--timeout", "5"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("why is B tall and thin?");
    expect(r.stdout).toContain("scene: grid");
    expect(r.stdout).toContain("at: 0:31");
    expect(r.stdout).toContain(q.id);
    const a = oc(["answer", "lora-math", q.id], "Because r is small.");
    expect(a.status).toBe(0);
    expect(listQuestions(home, "lora-math")[0]).toMatchObject({ status: "answered", answer: "Because r is small." });
  });

  it("check passes on the example", () => {
    oc(["list"]);
    const r = oc(["check", "lora-math", "01-math-tour"]);
    expect(r.stdout + r.stderr).toContain("✓");
    expect(r.status).toBe(0);
  });

  it("unknown command exits 1", () => {
    expect(oc(["fly"]).status).toBe(1);
  });

  it("thumb writes the lesson thumbnail", () => {
    oc(["list"]); // seeds the example
    const r = oc(["thumb", "lora-math", "01-math-tour", "grid", "200"]);
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe(join(home, "lora-math/lessons/01-math-tour/thumbnail.png"));
    expect(oc(["thumb", "lora-math", "01-math-tour", "grid"]).status).toBe(1);
  });

  it("next prints the marks and the marked still", () => {
    oc(["list"]);
    addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 31.4, text: "what is this?", marks: [{ x: 960, y: 540, w: 0, h: 0 }] });
    const r = oc(["next", "--timeout", "5"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("the learner marked 1 spot");
    expect(r.stdout).toMatch(/marked still: .*marked\.png/);
  });

  it("answer --suggest-video, then next returns the video request, then video --later", () => {
    oc(["list"]);
    const q = addQuestion(home, "lora-math", { lesson: "01-math-tour", at: 31.4, text: "why is B tall and thin?" });
    oc(["next", "--timeout", "5"]);
    expect(oc(["answer", "lora-math", q.id, "--suggest-video"], "Because r is small.").status).toBe(0);
    expect(listQuestions(home, "lora-math")[0].suggestVideo).toBe(true);
    requestVideo(home, "lora-math", q.id);
    const r = oc(["next", "--timeout", "5"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`video for question: ${q.id}`);
    expect(r.stdout).toContain("course: lora-math");
    expect(r.stdout).toContain("scene: grid");
    expect(r.stdout).toContain("why is B tall and thin?");
    expect(r.stdout).toContain("Because r is small.");
    expect(r.stdout).toContain("references/answer-video.md");
    expect(oc(["video", "lora-math", q.id]).status).toBe(1); // needs --later
    expect(oc(["video", "lora-math", q.id, "--later"]).status).toBe(0);
    expect(listQuestions(home, "lora-math")[0].video).toBe("later");
    expect(oc(["video", "lora-math", "q999-x", "--later"]).status).toBe(1);
  });
});
