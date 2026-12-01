import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { E2E_HOME } from "./home.mjs";

const oc = (args: string[], input?: string) =>
  spawnSync(process.execPath, ["bin/openclass.mjs", ...args, "--home", E2E_HOME], { encoding: "utf8", input, timeout: 30_000 });

test("course page shows plan and lessons", async ({ page }) => {
  await page.goto("/c/lora-math");
  await expect(page.getByRole("heading", { name: "LoRA, visually", level: 2 })).toBeVisible();
  await expect(page.getByText("The one idea:")).toBeVisible();
  const row = page.getByRole("link", { name: /A tour of the math/ });
  await expect(row).toBeVisible();
  await expect(row.getByText("Ready")).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(/\/c\/lora-math\/01-math-tour$/);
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
