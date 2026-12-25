import { expect, test, type Page } from "@playwright/test";

const customer = { id: "customer-e2e-1", name: "Test Customer", email: "customer@example.test" };
const workshops = [{ id: "workshop-e2e-1", name: "Demo Workshop", slug: "demo-workshop" }];

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
}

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
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "New to WorkshopOS? Create an account" }).click();
  await page.getByLabel("Full name").fill(customer.name);
  await page.getByLabel("Email address").fill(customer.email);
  await page.getByLabel("Password").fill("SecureTestPassword123!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Verify your email." })).toBeVisible();
  await page.getByLabel("6-digit verification code").fill("123456");
  await page.getByRole("button", { name: "Verify email" }).click();

  await expect(page.getByRole("heading", { name: "Welcome, Test." })).toBeVisible();
  await expectNoHorizontalOverflow(page);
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
  await expectNoHorizontalOverflow(page);
  await page.getByLabel("Email address").fill("customer@example.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid email or password.");
});


test("workshop owner can accept a customer request and create a work order", async ({ page }) => {
  let requestStatus: "PENDING" | "ACCEPTED" = "PENDING";
  const request = {
    id: "request-e2e-2",
    title: "Brake inspection",
    description: "Inspect braking system and report required repairs.",
    status: requestStatus,
    createdAt: "2026-12-25T10:00:00.000Z",
    customer: { id: customer.id, name: customer.name, email: customer.email, phone: "08000000000" },
    preferredTechnician: null,
    workOrder: requestStatus === "ACCEPTED" ? { id: "work-order-e2e-2", status: "OPEN", assignedToId: null } : null,
  };

  await page.route("**/api/auth/me", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { id: "owner-e2e-1", name: "Workshop Owner", email: "owner@example.test" } }) }),
  );
  await page.route("**/api/workshops", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: [{ id: "workshop-e2e-1", name: "Demo Workshop", slug: "demo-workshop", ownerId: "owner-e2e-1", members: [{ role: "OWNER" }] }] }),
    }),
  );
  await page.route("**/api/workshops/workshop-e2e-1/dashboard", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { role: "OWNER", workOrders: { total: 0, overdue: 0, byStatus: [] }, tasks: { total: 0, byStatus: [] } } }) }),
  );
  await page.route("**/api/workshops/workshop-e2e-1/work-orders", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [] }) }),
  );
  await page.route("**/api/workshops/workshop-e2e-1/service-requests", route => {
    const current = { ...request, status: requestStatus, workOrder: requestStatus === "ACCEPTED" ? { id: "work-order-e2e-2", status: "OPEN", assignedToId: null } : null };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [current] }) });
  });
  await page.route("**/api/workshops/workshop-e2e-1/service-requests/request-e2e-2/review", async route => {
    requestStatus = "ACCEPTED";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { serviceRequestId: "request-e2e-2", status: "ACCEPTED", workOrder: { id: "work-order-e2e-2" } } }),
    });
  });

  await page.goto("/app/service-requests");
  await expect(page.getByRole("heading", { name: "Service requests" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect(page.getByText("Brake inspection")).toBeVisible();
  await page.getByRole("button", { name: "Accept & create work order" }).click();

  await expect(page.getByRole("status")).toContainText("Request accepted and a work order was created.");
  await expect(page.getByText("Work order: OPEN")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
