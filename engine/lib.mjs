// Node helpers around the SAME CanvasKit/Skottie engine the browser player uses (headless, CPU raster).
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
export const PKG_DIR = fileURLToPath(new URL("..", import.meta.url));
export const FONT_DIR = join(PKG_DIR, "fonts");

let ckPromise = null;
export function canvasKit() {
  ckPromise ??= (() => {
    const init = require("canvaskit-wasm/full");
    const dir = dirname(require.resolve("canvaskit-wasm/full"));
    return init({ locateFile: (f) => join(dir, f) });
  })();
  return ckPromise;
}

const toArrayBuffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

/** A lesson folder (has project.json). Fonts are bare names resolved from <pkg>/fonts. */
export function loadLesson(dir) {
  const file = join(dir, "project.json");
  if (!existsSync(file)) throw new Error(`no project.json in ${dir}`);
  const project = JSON.parse(readFileSync(file, "utf8"));
  const fonts = {};
  for (const f of project.fonts ?? []) {
    const p = join(FONT_DIR, f);
    if (existsSync(p)) fonts[`font:${f}`] = toArrayBuffer(readFileSync(p));
  }
  return { dir, project, fonts };
}

/** { doc, anim, error } for scenes/<id>/lottie.json. */
export function loadScene(ck, dir, id, fonts) {
  const file = join(dir, "scenes", id, "lottie.json");
  if (!existsSync(file)) return { error: "missing lottie.json" };
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    return { error: `invalid JSON: ${e.message}` };
  }
  const anim = ck.MakeManagedAnimation(JSON.stringify(doc), { ...fonts });
  if (!anim) return { doc, error: "Skottie could not build it" };
  return { doc, anim };
}
