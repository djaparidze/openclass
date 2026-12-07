// Voice a lesson: speak each scene's script.md section with Kokoro (local, no key), save scenes/<id>/voice.wav,
// then lay the lesson out again so every scene fits its voice and voice.wav + timing.json are mixed (layout.mjs).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { section } from "../core/context.mjs";
import { layout, sceneVoice, writeWav } from "./layout.mjs";

export { LEAD, TAIL, readWav } from "./layout.mjs";
export const DEFAULT_VOICE = "af_heart";

/**
 * @param {string} dirIn the lesson folder
 * @param {{ scene?: string, voice?: string, synth?: (text: string, voice: string) => Promise<{audio: Float32Array, rate: number}> }} [opts]
 *   synth defaults to Kokoro; tests pass their own.
 * @returns {Promise<{voiced: string[], kept: string[], silent: string[]}>}
 */
export async function voiceLesson(dirIn, { scene, voice = DEFAULT_VOICE, synth } = {}) {
  const dir = resolve(dirIn);
  const pfile = join(dir, "project.json");
  const project = JSON.parse(readFileSync(pfile, "utf8"));
  const ids = project.scenes.map((s) => s.id).filter((id) => !scene || id === scene);
  if (scene && !ids.length) throw new Error(`no scene "${scene}" in ${pfile}`);
  const own = !synth;
  synth ??= await kokoro();
  const voiced = [], kept = [], silent = [];
  try {
    for (const id of ids) {
      const text = section(dir, id).replace(/\s+/g, " ").trim();
      const sdir = join(dir, "scenes", id);
      if (!text) {
        // No narration: drop any clip left from an earlier script.
        rmSync(join(sdir, "voice.wav"), { force: true });
        rmSync(join(sdir, "voice.json"), { force: true });
        silent.push(id);
        continue;
      }
      const had = sceneVoice(dir, id);
      if (had && had.text === text && had.voice === voice) { kept.push(id); continue; }
      const { audio, rate } = await synth(text, voice);
      mkdirSync(sdir, { recursive: true });
      writeWav(join(sdir, "voice.wav"), audio, rate);
      writeFileSync(join(sdir, "voice.json"), JSON.stringify({ text, voice, seconds: Math.round((audio.length / rate) * 1000) / 1000 }, null, 2) + "\n");
      voiced.push(id);
    }
  } finally {
    if (own) await synth.dispose();
  }
  layout(dir, project);
  writeFileSync(pfile, JSON.stringify(project, null, 2) + "\n");
  return { voiced, kept, silent };
}

/** Kokoro-82M on the CPU. The model (~90 MB) downloads once into ~/.openclass/models. */
async function kokoro() {
  const { env } = await import("@huggingface/transformers");
  const { KokoroTTS } = await import("kokoro-js");
  env.cacheDir = join(homedir(), ".openclass", "models");
  if (!existsSync(join(env.cacheDir, "onnx-community"))) console.error("openclass: downloading the Kokoro voice model (~90 MB, once)…");
  const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
  const synth = async (text, voice) => {
    if (!(voice in tts.voices)) throw new Error(`unknown voice "${voice}". Voices: ${Object.keys(tts.voices).join(", ")}`);
    const out = await tts.generate(text, { voice });
    return { audio: out.audio, rate: out.sampling_rate };
  };
  // Release the ONNX session: exiting with it open aborts the process (onnxruntime-node).
  synth.dispose = () => tts.model.dispose();
  return synth;
}
