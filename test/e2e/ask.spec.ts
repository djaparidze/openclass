import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { E2E_HOME } from "./home.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const oc = (args: string[], input?: string) =>
  spawnSync(process.execPath, ["bin/openclass.mjs", ...args, "--home", E2E_HOME], { encoding: "utf8", input, timeout: 30_000 });

test("a course opens on its first ready lesson, with the lessons beside and the course below", async ({ page }) => {
  await page.goto("/c/lora-math");
  await expect(page).toHaveURL(/\/c\/lora-math\/01-math-tour$/);
  await expect(page.locator("canvas")).toBeVisible();
  const lessons = page.getByRole("navigation", { name: "Lessons" });
  await expect(lessons.getByRole("link", { name: /A tour of the math/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "A tour of the math" })).toHaveCount(0); // no title block under the video: the chapters say it
  const about = page.getByRole("region", { name: "LoRA, visually" });
  await expect(about.getByText("The one idea:")).toBeHidden();
  await about.getByRole("button", { name: "Show more" }).click();
  await expect(about.getByText("The one idea:")).toBeVisible();
});

test("a course with no ready lesson shows its plan, tables included", async ({ page }) => {
  oc(["new", "--title", "Plan only", "--description", "x"]);
  writeFileSync(join(E2E_HOME, "plan-only/course.md"), "# Plan only\n\n| # | Lesson |\n|---|---|\n| 01 | Waves |\n");
  writeFileSync(join(E2E_HOME, "plan-only/course.json"), JSON.stringify({ title: "Plan only", lessons: [{ id: "01-waves", title: "Waves" }] }));
  await page.goto("/c/plan-only");
  await expect(page).toHaveURL(/\/c\/plan-only$/);
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Waves" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Lessons" }).getByText("Planned")).toBeVisible();
});

test("a new course with no lessons says what to do", async ({ page }) => {
  oc(["new", "--title", "Empty one", "--description", "x"]);
  await page.goto("/c/empty-one");
  await expect(page.getByText("/openclass new")).toBeVisible();
});

test("ask round trip", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour?t=31");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  await expect(page.getByText("Run /openclass in Claude Code or Codex to get answers.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Grid/ })).toBeVisible(); // chapters
  const box = page.getByLabel("Ask about this moment (0:31)");
  await box.fill("why is B tall and thin?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Waiting for your agent…")).toBeVisible();
  await expect(page.getByTestId("marker")).toHaveCount(1);

  const next = oc(["next", "--timeout", "5"]);
  expect(next.status).toBe(0);
  expect(next.stdout).toContain("scene: grid");
  const qid = next.stdout.match(/question: (q\S+)/)![1];
  await expect(page.getByText("Run /openclass in Claude Code or Codex to get answers.")).toHaveCount(0);
  expect(oc(["answer", "lora-math", qid], "Because **r** is small.").status).toBe(0);
  await expect(page.getByText("Because")).toBeVisible({ timeout: 5000 });
  await expect(page.getByText("Waiting for your agent…")).toHaveCount(0);

  // no milliseconds or frame numbers anywhere
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\d+\.\d{2,}\s*s\b|frame \d+|\bms\b/);
});

test("while paused you can mark spots and boxes on the frame; they go with the question", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour?t=40");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  const layer = page.getByTestId("mark-layer");
  const b = (await layer.boundingBox())!;
  const at = (fx: number, fy: number) => [b.x + (fx / 1920) * b.width, b.y + (fy / 1080) * b.height] as const;
  // a spot, a second spot, a dragged box
  await page.mouse.click(...at(500, 400));
  await page.mouse.click(...at(1200, 300));
  await page.mouse.move(...at(800, 600)); await page.mouse.down(); await page.mouse.move(...at(1000, 760), { steps: 5 }); await page.mouse.up();
  await expect(page.getByTestId("mark")).toHaveCount(3);
  await page.mouse.click(...at(1200, 300)); // clicking a mark again removes it
  await expect(page.getByTestId("mark")).toHaveCount(2);
  await expect(page.getByText("2 marked on the frame")).toBeVisible();
  await page.getByLabel(/Ask about this moment/).fill("why these?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("mark")).toHaveCount(0); // cleared after asking
  const qs = JSON.parse(spawnSync(process.execPath, ["-e", `import("./core/inbox.mjs").then(m=>console.log(JSON.stringify(m.listQuestions(${JSON.stringify(E2E_HOME)},"lora-math"))))`], { encoding: "utf8" }).stdout);
  const q = qs.find((x: { text: string }) => x.text === "why these?");
  expect(q.marks).toHaveLength(2);
  expect(q.marks[1].w).toBeGreaterThan(150);
});
