import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const DIR = "skills/openclass";
const files = [join(DIR, "SKILL.md"), ...readdirSync(join(DIR, "references")).map((f) => join(DIR, "references", f))];
const help = spawnSync(process.execPath, ["bin/openclass.mjs", "--help"], { encoding: "utf8" }).stdout;
const LATER = new Set(["studio", "render", "doctor"]);

describe("skill", () => {
  it("has frontmatter", () => {
    const s = readFileSync(join(DIR, "SKILL.md"), "utf8");
    expect(s).toMatch(/^---\nname: openclass\ndescription: .+\n---/);
  });

  it("every `openclass <command>` it names exists in the CLI", () => {
    for (const f of files) {
      for (const [, cmd] of readFileSync(f, "utf8").matchAll(/(?<![\w/])openclass (?!new\b.*button)([a-z]+)/g)) {
        if (LATER.has(cmd)) continue;
        expect(help, `${f}: openclass ${cmd}`).toContain(`openclass ${cmd}`);
      }
    }
  });

  it("every linked file exists", () => {
    for (const f of files) {
      for (const [, link] of readFileSync(f, "utf8").matchAll(/\]\(([^)#:]+)\)/g)) {
        expect(existsSync(join(dirname(f), link)), `${f} → ${link}`).toBe(true);
      }
    }
  });
});
