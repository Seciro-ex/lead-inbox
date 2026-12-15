import { expect, test } from "@playwright/test";

test("the public form page is served with protective headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["referrer-policy"]).toBeTruthy();
});

test("the inbox is kept out of search engines", async ({ page }) => {
  await page.goto("/inbox");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the lead list is closed without the PIN", async ({ request }) => {
  const response = await request.get("/api/leads");
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: "Nav piekļuves" });
});

test("a lead cannot be changed or re-rated without the PIN", async ({ request }) => {
  const id = "00000000-0000-4000-8000-000000000001";
  expect((await request.patch(`/api/leads/${id}`, { data: { status: "called" } })).status()).toBe(401);
  expect((await request.post(`/api/leads/${id}`)).status()).toBe(401);
});

test("a forged session cookie does not open the inbox", async ({ page, context }) => {
  await context.addCookies([{ name: "li_session", value: "9999999999.forged", domain: "localhost", path: "/" }]);
  await page.goto("/inbox");
  await expect(page.getByLabel("PIN kods")).toBeVisible();
  expect((await context.request.get("/api/leads")).status()).toBe(401);
});

test("the form endpoint rejects an incomplete application without touching the database", async ({ request }) => {
  const response = await request.post("/api/leads", { data: { name: "J" } });
  expect(response.status()).toBe(422);
  expect(Object.keys((await response.json()).fields)).toEqual(expect.arrayContaining(["name", "phone", "email"]));
});

test("an unknown address shows the not found page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
});

test("the sign-in endpoint refuses a wrong PIN", async ({ request }) => {
  // The test server has no database, so the attempt check fails closed instead of letting anyone in.
  const response = await request.post("/api/auth", { data: { pin: "000000" } });
  expect([401, 500]).toContain(response.status());
  expect(response.headers()["set-cookie"]).toBeUndefined();
});
