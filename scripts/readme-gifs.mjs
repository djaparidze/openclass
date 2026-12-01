// README GIFs: renders the example lesson's Lottie scenes headless (same CanvasKit/Skottie engine as engine/still.mjs)
// and pipes raw frames to ffmpeg → docs/media/<scene>.gif and docs/media/tour.gif.
// Usage: node scripts/readme-gifs.mjs [scene ...]   (no args = all scenes + tour)
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { canvasKit, loadLesson, loadScene, PKG_DIR } from "../engine/lib.mjs";

const LESSON = join(PKG_DIR, "examples/lora-math/lessons/01-math-tour");
const OUT = join(PKG_DIR, "docs/media");
const W = 640, H = 360, STEP = 2; // every 2nd frame of 30 fps → 15 fps
const MAX = 2.5 * 1024 * 1024;

// Per scene: the window (seconds) to keep in its own GIF, and the slice used in the tour.
const CLIPS = {
  formula: { from: 0, to: 13, tour: [6.5, 9] },
  spectrum: { from: 0, to: 14, tour: [9, 11.5] },
  grid: { from: 0, to: 15, tour: [7.5, 10] },
  landscape: { from: 0, to: 15, tour: [9, 11.5] },
  outer: { from: 0, to: 13, tour: [6, 8.5] },
};

const ck = await canvasKit();
const { fonts } = loadLesson(LESSON);
const BG = ck.Color(244, 243, 239, 1); // paper #F4F3EF
const surface = ck.MakeSurface(W, H);
const canvas = surface.getCanvas();
const anims = {};
const anim = (id) => {
  if (!anims[id]) {
    const { anim: a, error } = loadScene(ck, LESSON, id, fonts);
    if (!a) throw new Error(`${id}: ${error}`);
    anims[id] = a;
  }
  return anims[id];
};

/** RGBA bytes of one local frame. */
function frame(id, f) {
  const a = anim(id);
  canvas.clear(BG);
  a.seekFrame(f);
  a.render(canvas, ck.LTRBRect(0, 0, W, H));
  surface.flush();
  return surface.makeImageSnapshot().readPixels(0, 0, { width: W, height: H, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
}

/** segments: [[sceneId, fromSec, toSec], ...] → one looping GIF. */
async function gif(file, segments, { fps = 15, width = W } = {}) {
  const step = Math.round(30 / fps);
  const scale = width === W ? "" : `scale=${width}:-2:flags=lanczos,`;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(30 / step), "-i", "-",
    "-filter_complex", `[0:v]${scale}split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
    "-loop", "0", file], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c ? rej(new Error(`ffmpeg exit ${c}`)) : res())));
  for (const [id, from, to] of segments) {
    const last = Math.round(anim(id).duration() * 30) - 1;
    for (let f = Math.round(from * 30); f <= Math.min(last, Math.round(to * 30)); f += step) {
      if (!ff.stdin.write(frame(id, f))) await new Promise((r) => ff.stdin.once("drain", r));
    }
  }
  ff.stdin.end();
  await done;
  return statSync(file).size;
}

mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const mb = (n) => (n / 1024 / 1024).toFixed(2) + " MB";
for (const [id, c] of Object.entries(CLIPS)) {
  if (only.length && !only.includes(id)) continue;
  const file = join(OUT, `${id}.gif`);
  let size = await gif(file, [[id, c.from, c.to]]);
  if (size > MAX) size = await gif(file, [[id, c.from, c.to]], { fps: 12, width: 560 }); // fallback
  console.log(`${id}.gif  ${mb(size)}`);
}
if (!only.length || only.includes("tour")) {
  const size = await gif(join(OUT, "tour.gif"), Object.entries(CLIPS).map(([id, c]) => [id, ...c.tour]));
  console.log(`tour.gif  ${mb(size)}`);
}
for (const a of Object.values(anims)) a.delete();
surface.delete();
