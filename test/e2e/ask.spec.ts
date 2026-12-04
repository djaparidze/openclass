import { test, expect, type APIRequestContext } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { E2E_HOME, connect, disconnect } from "./home.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const oc = (args: string[], input?: string) =>
  spawnSync(process.execPath, ["bin/openclass.mjs", ...args, "--home", E2E_HOME], { encoding: "utf8", input, timeout: 30_000 });

const LESSON = "/c/lora-math/01-math-tour";
const addQ = async (request: APIRequestContext, text: string, at = 12) =>
  (await (await request.post("/api/courses/lora-math/questions", { data: { lesson: "01-math-tour", at, text } })).json()) as { id: string };
/** Answer whatever `next` hands out until it hands out the video request for `qid`. */
function untilVideo(qid: string) {
  for (let i = 0; i < 30; i++) {
    const r = oc(["next", "--timeout", "1"]);
    if (r.stdout.includes(`video for question: ${qid}`)) return r.stdout;
    const other = r.stdout.match(/^(?:video for )?question: (q\S+)/m)?.[1];
    if (other && r.stdout.startsWith("question:")) oc(["answer", "lora-math", other], "ok");
  }
  throw new Error("no video request came");
}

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
  disconnect();
  await page.goto("/c/lora-math/01-math-tour?t=31");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  // nobody listening: only the connect box, no form; connecting swaps in the form, live
  const connectBox = page.getByRole("region", { name: "Connect your agent" });
  await expect(connectBox).toBeVisible();
  await expect(connectBox.getByText("To ask questions, start your agent:")).toBeVisible();
  await expect(connectBox.getByText(`cd ${E2E_HOME}`)).toBeVisible(); // the folder the server really uses (shown as ~/… when under the home dir)
  await expect(connectBox.getByText("claude", { exact: true })).toBeVisible();
  await expect(connectBox.getByText("/openclass", { exact: true })).toBeVisible();
  await expect(connectBox.getByRole("button", { name: /^Copy/ })).toHaveCount(3);
  await connectBox.getByRole("button", { name: "Codex" }).click(); // the same steps for Codex
  await expect(connectBox.getByText("codex", { exact: true })).toBeVisible();
  await expect(connectBox.getByText("$openclass", { exact: true })).toBeVisible();
  await connectBox.getByRole("button", { name: "Claude Code" }).click();
  await expect(page.getByLabel(/Ask about this moment/)).toHaveCount(0);
  await expect(page.getByText("No agent is listening")).toHaveCount(0);
  connect();
  await expect(page.getByLabel("Ask about this moment (0:31)")).toBeVisible();
  await expect(connectBox).toHaveCount(0);
  disconnect();
  await expect(connectBox).toBeVisible();
  connect();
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
  expect(oc(["answer", "lora-math", qid], "Because **r** is small.").status).toBe(0);
  await expect(page.getByText("Because")).toBeVisible({ timeout: 5000 });
  await expect(page.getByText("Waiting for your agent…")).toHaveCount(0);

  // no milliseconds or frame numbers anywhere
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\d+\.\d{2,}\s*s\b|frame \d+|\bms\b/);
});

test("while paused you can mark spots and boxes on the frame; they go with the question", async ({ page }) => {
  connect();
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

test("past questions stay visible when nobody listens", async ({ page }) => {
  connect();
  await page.goto(LESSON);
  await expect(page.getByText("why is B tall and thin?")).toBeVisible();
  disconnect();
  await expect(page.getByRole("region", { name: "Connect your agent" })).toBeVisible();
  await expect(page.getByText("why is B tall and thin?")).toBeVisible();
  await expect(page.getByText("Because")).toBeVisible();
});

test("the questions list scrolls on its own and the form stays put", async ({ page, request }) => {
  connect();
  for (let i = 1; i <= 12; i++) await addQ(request, `scroll question ${i}`, i);
  await page.goto(LESSON);
  const list = page.getByTestId("ask-list");
  const viewport = list.locator('[data-slot="scroll-area-viewport"]');
  await expect(page.getByText("scroll question 12")).toBeVisible(); // newest first
  const box = page.getByLabel(/Ask about this moment/);
  const before = await box.boundingBox();
  const m = await viewport.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight, overflow: getComputedStyle(el).overflowY }));
  expect(m.scroll).toBeGreaterThan(m.client);
  expect(m.client).toBeLessThan(900);
  expect(["scroll", "auto"]).toContain(m.overflow);
  await viewport.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(page.getByText("scroll question 1", { exact: true })).toBeInViewport();
  expect(await box.boundingBox()).toEqual(before);
});

test("Explain with a video: request, live status, then not available yet", async ({ page, request }) => {
  connect();
  const { id } = await addQ(request, "video question");
  expect(oc(["answer", "lora-math", id], "A text answer.").status).toBe(0);
  await page.goto(LESSON);
  const item = page.getByRole("listitem").filter({ hasText: "video question" });
  await expect(item.getByText("A text answer.")).toBeVisible();
  await expect(item.getByText("Your agent suggests")).toHaveCount(0);
  const btn = item.getByRole("button", { name: "Explain with a video" });
  await expect(btn).toHaveAttribute("data-variant", "secondary");
  await btn.click();
  await expect(item.getByTestId("video-status")).toHaveText("Video requested — your agent is making it");
  await expect(item.getByRole("button", { name: "Explain with a video" })).toHaveCount(0);
  const stored = JSON.parse(spawnSync(process.execPath, ["-e", `import("./core/inbox.mjs").then(m=>console.log(JSON.stringify(m.listQuestions(${JSON.stringify(E2E_HOME)},"lora-math"))))`], { encoding: "utf8" }).stdout);
  expect(stored.find((x: { id: string }) => x.id === id).video).toBe("requested");

  const out = untilVideo(id);
  expect(out).toContain("course: lora-math");
  expect(out).toContain("video question");
  expect(out).toContain("A text answer.");
  await expect(item.getByTestId("video-status")).toContainText("your agent is making it"); // claimed: still the same status
  expect(oc(["video", "lora-math", id, "--later"]).status).toBe(0);
  await expect(item.getByTestId("video-status")).toHaveText("Video: not available yet"); // live, no reload
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "video question" }).getByTestId("video-status")).toHaveText("Video: not available yet");
});

test("a suggested video is highlighted; the button is off while nobody listens", async ({ page, request }) => {
  connect();
  const { id } = await addQ(request, "suggest question");
  expect(oc(["answer", "lora-math", id, "--suggest-video"], "Easier to see.").status).toBe(0);
  await page.goto(LESSON);
  const item = page.getByRole("listitem").filter({ hasText: "suggest question" });
  await expect(item.getByText("Your agent suggests a short video for this.")).toBeVisible();
  const btn = item.getByRole("button", { name: "Explain with a video" });
  await expect(btn).toHaveAttribute("data-variant", "default");
  await expect(btn).toBeEnabled();
  disconnect();
  await expect(btn).toBeDisabled();
  await item.getByRole("button", { name: "Explain with a video" }).locator("xpath=..").hover();
  await expect(page.getByRole("tooltip").first()).toContainText("Connect your agent");
});
