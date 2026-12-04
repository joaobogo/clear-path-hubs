/**
 * /savings and the RunFlow diagram as a prospect meets them: the calculator
 * above the fold, no sideways scroll down to 320px, the personalised link,
 * hostile query values, reduced motion, the pause control, the who= tab and
 * a two-page print. Screenshots are written for a person to look at.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = process.env["SAVINGS_SHOTS_DIR"] ?? join("test-results", "savings-shots");
mkdirSync(SHOTS, { recursive: true });

const PERSONAL = "/savings?for=Acme&name=Sarah&pos=5&hires=8&salary=120000&fee=25";

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  const decline = page.getByRole("button", { name: "Decline all" });
  if (await decline.count()) await decline.first().click().catch(() => {});
}

async function scrollWidth(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

/** Scroll through so reveals and the odometer settle, let RunFlow finish, then go back up. */
async function settle(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = Math.round((page.viewportSize()?.height ?? 800) * 0.6);
  for (let y = 0; y < h; y += step) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(150);
  }
  const rf = page.getByTestId("run-flow");
  if (await rf.count()) {
    await rf.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(13_000);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

for (const path of ["/savings", "/how-it-works"]) {
  for (const width of [375, 768, 1280, 1440]) {
    test(`${path} at ${width}px has no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, path);
      await settle(page);
      expect(await scrollWidth(page)).toBeLessThanOrEqual(width);
      const name = path.replace(/\W+/g, "") || "home";
      await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
    });
  }

  test(`${path} at 320px has no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, path);
    expect(await scrollWidth(page)).toBeLessThanOrEqual(320);
  });
}

test("the calculator starts above the fold at 1280x800", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/savings");
  const top = await page.locator("#calculator").evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeLessThan(800);
  await expect(page.getByRole("slider").first()).toBeInViewport();
  await page.screenshot({ path: join(SHOTS, "savings-1280x800-fold.png") });
});

test("a personalised link names the reader, sets the values and is noindex", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, PERSONAL);
  await expect(page.locator("p.savings-screen-only", { hasText: "Prepared for Sarah at Acme" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const now = await page.getByRole("slider").evaluateAll((s) => s.map((e) => e.getAttribute("aria-valuenow")));
  expect(now).toEqual(["5", "8", "120000", "25"]);
  await page.screenshot({ path: join(SHOTS, "savings-personalised-1280.png") });
});

test("hostile query values fall back to defaults and plain text", async ({ page }) => {
  await open(page, "/savings");
  const defaults = await page.getByRole("slider").first().getAttribute("aria-valuenow");
  await open(page, "/savings?pos=abc&for=%3Cb%3Ex%3C%2Fb%3E");
  expect(await page.getByRole("slider").first().getAttribute("aria-valuenow")).toBe(defaults);
  expect(await page.locator(".savings-page b").count()).toBe(0);
  await expect(page.locator("p.savings-screen-only", { hasText: "Prepared for x" })).toBeVisible();
});

test("reduced motion shows the final frame with no transport controls", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await open(page, "/how-it-works");
  const rf = page.getByTestId("run-flow");
  await rf.scrollIntoViewIfNeeded();
  await expect(rf).toHaveAttribute("data-status", "static");
  await expect(rf.getByRole("button", { name: /^(Pause|Play|Replay)$/ })).toHaveCount(0);
  await expect(rf.locator(".rf-card", { hasText: "Your decision" })).toBeVisible();
  await rf.screenshot({ path: join(SHOTS, "runflow-reduced-motion.png") });
  await ctx.close();
});

test("RunFlow plays when scrolled to, pauses on request, and seeks for a contact sheet", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "/how-it-works");
  const rf = page.getByTestId("run-flow");
  await expect(rf).toHaveAttribute("data-status", "ready");
  await rf.scrollIntoViewIfNeeded();
  await expect(rf).toHaveAttribute("data-status", "playing");
  await rf.getByRole("button", { name: "Pause" }).click();
  await expect(rf).toHaveAttribute("data-status", "paused");
  for (const t of [300, 1800, 4200, 6600, 9000, 12_000]) {
    await rf.evaluate((el, tt) => (el as HTMLElement & { __runFlowSeek: (n: number) => void }).__runFlowSeek(tt), t);
    await page.waitForTimeout(150);
    await rf.screenshot({ path: join(SHOTS, `runflow-frame-${t}.png`) });
  }
});

test("the who= tab opens the reader's panel and follows the tabs", async ({ page }) => {
  await open(page, "/savings?who=candidates");
  await expect(page.getByRole("tab", { name: "Candidates" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Leadership" }).click();
  await expect(page).toHaveURL(/who=leadership/);
});

test("the printed page is at most two A4 pages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const q of [PERSONAL, "/savings", "/savings?pos=150&hires=50&salary=400000&fee=35"]) {
    await open(page, q);
    await page.emulateMedia({ media: "print" });
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages, q).toBeLessThanOrEqual(2);
    await page.emulateMedia({ media: "screen" });
  }
});
