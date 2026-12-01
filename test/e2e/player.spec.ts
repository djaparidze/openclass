import { test, expect, type Page } from "@playwright/test";
import { cpSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_HOME } from "./home.mjs";

/** Share of canvas pixels that differ from paper #F4F3EF. */
async function inkShare(page: Page) {
  const png = await page.locator("canvas").screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 244) + Math.abs(d[i + 1] - 243) + Math.abs(d[i + 2] - 239) > 30) n++;
    return n / (d.length / 4);
  }, png.toString("base64"));
}

test("draws the example", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour?t=30");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  expect(await inkShare(page)).toBeGreaterThan(0.02);
});

test("time format is m:ss", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour?t=30");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  await expect(page.getByTestId("time")).toHaveText(/^\d+:\d\d \/ 1:10$/);
  await expect(page.getByTestId("time")).toHaveText("0:30 / 1:10");
});

test("broken scene shows message, others still draw", async ({ page }) => {
  const src = join(E2E_HOME, "lora-math"), dst = join(E2E_HOME, "broken-copy");
  cpSync(src, dst, { recursive: true });
  const cj = JSON.parse(readFileSync(join(dst, "course.json"), "utf8"));
  writeFileSync(join(dst, "course.json"), JSON.stringify({ ...cj, title: "Broken copy" }));
  writeFileSync(join(dst, "lessons/01-math-tour/scenes/grid/lottie.json"), "{not json");
  await page.goto("/c/broken-copy/01-math-tour?t=30");
  await expect(page.getByText("This scene could not be loaded")).toBeVisible();
  await page.goto("/c/broken-copy/01-math-tour?t=5");
  await expect(page.locator('[data-ready="1"]')).toBeVisible();
  await expect(page.getByText("This scene could not be loaded")).toHaveCount(0);
  expect(await inkShare(page)).toBeGreaterThan(0.02);
});

test("controls sit on the video and show the chapters on the timeline", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour?t=30");
  const video = page.getByTestId("video");
  await expect(video.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(video.getByTestId("chapter-tick")).toHaveCount(4); // 5 chapters → 4 boundaries
});

test("the lesson thumbnail is the poster until playback starts", async ({ page }) => {
  await page.goto("/c/lora-math/01-math-tour");
  await expect(page.getByTestId("poster")).toBeVisible();
  await page.getByTestId("video").getByRole("button", { name: "Play" }).click();
  await expect(page.getByTestId("poster")).toBeHidden();
});
