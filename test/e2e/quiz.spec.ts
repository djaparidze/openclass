import { test, expect, type Page } from "@playwright/test";
import { cpSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_HOME, connect } from "./home.mjs";

const QUIZ = {
  questions: [
    { q: "A rank-1 update moves the plane along how many directions?", choices: ["None", "One", "Two"], answer: 1, why: "One column times one row: one direction." },
    { q: "Is r small or large in LoRA?", choices: ["Small", "Large"], answer: 0, why: "r is much smaller than d." },
  ],
};
const SCENES = ["formula", "spectrum", "grid", "landscape", "outer"];

/** A two-lesson copy of the example; lesson 1 has a quiz, lesson 2 none. */
function course(slug: string) {
  const c = join(E2E_HOME, slug);
  if (existsSync(c)) return;
  cpSync(join(E2E_HOME, "lora-math"), c, { recursive: true });
  cpSync(join(c, "lessons/01-math-tour"), join(c, "lessons/02-again"), { recursive: true });
  writeFileSync(join(c, "course.json"), JSON.stringify({ title: slug, lessons: [{ id: "01-math-tour", title: "First" }, { id: "02-again", title: "Second" }] }));
  writeFileSync(join(c, "lessons/01-math-tour/quiz.json"), JSON.stringify(QUIZ));
}

/** Open a lesson near its end with a clean slate (and optionally every chapter already watched), then play to the end. */
async function playToEnd(page: Page, path: string, watchedAll = false) {
  await page.goto(path);
  await page.evaluate(([key, ids]) => {
    localStorage.clear();
    if (ids) localStorage.setItem(key as string, JSON.stringify(ids));
  }, [`openclass:watched:${path.split("/")[2]}/${path.split("/")[3].split("?")[0]}`, watchedAll ? SCENES : null] as const);
  await page.reload();
  await expect(page.locator("[data-ready]")).toBeVisible();
  await page.getByTestId("video").getByRole("button", { name: "Play" }).click();
}

test("quiz after the lesson: wrong is red and retried, right is green with why, then up next plays the next lesson", async ({ page }) => {
  course("quiz-course");
  await playToEnd(page, "/c/quiz-course/01-math-tour?t=68", true);
  const chip = page.getByTestId("quiz-chip");
  await expect(chip).toContainText("1:10");
  const quiz = page.getByTestId("quiz");
  await expect(quiz).toBeVisible({ timeout: 8000 });
  await expect(chip).toHaveAttribute("data-state", "current");
  await expect(quiz.getByTestId("quiz-progress")).toHaveText("Check yourself · 1 of 2");
  await expect(quiz.getByRole("button", { name: "Skip check" })).toBeVisible();

  const choice = (name: string) => quiz.getByRole("button", { name: new RegExp(name) });
  await choice("None").click();
  await expect(choice("None")).toHaveAttribute("data-state", "wrong");
  await expect(choice("None")).toBeDisabled();
  await expect(quiz.getByText("Not quite — try again")).toBeVisible();
  await expect(quiz.getByRole("button", { name: "Next" })).toBeDisabled();
  await page.keyboard.press("2"); // number keys pick a choice
  await expect(choice("One")).toHaveAttribute("data-state", "right");
  await expect(quiz.getByTestId("quiz-why")).toContainText("One column times one row");
  await page.keyboard.press("Enter");
  await expect(quiz.getByTestId("quiz-progress")).toHaveText("Check yourself · 2 of 2");
  await choice("Small").click();
  await quiz.getByRole("button", { name: "Finish" }).click();

  await expect(quiz).toBeHidden();
  await expect(chip).toHaveAttribute("data-state", "done");
  expect(await page.evaluate(() => localStorage.getItem("openclass:quiz:quiz-course/01-math-tour"))).toBe("done");
  const lessons = page.getByRole("navigation", { name: "Lessons" });
  await expect(lessons.getByTestId("lesson-state").first()).toHaveAttribute("data-state", "done");
  await expect(lessons.getByTestId("lesson-state").nth(1)).toHaveAttribute("data-state", "todo");

  const next = page.getByTestId("up-next");
  await expect(next).toContainText("Up next");
  await expect(next).toContainText("Lesson 2 · Second");
  await expect(next.getByTestId("countdown")).toHaveText(/^[1-5]$/);
  await expect(page).toHaveURL(/\/02-again$/, { timeout: 8000 }); // at 0 it moves on by itself
  await expect(page.getByTestId("time")).toHaveText(/^0:0[1-9] \//, { timeout: 5000 }); // really playing: the clock runs
  await expect(page.getByTestId("quiz-chip")).toHaveCount(0); // lesson 2 has no quiz
  await expect(lessons.getByTestId("lesson-state").first()).toHaveAttribute("data-state", "done");
  await expect(lessons.getByTestId("lesson-state").nth(1)).toHaveAttribute("data-state", "progress");
});

test("Skip check skips the whole quiz; Cancel stops the countdown", async ({ page }) => {
  course("quiz-course");
  await playToEnd(page, "/c/quiz-course/01-math-tour?t=68");
  const quiz = page.getByTestId("quiz");
  await expect(quiz).toBeVisible({ timeout: 8000 });
  await quiz.getByRole("button", { name: "Skip check" }).click();
  expect(await page.evaluate(() => localStorage.getItem("openclass:quiz:quiz-course/01-math-tour"))).toBe("skipped");
  await expect(page.getByTestId("quiz-chip")).toHaveAttribute("data-state", "done");
  // chapters before 1:08 were not watched, so the lesson is still in progress
  await expect(page.getByRole("navigation", { name: "Lessons" }).getByTestId("lesson-state").first()).toHaveAttribute("data-state", "progress");
  await page.getByTestId("up-next").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("up-next")).toBeHidden();
  await page.waitForTimeout(5500);
  await expect(page).toHaveURL(/\/01-math-tour/);
});

test("typing in Ask during the countdown holds it: no surprise navigation", async ({ page }) => {
  connect();
  course("quiz-course");
  await playToEnd(page, "/c/quiz-course/01-math-tour?t=68");
  await page.getByTestId("quiz").getByRole("button", { name: "Skip check" }).click({ timeout: 8000 });
  const next = page.getByTestId("up-next");
  await expect(next.getByTestId("countdown")).toBeVisible();
  await page.getByLabel(/Ask about this moment/).fill("why one direction?");
  await expect(next.getByTestId("countdown")).toHaveCount(0);
  await expect(next.getByRole("button", { name: "Play now" })).toBeVisible();
  await page.waitForTimeout(5500);
  await expect(page).toHaveURL(/\/01-math-tour/);
  await expect(page.getByLabel(/Ask about this moment/)).toHaveValue("why one direction?");
});

test("long questions scroll inside the video, Skip check stays in view", async ({ page }) => {
  const c = join(E2E_HOME, "long-quiz");
  cpSync(join(E2E_HOME, "lora-math"), c, { recursive: true });
  const long = "A fairly long choice that wraps onto a second line when the player is narrow, as real answers sometimes do";
  writeFileSync(join(c, "lessons/01-math-tour/quiz.json"), JSON.stringify({ questions: [{ q: `${long}? ${long}?`, choices: [1, 2, 3, 4, 5].map((n) => `${n}. ${long}`), answer: 4, why: long }] }));
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto("/c/long-quiz/01-math-tour?t=20");
  await expect(page.locator("[data-ready]")).toBeVisible();
  await page.getByTestId("quiz-chip").click();
  await page.keyboard.press("5");
  await expect(page.getByTestId("quiz-why")).toBeVisible();
  await page.getByTestId("quiz").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(page.getByTestId("quiz").getByRole("button", { name: "Skip check" })).toBeInViewport();
  await expect(page.getByTestId("quiz").getByRole("button", { name: "Finish" })).toBeInViewport();
});

test("the quiz chip opens the quiz mid-lesson and pauses; finishing it returns to the video", async ({ page }) => {
  course("quiz-course");
  await page.goto("/c/quiz-course/01-math-tour?t=20");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator("[data-ready]")).toBeVisible();
  await page.getByTestId("video").getByRole("button", { name: "Play" }).click();
  await page.getByTestId("quiz-chip").click();
  await expect(page.getByTestId("video")).not.toHaveAttribute("data-playing", "1");
  await expect(page.getByTestId("quiz")).toBeVisible();
  await page.getByTestId("quiz").getByRole("button", { name: "Skip check" }).click();
  await expect(page.getByTestId("quiz")).toBeHidden();
  await expect(page.getByTestId("up-next")).toHaveCount(0);
});

test("a lesson without a quiz has no quiz chip; the last lesson ends on Course complete", async ({ page }) => {
  await playToEnd(page, "/c/lora-math/01-math-tour?t=68");
  await expect(page.getByTestId("quiz-chip")).toHaveCount(0);
  const end = page.getByTestId("up-next");
  await expect(end).toContainText("Course complete", { timeout: 8000 });
  await expect(end.getByTestId("countdown")).toHaveCount(0);
});
