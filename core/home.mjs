// The course home: plain folders under ~/OpenClass (OPENCLASS_HOME), one per course.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lessonStatus } from "./status.mjs";

const EXAMPLES = fileURLToPath(new URL("../examples", import.meta.url));

export class NotFound extends Error {
  constructor(what) { super(`${what} not found`); this.name = "NotFound"; this.status = 404; }
}

/** The home folder; created if missing; an empty home gets the example course. */
export function homeDir() {
  const dir = process.env.OPENCLASS_HOME || join(homedir(), "OpenClass");
  mkdirSync(dir, { recursive: true });
  if (!readdirSync(dir).some((d) => !d.startsWith("."))) cpSync(join(EXAMPLES, "lora-math"), join(dir, "lora-math"), { recursive: true });
  return dir;
}

/** A folder name from a title; titles with no Latin letters or digits (e.g. Georgian, Cyrillic) become "course". */
export function slugify(title) {
  if (!String(title ?? "").trim()) throw new Error("Give the course a title");
  const s = String(title).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return s || "course";
}

/** A slug that is a plain folder name inside home (no dots, slashes). */
export const validSlug = (slug) => typeof slug === "string" && /^[a-z0-9][a-z0-9-]*$/.test(slug);

const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));

function countOpen(cdir) {
  const qdir = join(cdir, "questions");
  if (!existsSync(qdir)) return 0;
  let n = 0;
  for (const id of readdirSync(qdir)) {
    try { if (readJson(join(qdir, id, "question.json")).status !== "answered") n++; } catch {}
  }
  return n;
}

/** "<rel>?v=<mtime>" when the course has that file, else null (the version busts the browser cache). */
function asset(cdir, rel) {
  try { return `${rel}?v=${Math.round(statSync(join(cdir, rel)).mtimeMs)}`; } catch { return null; }
}

function summary(home, slug) {
  const cdir = join(home, slug);
  let c;
  try { c = readJson(join(cdir, "course.json")); } catch { c = null; }
  if (!c || typeof c !== "object" || Array.isArray(c)) {
    return { slug, title: slug, description: "This course's course.json could not be read.", kind: "generated", lessons: [], thumbnail: null, openQuestions: 0, broken: true };
  }
  const lessons = (Array.isArray(c.lessons) ? c.lessons : []).filter((l) => l && typeof l === "object" && l.id != null).map((l) => ({ id: String(l.id), title: String(l.title ?? l.id), description: String(l.description ?? ""), status: lessonStatus(join(cdir, "lessons", String(l.id))), thumbnail: validSlug(String(l.id)) ? asset(cdir, `lessons/${l.id}/thumbnail.png`) : null, quiz: validSlug(String(l.id)) && existsSync(join(cdir, "lessons", String(l.id), "quiz.json")), captions: validSlug(String(l.id)) && existsSync(join(cdir, "lessons", String(l.id), "timing.json")) }));
  const thumbnail = asset(cdir, "thumbnail.png") ?? lessons.find((l) => l.thumbnail)?.thumbnail ?? null;
  return { slug, title: String(c.title ?? slug), description: String(c.description ?? ""), kind: c.kind === "youtube" ? "youtube" : "generated", lessons, thumbnail, openQuestions: countOpen(cdir) };
}

export function listCourses(home) {
  if (!existsSync(home)) return [];
  return readdirSync(home, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && existsSync(join(home, d.name, "course.json")))
    .map((d) => summary(home, d.name))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function readCourse(home, slug) {
  if (!validSlug(slug) || !existsSync(join(home, slug, "course.json"))) throw new NotFound(`course "${slug}"`);
  const plan = join(home, slug, "course.md");
  return { ...summary(home, slug), plan: existsSync(plan) ? readFileSync(plan, "utf8") : null };
}

export function createCourse(home, { title, description = "" }) {
  const base = slugify(title);
  let slug = base;
  for (let n = 2; existsSync(join(home, slug)); n++) slug = `${base}-${n}`;
  mkdirSync(join(home, slug), { recursive: true });
  const course = { title: String(title).trim(), description: String(description ?? "").trim(), kind: "generated", created: new Date().toISOString().slice(0, 10), lessons: [] };
  writeFileSync(join(home, slug, "course.json"), JSON.stringify(course, null, 2) + "\n");
  return slug;
}
