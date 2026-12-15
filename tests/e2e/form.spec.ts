import { expect, test, type Page } from "@playwright/test";

const labels = ["Vārds", "Telefons", "E-pasts", "Uzņēmums", "Nozare", "Mēneša apgrozījums", "Ko vēlies sasniegt?"];

async function fillForm(page: Page, overrides: Record<string, string> = {}) {
  const values = {
    "Vārds": "  Jānis Bērziņš ",
    "Telefons": "+371 20000001",
    "E-pasts": "janis@example.com",
    "Uzņēmums": "SIA Baltijas Mēbeles",
    "Ko vēlies sasniegt?": "Līdz pavasarim 40 jauni pieprasījumi mēnesī.",
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel("Nozare", { exact: true }).selectOption("Ražošana");
  await page.getByLabel("Mēneša apgrozījums", { exact: true }).selectOption("5 000 – 20 000 €");
}

const submit = (page: Page) => page.getByRole("button", { name: "Nosūtīt pieteikumu" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("shows the headline, every field from the task and the send button", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vairāk klientu tavam uzņēmumam");
  for (const label of labels) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  await expect(submit(page)).toBeEnabled();
});

test("offers the industries and revenue ranges as lists", async ({ page }) => {
  await expect(page.getByLabel("Nozare", { exact: true }).locator("option")).toHaveCount(14);
  await expect(page.getByLabel("Mēneša apgrozījums", { exact: true }).locator("option")).toHaveCount(6);
});

test("does not overflow sideways on this screen", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("an empty form shows what is missing, goes to the first problem and sends nothing", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/leads", (route) => {
    requests++;
    return route.fulfill({ status: 201, json: { ok: true } });
  });

  await submit(page).click();

  for (const message of [
    "Ieraksti savu vārdu",
    "Ieraksti telefona numuru",
    "Pārbaudi e-pasta adresi",
    "Ieraksti uzņēmuma nosaukumu",
    "Izvēlies nozari",
    "Izvēlies apgrozījumu",
    "Pastāsti, ko vēlies sasniegt",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  await expect(page.getByLabel("Vārds", { exact: true })).toBeFocused();
  expect(requests).toBe(0);
});

test("a message disappears as soon as the field is corrected", async ({ page }) => {
  await submit(page).click();
  await expect(page.getByText("Ieraksti savu vārdu")).toBeVisible();
  await page.getByLabel("Vārds", { exact: true }).fill("Jānis");
  await expect(page.getByText("Ieraksti savu vārdu")).toBeHidden();
});

test("a short phone number is explained", async ({ page }) => {
  await fillForm(page, { "Telefons": "1234567" });
  await submit(page).click();
  await expect(page.getByText("Numurā jābūt vismaz 8 cipariem")).toBeVisible();
});

test("a wrong e-mail address is explained", async ({ page }) => {
  await fillForm(page, { "E-pasts": "janis@" });
  await submit(page).click();
  await expect(page.getByText("Pārbaudi e-pasta adresi")).toBeVisible();
});

test("a complete application is sent and confirmed", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/leads", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { ok: true } });
  });

  await fillForm(page);
  await submit(page).click();

  await expect(page.getByRole("heading", { name: "Pieteikums saņemts" })).toBeVisible();
  await expect(page.getByText("Paldies, Jānis!")).toBeVisible();
  await expect(page.getByText("+371 20000001")).toBeVisible();
  expect(sent).toMatchObject({
    name: "Jānis Bērziņš",
    phone: "+371 20000001",
    email: "janis@example.com",
    company: "SIA Baltijas Mēbeles",
    industry: "Ražošana",
    revenue: "5 000 – 20 000 €",
    goal: "Līdz pavasarim 40 jauni pieprasījumi mēnesī.",
  });
});

test("the hidden spam-trap field is empty for a real person", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/leads", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { ok: true } });
  });
  await expect(page.locator("input[name=website]")).not.toBeInViewport();
  await fillForm(page);
  await submit(page).click();
  await expect(page.getByRole("heading", { name: "Pieteikums saņemts" })).toBeVisible();
  expect(sent).toMatchObject({ website: "" });
});

test("a local number is shown with the country code in the confirmation", async ({ page }) => {
  await page.route("**/api/leads", (route) => route.fulfill({ status: 201, json: { ok: true } }));
  await fillForm(page, { "Telefons": "20000001" });
  await submit(page).click();
  await expect(page.getByText("+371 20000001")).toBeVisible();
});

test("another application can be sent from the confirmation, with an empty form", async ({ page }) => {
  await page.route("**/api/leads", (route) => route.fulfill({ status: 201, json: { ok: true } }));
  await fillForm(page);
  await submit(page).click();
  await page.getByRole("button", { name: "Nosūtīt vēl vienu" }).click();
  await expect(page.getByLabel("Vārds", { exact: true })).toHaveValue("");
  await expect(submit(page)).toBeVisible();
});

test("a double click sends only one application", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/leads", async (route) => {
    requests++;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return route.fulfill({ status: 201, json: { ok: true } });
  });
  await fillForm(page);
  await submit(page).dblclick();
  await expect(page.getByRole("heading", { name: "Pieteikums saņemts" })).toBeVisible();
  expect(requests).toBe(1);
});

test("a server error is shown and the typed data is kept", async ({ page }) => {
  await page.route("**/api/leads", (route) =>
    route.fulfill({ status: 500, json: { error: "Neizdevās saglabāt. Mēģini vēlreiz." } }),
  );
  await fillForm(page);
  await submit(page).click();

  await expect(page.getByRole("alert").filter({ hasText: "Neizdevās saglabāt. Mēģini vēlreiz." })).toBeVisible();
  await expect(page.getByLabel("Uzņēmums", { exact: true })).toHaveValue("SIA Baltijas Mēbeles");
  await expect(page.getByRole("heading", { name: "Pieteikums saņemts" })).toBeHidden();
});

test("a lost connection is explained in plain words", async ({ page }) => {
  await page.route("**/api/leads", (route) => route.abort("failed"));
  await fillForm(page);
  await submit(page).click();
  await expect(page.getByText("Neizdevās nosūtīt. Pārbaudi internetu un mēģini vēlreiz.")).toBeVisible();
});

test("field errors from the server are shown next to the field", async ({ page }) => {
  await page.route("**/api/leads", (route) =>
    route.fulfill({ status: 422, json: { fields: { email: ["Pārbaudi e-pasta adresi"] } } }),
  );
  await fillForm(page);
  await submit(page).click();
  await expect(page.getByText("Pārbaudi e-pasta adresi")).toBeVisible();
  await expect(page.getByLabel("E-pasts", { exact: true })).toBeFocused();
});
