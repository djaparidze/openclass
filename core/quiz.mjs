// A lesson's optional quiz: lessons/<id>/quiz.json, shown after the lesson ends ("Check yourself").
// { "questions": [ { "q": "…", "choices": ["…", "…"], "answer": 1, "why": "…" } ] }
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const QUIZ_LIMITS = { questions: [1, 8], choices: [2, 5] };

const text = (x) => typeof x === "string" && x.trim().length > 0;

/** Problems with a parsed quiz.json (empty = valid). Each is "quiz: <what>". */
export function validateQuiz(quiz) {
  const problems = [];
  const p = (m) => problems.push(`quiz: ${m}`);
  if (!quiz || typeof quiz !== "object" || Array.isArray(quiz)) return ["quiz: must be an object { \"questions\": [...] }"];
  const qs = quiz.questions;
  if (!Array.isArray(qs)) return ["quiz: \"questions\" must be a list"];
  const [qMin, qMax] = QUIZ_LIMITS.questions, [cMin, cMax] = QUIZ_LIMITS.choices;
  if (qs.length < qMin || qs.length > qMax) p(`has ${qs.length} questions, must have ${qMin}–${qMax}`);
  qs.forEach((q, i) => {
    const at = (m) => p(`question ${i + 1}: ${m}`);
    if (!q || typeof q !== "object" || Array.isArray(q)) return at("must be an object { q, choices, answer, why }");
    if (!text(q.q)) at("\"q\" (the question text) is missing or empty");
    if (!Array.isArray(q.choices)) return at("\"choices\" must be a list");
    if (q.choices.length < cMin || q.choices.length > cMax) at(`has ${q.choices.length} choices, must have ${cMin}–${cMax}`);
    q.choices.forEach((c, j) => { if (!text(c)) at(`choice ${j + 1} is not a non-empty string`); });
    const dupes = q.choices.filter((c, j) => text(c) && q.choices.findIndex((d) => text(d) && d.trim() === c.trim()) !== j);
    if (dupes.length) at(`duplicate choices: ${dupes.join(", ")}`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) at(`"answer" must be the index (0–${Math.max(0, q.choices.length - 1)}) of the right choice, got ${JSON.stringify(q.answer)}`);
    if (!text(q.why)) at("\"why\" (one line shown after the right answer) is missing or empty");
  });
  return problems;
}

/**
 * Read lessons/<id>/quiz.json.
 * @returns {{ exists: boolean, quiz: object | null, problems: string[] }} quiz is set only when it is valid
 */
export function readQuiz(lessonDir) {
  const f = join(lessonDir, "quiz.json");
  if (!existsSync(f)) return { exists: false, quiz: null, problems: [] };
  let quiz;
  try { quiz = JSON.parse(readFileSync(f, "utf8")); } catch (e) { return { exists: true, quiz: null, problems: [`quiz: quiz.json is not valid JSON (${e.message})`] }; }
  const problems = validateQuiz(quiz);
  return { exists: true, quiz: problems.length ? null : quiz, problems };
}
