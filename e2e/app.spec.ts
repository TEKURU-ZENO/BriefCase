import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SAMPLE =
  "I need a five-page website for my bakery by March. Budget is around $3,000. " +
  "We already have our logo and brand colours. The site should work on phones.";

const serious = (results: { violations: { impact?: string | null }[] }) =>
  results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");

test("analyses a request and shows grounded findings", async ({ page }) => {
  await page.goto("/");
  await page.fill("#request-input", SAMPLE);
  await page.getByRole("button", { name: /Find the details/i }).click();

  const cards = page.locator("[data-finding-card]");
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(0);

  // The limited-mode banner confirms the keyless path ran.
  await expect(page.getByText(/Rules engine/i)).toBeVisible();
});

test("initial page has no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(serious(results), JSON.stringify(serious(results), null, 2)).toEqual([]);
});

test("analysed page has no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.fill("#request-input", SAMPLE);
  await page.getByRole("button", { name: /Find the details/i }).click();
  await expect(page.locator("[data-finding-card]").first()).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(serious(results), JSON.stringify(serious(results), null, 2)).toEqual([]);
});

test("findings are keyboard navigable with arrow keys", async ({ page }) => {
  await page.goto("/");
  await page.fill("#request-input", SAMPLE);
  await page.getByRole("button", { name: /Find the details/i }).click();

  const cards = page.locator("[data-finding-card]");
  await expect(cards.first()).toBeVisible();

  await cards.first().focus();
  await expect(cards.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(cards.nth(1)).toBeFocused();
});

test("the keyboard shortcuts dialog opens and closes", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the evidence page renders committed figures with no serious contrast issues", async ({ page }) => {
  await page.goto("/evidence");
  await expect(page.getByRole("heading", { name: "Evidence" })).toBeVisible();
  await expect(page.getByText(/Reply pairs resolved/i)).toBeVisible();
  await expect(page.locator(".ev-table").first()).toBeVisible();

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(serious(results), JSON.stringify(serious(results), null, 2)).toEqual([]);
});

test("shows a plain-language status banner and clears the session", async ({ page }) => {
  await page.goto("/");
  await page.fill("#request-input", SAMPLE);
  await page.getByRole("button", { name: /Find the details/i }).click();
  await expect(page.locator("[data-finding-card]").first()).toBeVisible();

  await expect(page.locator(".status-banner")).toContainText(/set with exact wording/i);
  await expect(page.getByRole("button", { name: /Copy as message/i })).toBeVisible();

  await page.getByRole("button", { name: /^Clear$/ }).click();
  await expect(page.locator("[data-finding-card]")).toHaveCount(0);
  await expect(page.locator(".status-banner")).toHaveCount(0);
});
