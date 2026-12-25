import { expect, test, type Page } from "@playwright/test";

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
}

test("customer sign-in is usable at mobile width without horizontal overflow", async ({ page }) => {
  await page.route("**/api/customer/auth/me", route =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ success: false }),
    }),
  );

  await page.goto("/customer");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const signIn = page.getByRole("button", { name: "Sign in" });
  await expect(signIn).toBeVisible();
  const bounds = await signIn.boundingBox();
  expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(44);
});

test("staff sign-in is usable at mobile width without horizontal overflow", async ({ page }) => {
  await page.route("**/api/auth/me", route =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ success: false }),
    }),
  );

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const signIn = page.getByRole("button", { name: /sign in/i });
  await expect(signIn).toBeVisible();
  const bounds = await signIn.boundingBox();
  expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(44);
});
