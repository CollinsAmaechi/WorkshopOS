import { expect, test } from "@playwright/test";

const customer = { id: "customer-e2e-1", name: "Test Customer", email: "customer@example.test" };
const workshops = [{ id: "workshop-e2e-1", name: "Demo Workshop", slug: "demo-workshop" }];

test("customer can register, verify email, and submit a service request", async ({ page }) => {
  await page.route("**/api/customer/auth/me", route =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ success: false }) }),
  );
  await page.route("**/api/customer/auth/register", route =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { email: customer.email, verificationEmailSent: true } }),
    }),
  );
  await page.route("**/api/customer/auth/verify-email", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: customer }) }),
  );
  await page.route("**/api/public/workshops", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: workshops }) }),
  );
  await page.route("**/api/customer/service-requests", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [] }) }),
  );
  await page.route("**/api/customer/workshops/*/service-requests", route =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { id: "request-e2e-1" } }),
    }),
  );

  await page.goto("/customer");
  await page.getByRole("button", { name: "New to WorkshopOS? Create an account" }).click();
  await page.getByLabel("Full name").fill(customer.name);
  await page.getByLabel("Email address").fill(customer.email);
  await page.getByLabel("Password").fill("SecureTestPassword123!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Verify your email." })).toBeVisible();
  await page.getByLabel("6-digit verification code").fill("123456");
  await page.getByRole("button", { name: "Verify email" }).click();

  await expect(page.getByRole("heading", { name: "Welcome, Test." })).toBeVisible();
  await page.getByRole("button", { name: /Request a service/ }).click();
  await page.getByLabel("Workshop").selectOption("workshop-e2e-1");
  await page.getByLabel("Request title").fill("Brake inspection");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("status")).toContainText("Your service request has been submitted.");
});

test("customer sign-in displays API authentication errors accessibly", async ({ page }) => {
  await page.route("**/api/customer/auth/me", route =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ success: false }) }),
  );
  await page.route("**/api/customer/auth/login", route =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ success: false, message: "Invalid email or password." }),
    }),
  );

  await page.goto("/customer");
  await page.getByLabel("Email address").fill("customer@example.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid email or password.");
});
