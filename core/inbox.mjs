// Questions asked while watching: <home>/<course>/questions/<id>/question.json (+ answer.md).
// The agent session listens with next() and replies with answer(). A lock file tells the page whether anyone listens.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listCourses, NotFound, readCourse } from "./home.mjs";
import { questionContext } from "./context.mjs";

export class ListenerBusy extends Error {
  constructor() { super("another session is already listening"); this.name = "ListenerBusy"; }
}

const BEAT_MS = 5000, WAITING_STALE_MS = 15_000, IDLE_STALE_MS = 3 * 60_000, CLAIM_STALE_MS = 10 * 60_000;

const writeJson = (file, x) => {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(x, null, 1) + "\n");
  renameSync(tmp, file);
};
const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));
const qdir = (home, slug) => join(home, slug, "questions");

/** Spots or boxes the learner marked on the paused frame, in frame pixels (1920×1080): [{x, y, w, h}], w = h = 0 for a spot. */
function cleanMarks(marks) {
  if (marks == null) return [];
  if (!Array.isArray(marks) || marks.length > 12) throw new Error("marks must be a list of at most 12 spots or boxes");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
  return marks.map((m) => {
    if (!m || ![m.x, m.y, m.w ?? 0, m.h ?? 0].every((v) => typeof v === "number" && Number.isFinite(v))) throw new Error("marks must have numeric x, y, w, h");
    const x = clamp(m.x, 0, 1920), y = clamp(m.y, 0, 1080);
    return { x, y, w: clamp(m.w ?? 0, 0, 1920 - x), h: clamp(m.h ?? 0, 0, 1080 - y) };
  });
}

export function addQuestion(home, slug, { lesson, at, text, marks }) {
  const course = readCourse(home, slug);
  if (!course.lessons.some((l) => l.id === lesson)) throw new Error(`no lesson "${lesson}" in ${slug}`);
  if (!(typeof at === "number" && Number.isFinite(at) && at >= 0)) throw new Error("at must be a time in seconds ≥ 0");
  if (!String(text ?? "").trim()) throw new Error("the question is empty");
  const clean = cleanMarks(marks);
  const dir = qdir(home, slug);
  mkdirSync(dir, { recursive: true });
  const n = readdirSync(dir).filter((d) => /^q\d+/.test(d)).length + 1;
  const id = `q${String(n).padStart(3, "0")}-${Date.now().toString(36)}`;
  mkdirSync(join(dir, id));
  const q = { id, lesson, at: Math.round(at * 10) / 10, text: String(text).trim(), marks: clean, status: "pending", asked: new Date().toISOString(), context: questionContext(home, slug, lesson, at) };
  writeJson(join(dir, id, "question.json"), q);
  return q;
}

function read(home, slug, id) {
  const f = join(qdir(home, slug), id, "question.json");
  const q = readJson(f);
  const a = join(qdir(home, slug), id, "answer.md");
  return { ...q, answer: existsSync(a) ? readFileSync(a, "utf8").trim() : null };
}

export function listQuestions(home, slug, lesson) {
  const dir = qdir(home, slug);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const id of readdirSync(dir)) {
    try { out.push(read(home, slug, id)); } catch {}
  }
  return out.filter((q) => !lesson || q.lesson === lesson).sort((a, b) => a.asked.localeCompare(b.asked) || a.id.localeCompare(b.id));
}

const qfile = (home, slug, id) => {
  const f = join(qdir(home, slug), String(id), "question.json");
  if (!/^q\d+-[a-z0-9]+$/.test(String(id)) || !existsSync(f)) throw new NotFound(`question "${id}"`);
  return f;
};

export function answer(home, slug, id, markdown, { suggestVideo = false } = {}) {
  const f = qfile(home, slug, id);
  writeFileSync(join(qdir(home, slug), id, "answer.md"), String(markdown).trim() + "\n");
  writeJson(f, { ...readJson(f), status: "answered", answered: new Date().toISOString(), ...(suggestVideo ? { suggestVideo: true } : {}) });
  const l = lock(home); // answering is a sign of life: keep the page's "listening" state
  if (l && !l.waiting) writeJson(lockFile(home), { ...l, beat: Date.now() });
  return read(home, slug, id);
}

/** The learner asks for a short video on an answered question: video = "requested" (the agent picks it up with next()). */
export function requestVideo(home, slug, id) {
  const f = qfile(home, slug, id);
  const q = readJson(f);
  if (q.status !== "answered") throw Object.assign(new Error("the question has no answer yet"), { status: 409 });
  if (q.video) return read(home, slug, id); // already asked (or marked "later")
  writeJson(f, { ...q, video: "requested", videoRequested: new Date().toISOString() });
  return read(home, slug, id);
}

/** The agent cannot make the video yet: the page shows "Not available yet". */
export function videoLater(home, slug, id) {
  const f = qfile(home, slug, id);
  writeJson(f, { ...readJson(f), video: "later" });
  return read(home, slug, id);
}

/* ── listener lock ── */
const lockFile = (home) => join(home, ".listener.json");
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const lock = (home) => { try { return readJson(lockFile(home)); } catch { return null; } };

export function listenerAlive(home) {
  const l = lock(home);
  if (!l) return false;
  const age = Date.now() - l.beat;
  return l.waiting ? pidAlive(l.pid) && age < WAITING_STALE_MS : age < IDLE_STALE_MS;
}

/** Take the lock as the waiting listener. Returns release() (deletes the lock); release.idle() keeps it, not waiting. */
export function acquireListener(home) {
  const l = lock(home);
  if (l && l.pid !== process.pid && l.waiting && pidAlive(l.pid) && Date.now() - l.beat < WAITING_STALE_MS) throw new ListenerBusy();
  const beat = () => writeJson(lockFile(home), { pid: process.pid, beat: Date.now(), waiting: true });
  beat();
  const timer = setInterval(beat, BEAT_MS);
  timer.unref();
  const release = () => { clearInterval(timer); rmSync(lockFile(home), { force: true }); };
  release.idle = () => { clearInterval(timer); writeJson(lockFile(home), { pid: process.pid, beat: Date.now(), waiting: false }); };
  return release;
}

/** Wait for the oldest open item in any course (a pending question, or an answered question whose video was requested),
 *  claim it ("working" / video "making"), return it with its course and kind ("question" | "video"); null on timeout. */
export async function next(home, { timeoutMs = 500_000, pollMs = 500 } = {}) {
  const takeover = !listenerAlive(home); // the previous session is gone: its claimed items go back in the queue
  const release = acquireListener(home);
  const end = Date.now() + timeoutMs;
  try {
    for (;;) {
      const now = Date.now();
      const stale = (claimed, taken) => taken && (takeover || !(now - (claimed ?? 0) < CLAIM_STALE_MS));
      const items = [];
      for (const c of listCourses(home)) {
        for (const q of listQuestions(home, c.slug)) {
          if (q.status === "pending" || (q.status === "working" && stale(q.claimed, true))) items.push({ ...q, course: c.slug, kind: "question", since: q.asked });
          else if (q.status === "answered" && (q.video === "requested" || (q.video === "making" && stale(q.videoClaimed, true)))) items.push({ ...q, course: c.slug, kind: "video", since: q.videoRequested ?? q.asked });
        }
      }
      items.sort((a, b) => a.since.localeCompare(b.since) || a.id.localeCompare(b.id));
      const q = items[0];
      if (q) {
        const f = join(qdir(home, q.course), q.id, "question.json");
        const claimed = Date.now();
        if (q.kind === "video") {
          writeJson(f, { ...readJson(f), video: "making", videoClaimed: claimed });
          return { ...q, video: "making", videoClaimed: claimed };
        }
        writeJson(f, { ...readJson(f), status: "working", claimed });
        return { ...q, status: "working", claimed };
      }
      if (Date.now() >= end) return null;
      await new Promise((r) => setTimeout(r, Math.min(pollMs, Math.max(1, end - Date.now()))));
    }
  } finally {
    release.idle();
  }
}
