import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** planned: no script yet · scripted: script, not every scene built · built: every scene has a valid lottie.json · broken: bad JSON */
export function lessonStatus(dir) {
  if (!existsSync(join(dir, "script.md"))) return "planned";
  let project;
  try {
    project = JSON.parse(readFileSync(join(dir, "project.json"), "utf8"));
  } catch (e) {
    return existsSync(join(dir, "project.json")) ? "broken" : "scripted";
  }
  if (!project || typeof project !== "object") return "broken";
  const scenes = Array.isArray(project.scenes) ? project.scenes : [];
  if (!scenes.length) return "scripted";
  if (scenes.some((s) => !s || typeof s !== "object" || s.id == null)) return "broken";
  let all = true;
  for (const s of scenes) {
    const f = join(dir, "scenes", String(s.id), "lottie.json");
    if (!existsSync(f)) { all = false; continue; }
    try { JSON.parse(readFileSync(f, "utf8")); } catch { return "broken"; }
  }
  return all ? "built" : "scripted";
}
