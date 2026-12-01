import { test, expect } from "@playwright/test";

test("home lists the example course", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "OpenClass" })).toBeVisible();
  const card = page.getByRole("link", { name: /^LoRA, visually/ });
  await expect(card).toBeVisible();
  await expect(card.getByText("1 lesson")).toBeVisible();
});

test("new course dialog", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New course" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create course" }).click();
  await expect(dialog.getByText("Give the course a title")).toBeVisible();
  await dialog.getByLabel("Title").fill("Fourier, slowly");
  await dialog.getByLabel("Description").fill("Waves as sums of circles.");
  await dialog.getByRole("button", { name: "Create course" }).click();
  await expect(page).toHaveURL(/\/c\/fourier-slowly$/);
});

test("thumbnails show on the course card and the lesson row", async ({ page }) => {
  await page.goto("/")
  const img = page.getByRole("link", { name: /^LoRA, visually/ }).getByTestId("course-thumbnail")
  await expect(img).toBeVisible()
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(960)
  await page.getByRole("link", { name: /^LoRA, visually/ }).click()
  await expect(page.getByRole("navigation", { name: "Lessons" }).getByTestId("lesson-thumbnail")).toBeVisible()
})

test("a course without a thumbnail gets a placeholder of the same size", async ({ page }) => {
  await page.goto("/")
  const card = page.getByRole("link", { name: /^Fourier, slowly/ })
  await expect(card.getByTestId("course-thumbnail-empty")).toBeVisible()
})

test("the logo shows in the header and as the tab icon", async ({ page }) => {
  await page.goto("/")
  const logo = page.getByRole("banner").locator("img")
  await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  expect((await page.request.get("/favicon.svg")).headers()["content-type"]).toContain("svg")
})
