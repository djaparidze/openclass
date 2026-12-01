import { test, expect } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_HOME } from "./home.mjs";

test("a hand-written project.json without scenes shows a message, not a blank page", async ({ page }) => {
  const dst = join(E2E_HOME, "no-scenes");
  cpSync(join(E2E_HOME, "lora-math"), dst, { recursive: true });
  const cj = JSON.parse(readFileSync(join(dst, "course.json"), "utf8"));
  writeFileSync(join(dst, "course.json"), JSON.stringify({ ...cj, title: "No scenes copy" }));
  writeFileSync(join(dst, "lessons/01-math-tour/project.json"), JSON.stringify({ title: "x", fps: 30 }));
  await page.goto("/c/no-scenes/01-math-tour");
  await expect(page.getByText("Could not open this lesson")).toBeVisible();
  await expect(page.getByText("no scenes list")).toBeVisible();
});
