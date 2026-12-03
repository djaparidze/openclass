import { describe, it, expect } from "vitest";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readQuiz, validateQuiz } from "../core/quiz.mjs";
import { checkLesson } from "../engine/check.mjs";

const good = () => ({
  questions: [
    { q: "What does the rank of ΔW limit?", choices: ["Its size", "How many directions it can change", "The learning rate"], answer: 1, why: "A rank-r update moves the plane along at most r directions." },
    { q: "B is d×r. Is r small or large?", choices: ["Small", "Large"], answer: 0, why: "LoRA keeps r much smaller than d." },
  ],
});
const fresh = () => {
  const tmp = mkdtempSync(join(tmpdir(), "oc-quiz-"));
  cpSync("examples/lora-math", tmp, { recursive: true });
  return join(tmp, "lessons/01-math-tour");
};

describe("quiz validation", () => {
  it("a well-formed quiz has no problems", () => {
    expect(validateQuiz(good())).toEqual([]);
  });

  it("rejects a quiz that is not { questions: [...] }", () => {
    expect(validateQuiz(null)[0]).toMatch(/object/);
    expect(validateQuiz([])[0]).toMatch(/object/);
    expect(validateQuiz({ questions: "x" })[0]).toMatch(/"questions" must be a list/);
  });

  it("counts questions (1–8) and choices (2–5)", () => {
    expect(validateQuiz({ questions: [] }).join("\n")).toMatch(/0 questions, must have 1–8/);
    const nine = { questions: Array.from({ length: 9 }, () => good().questions[1]) };
    expect(validateQuiz(nine).join("\n")).toMatch(/9 questions/);
    const one = good(); one.questions[1].choices = ["Only"]; one.questions[1].answer = 0;
    expect(validateQuiz(one).join("\n")).toMatch(/question 2: has 1 choices, must have 2–5/);
    const six = good(); six.questions[0].choices = ["a", "b", "c", "d", "e", "f"];
    expect(validateQuiz(six).join("\n")).toMatch(/question 1: has 6 choices/);
  });

  it("checks answer index, text fields and duplicate choices", () => {
    const q = good();
    q.questions[0].answer = 3;
    q.questions[1].answer = "0";
    expect(validateQuiz(q).join("\n")).toMatch(/question 1: "answer" must be the index \(0–2\).*got 3/);
    expect(validateQuiz(q).join("\n")).toMatch(/question 2: "answer" must be the index/);
    const t = good();
    t.questions[0].q = " ";
    t.questions[0].why = undefined;
    t.questions[0].choices[2] = "";
    t.questions[1].choices = ["Small", "Small"];
    const all = validateQuiz(t).join("\n");
    expect(all).toMatch(/question 1: "q" .*missing or empty/);
    expect(all).toMatch(/question 1: "why"/);
    expect(all).toMatch(/question 1: choice 3 is not a non-empty string/);
    expect(all).toMatch(/question 2: duplicate choices: Small/);
  });

  it("readQuiz: no file, broken JSON, valid file", () => {
    const dir = fresh();
    expect(readQuiz(dir)).toEqual({ exists: false, quiz: null, problems: [] });
    writeFileSync(join(dir, "quiz.json"), "{nope");
    const bad = readQuiz(dir);
    expect(bad.exists).toBe(true);
    expect(bad.quiz).toBeNull();
    expect(bad.problems[0]).toMatch(/quiz: quiz.json is not valid JSON/);
    writeFileSync(join(dir, "quiz.json"), JSON.stringify(good()));
    expect(readQuiz(dir).quiz).toEqual(good());
  });
});

describe("openclass check and quiz.json", () => {
  it("a valid quiz passes, an invalid one is a problem; a single-scene check skips it", async () => {
    const dir = fresh();
    writeFileSync(join(dir, "quiz.json"), JSON.stringify(good()));
    expect((await checkLesson(dir)).problems).toEqual([]);
    const q = good(); q.questions[0].answer = 9;
    writeFileSync(join(dir, "quiz.json"), JSON.stringify(q));
    const r = await checkLesson(dir);
    expect(r.ok).toBe(false);
    expect(r.problems).toEqual([expect.stringMatching(/^quiz: question 1: "answer"/)]);
    expect((await checkLesson(dir, "grid")).ok).toBe(true);
  }, 60_000);
});
