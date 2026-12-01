import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { homeDir, slugify, listCourses, readCourse, createCourse } from "../core/home.mjs";
import { lessonStatus } from "../core/status.mjs";

let home;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "oc-home-"));
  process.env.OPENCLASS_HOME = home;
});

describe("home", () => {
  it("slugify", () => {
    expect(slugify("LoRA, visually!")).toBe("lora-visually");
    expect(slugify("Ünïcode / slashes")).toBe("unicode-slashes");
    expect(() => slugify("")).toThrow();
    expect(() => slugify("  !!  ")).toThrow();
  });

  it("createCourse makes unique slugs", () => {
    expect(createCourse(home, { title: "LoRA, visually", description: "d" })).toBe("lora-visually");
    expect(createCourse(home, { title: "LoRA, visually", description: "d" })).toBe("lora-visually-2");
    const c = JSON.parse(readFileSync(join(home, "lora-visually", "course.json"), "utf8"));
    expect(c).toMatchObject({ title: "LoRA, visually", description: "d", kind: "generated", lessons: [] });
    expect(() => createCourse(home, { title: "   ", description: "" })).toThrow();
  });

  it("seeds the example", () => {
    rmSync(home, { recursive: true });
    expect(homeDir()).toBe(home);
    const cs = listCourses(home);
    expect(cs.map((c) => c.slug)).toEqual(["lora-math"]);
    expect(cs[0].title).toBe("LoRA, visually");
    expect(cs[0].lessons).toEqual([{ id: "01-math-tour", title: "A tour of the math", status: "built" }]);
    expect(cs[0].openQuestions).toBe(0);
  });

  it("readCourse returns the plan and throws NotFound", () => {
    homeDir();
    expect(readCourse(home, "lora-math").plan).toContain("The one idea");
    expect(() => readCourse(home, "nope")).toThrow(/not found/i);
    expect(() => readCourse(home, "../etc")).toThrow(/not found/i);
  });

  it("status of partial lessons", () => {
    const slug = createCourse(home, { title: "Partial", description: "" });
    const cdir = join(home, slug);
    const c = JSON.parse(readFileSync(join(cdir, "course.json"), "utf8"));
    c.lessons = [{ id: "01-a", title: "A" }, { id: "02-b", title: "B" }, { id: "03-c", title: "C" }];
    writeFileSync(join(cdir, "course.json"), JSON.stringify(c));
    mkdirSync(join(cdir, "lessons/02-b"), { recursive: true });
    writeFileSync(join(cdir, "lessons/02-b/script.md"), "## x\nhi\n");
    writeFileSync(join(cdir, "lessons/02-b/project.json"), JSON.stringify({ scenes: [{ id: "x", start: 0, end: 1 }] }));
    mkdirSync(join(cdir, "lessons/03-c"), { recursive: true });
    writeFileSync(join(cdir, "lessons/03-c/script.md"), "x");
    writeFileSync(join(cdir, "lessons/03-c/project.json"), "{garbage");
    expect(lessonStatus(join(cdir, "lessons/01-a"))).toBe("planned");
    expect(lessonStatus(join(cdir, "lessons/02-b"))).toBe("scripted");
    expect(lessonStatus(join(cdir, "lessons/03-c"))).toBe("broken");
    const got = listCourses(home).find((x) => x.slug === slug);
    expect(got.lessons.map((l) => l.status)).toEqual(["planned", "scripted", "broken"]);
  });

  it("a course with a broken course.json does not break the list", () => {
    mkdirSync(join(home, "junk"));
    writeFileSync(join(home, "junk", "course.json"), "{nope");
    mkdirSync(join(home, "not-a-course"));
    expect(() => listCourses(home)).not.toThrow();
    expect(listCourses(home).map((c) => c.slug)).not.toContain("not-a-course");
  });
});
