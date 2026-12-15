import { expect, test, type Page } from "@playwright/test";
import { PIN } from "./constants";
import { lead, logIn, mockBackend, sampleLeads, type Backend } from "./fixtures";

const articles = (page: Page) => page.getByRole("article");
const names = (page: Page) => articles(page).evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
const tab = (page: Page, name: string | RegExp) => page.getByRole("tab", { name });
const chip = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const card = (page: Page, name: string) => page.getByRole("article", { name });

test.describe("PIN gate", () => {
  test.beforeEach(async ({ page }) => {
    await mockBackend(page);
    await page.goto("/inbox");
  });

  test("asks for the PIN and shows no leads", async ({ page }) => {
    await expect(page.getByLabel("PIN kods")).toBeVisible();
    await expect(articles(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Atvērt" })).toBeDisabled();
  });

  test("a wrong PIN is refused with a message", async ({ page }) => {
    await page.getByLabel("PIN kods").fill("000000");
    await page.getByRole("button", { name: "Atvērt" }).click();
    await expect(page.getByText("Nepareizs PIN")).toBeVisible();
    await expect(articles(page)).toHaveCount(0);
  });

  test("the right PIN opens the inbox", async ({ page }) => {
    await page.getByLabel("PIN kods").fill(PIN);
    await page.getByRole("button", { name: "Atvērt" }).click();
    await expect(articles(page)).toHaveCount(6);
    await expect(page.getByLabel("PIN kods")).toHaveCount(0);
  });
});

test.describe("inbox", () => {
  let backend: Backend;

  test.beforeEach(async ({ page, context }) => {
    await logIn(context);
    backend = await mockBackend(page);
    await page.goto("/inbox");
    await expect(articles(page).first()).toBeVisible();
  });

  test("shows the newest lead on top", async ({ page }) => {
    expect(await names(page)).toEqual([
      "Jānis Bērziņš",
      "Anna Kalniņa",
      "Mārtiņš Ozols",
      "Līga Liepiņa",
      "Edgars Krūmiņš",
      "Kristīne Vītola",
    ]);
  });

  test("does not overflow sideways on this screen", async ({ page }) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("counts the leads that wait for a call, in the tab title too", async ({ page }) => {
    await expect(page.getByText("Gaida zvanu").locator("xpath=..")).toHaveText(/^3\s*Gaida zvanu$/);
    await expect(page.getByText("Karsti gaida").locator("xpath=..")).toHaveText(/^2\s*Karsti gaida$/);
    await expect(page).toHaveTitle("(3) Lead Inbox");
  });

  test("a card shows the rating, how long the lead has waited, the AI reason and the opener", async ({ page }) => {
    const janis = card(page, "Jānis Bērziņš");
    await expect(janis.getByText("Karsts", { exact: true })).toBeVisible();
    await expect(janis.getByText(/^Gaida [23] min$/)).toBeVisible();
    await expect(janis.getByText("Liels apgrozījums un konkrēts mērķis.")).toBeVisible();
    await expect(janis.getByText("Ar ko sākt sarunu")).toBeVisible();
    await expect(janis.getByText("Labdien, Jāni! Kurš tirgus Jums ir svarīgāks?")).toBeVisible();
    await expect(janis.getByText("+371 20000001")).toBeVisible();
    await expect(janis.getByText("janis@example.com")).toBeVisible();
  });

  test("the waiting timer changes colour as the lead gets older", async ({ page }) => {
    const colour = (name: string) =>
      card(page, name).getByText(/^Gaida/).evaluate((node) => getComputedStyle(node.closest(".MuiChip-root")!).color);
    const [fresh, middle, old] = [await colour("Jānis Bērziņš"), await colour("Anna Kalniņa"), await colour("Mārtiņš Ozols")];
    expect(new Set([fresh, middle, old]).size).toBe(3);
  });

  test("a lead that was called shows how quickly it was reached", async ({ page }) => {
    await expect(card(page, "Līga Liepiņa").getByText("Piezvanīts pēc 6 min")).toBeVisible();
  });

  test("has a call button, a WhatsApp link and an e-mail link on every lead", async ({ page }) => {
    const janis = card(page, "Jānis Bērziņš");
    await expect(janis.getByRole("link", { name: "Zvanīt" })).toHaveAttribute("href", "tel:+37120000001");
    await expect(janis.getByRole("link", { name: "Rakstīt WhatsApp" })).toHaveAttribute("href", "https://wa.me/37120000001");
    await expect(janis.getByRole("link", { name: "Rakstīt e-pastu" })).toHaveAttribute("href", "mailto:janis@example.com");
  });

  test.describe("filters", () => {
    test("shows how many leads each status has", async ({ page }) => {
      for (const label of ["Visi (6)", "Jauns (3)", "Piezvanīts (1)", "Tikšanās norunāta (1)", "Nav aktuāls (1)"]) {
        await expect(tab(page, label)).toBeVisible();
      }
    });

    test("filters by status and shows all again", async ({ page }) => {
      await tab(page, /^Piezvanīts/).click();
      expect(await names(page)).toEqual(["Līga Liepiņa"]);
      await tab(page, /^Jauns/).click();
      expect(await names(page)).toEqual(["Jānis Bērziņš", "Anna Kalniņa", "Mārtiņš Ozols"]);
      await tab(page, /^Visi/).click();
      await expect(articles(page)).toHaveCount(6);
    });

    test("filters by rating and updates the other counters", async ({ page }) => {
      await chip(page, "Karsts (3)").click();
      expect(await names(page)).toEqual(["Jānis Bērziņš", "Mārtiņš Ozols", "Līga Liepiņa"]);
      await expect(tab(page, "Visi (3)")).toBeVisible();
      await expect(tab(page, "Jauns (2)")).toBeVisible();
      await chip(page, "Karsts (3)").click();
      await expect(articles(page)).toHaveCount(6);
    });

    test("combines the rating and the status", async ({ page }) => {
      await chip(page, /^Karsts/).click();
      await tab(page, /^Jauns/).click();
      expect(await names(page)).toEqual(["Jānis Bērziņš", "Mārtiņš Ozols"]);
    });

    test("searches by name, company, e-mail and phone", async ({ page }) => {
      const search = page.getByLabel("Meklēt");
      await search.fill("ozol");
      expect(await names(page)).toEqual(["Mārtiņš Ozols"]);
      await search.fill("klīnika");
      expect(await names(page)).toEqual(["Līga Liepiņa"]);
      await search.fill("edgars@example");
      expect(await names(page)).toEqual(["Edgars Krūmiņš"]);
      await search.fill("+371 2000 0002");
      expect(await names(page)).toEqual(["Anna Kalniņa"]);
      await search.fill("20000006");
      expect(await names(page)).toEqual(["Kristīne Vītola"]);
    });

    test("says so when nothing matches and clears everything with one click", async ({ page }) => {
      await page.getByLabel("Meklēt").fill("neviens tāds");
      await expect(page.getByText("Šiem filtriem neviens līds neatbilst.")).toBeVisible();
      await page.getByRole("button", { name: "Notīrīt filtrus" }).click();
      await expect(articles(page)).toHaveCount(6);
      await expect(page.getByLabel("Meklēt")).toHaveValue("");
    });
  });

  test.describe("status", () => {
    test("is changed from the card and saved", async ({ page }) => {
      const janis = card(page, "Jānis Bērziņš");
      await janis.getByLabel("Statuss: Jānis Bērziņš").selectOption("called");

      await expect(page.getByText("Statuss saglabāts: Piezvanīts")).toBeVisible();
      await expect(janis.getByText(/^Piezvanīts pēc \d+ min$/)).toBeVisible();
      await expect(tab(page, "Jauns (2)")).toBeVisible();
      await expect(tab(page, "Piezvanīts (2)")).toBeVisible();
      expect(backend.patches).toEqual([{ id: backend.leads[0].id, status: "called" }]);
    });

    test("has all four statuses from the task", async ({ page }) => {
      const options = await card(page, "Jānis Bērziņš").getByLabel("Statuss: Jānis Bērziņš").locator("option").allTextContents();
      expect(options).toEqual(["Jauns", "Piezvanīts", "Tikšanās norunāta", "Nav aktuāls"]);
    });

    test("goes back to the old value and tells the user when saving fails", async ({ page }) => {
      backend.failPatch = true;
      const select = card(page, "Jānis Bērziņš").getByLabel("Statuss: Jānis Bērziņš");
      await select.selectOption("meeting");

      await expect(page.getByText("Statusu neizdevās saglabāt. Mēģini vēlreiz.")).toBeVisible();
      // Checked at once, without waiting: the list also refreshes itself every 4 seconds,
      // which would hide a missing rollback.
      expect(await select.inputValue()).toBe("new");
      expect(await tab(page, /^Jauns/).textContent()).toBe("Jauns (3)");
    });
  });

  test("copies the conversation opener", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium only");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await card(page, "Jānis Bērziņš").getByRole("button", { name: "Kopēt teikumu" }).click();
    await expect(page.getByText("Nokopēts")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Labdien, Jāni! Kurš tirgus Jums ir svarīgāks?");
  });

  test("the Zvanīt button explains on a computer and dials on a phone", async ({ page, isMobile }) => {
    // Record whether the app cancelled the click, then cancel it so the test never leaves the page.
    await page.evaluate(() => {
      document.addEventListener("click", (event) => {
        (window as unknown as { cancelled: boolean }).cancelled = event.defaultPrevented;
        event.preventDefault();
      });
    });
    await card(page, "Jānis Bērziņš").getByRole("link", { name: "Zvanīt" }).click();
    const cancelled = await page.evaluate(() => (window as unknown as { cancelled: boolean }).cancelled);

    const dialog = page.getByRole("dialog");
    if (isMobile) {
      expect(cancelled).toBe(false);
      await expect(dialog).toHaveCount(0);
    } else {
      expect(cancelled).toBe(true);
      await expect(dialog.getByText("Zvanīt var tikai no telefona")).toBeVisible();
      await expect(dialog.getByText("+371 20000001")).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Kopēt numuru" })).toBeVisible();
      await dialog.getByRole("button", { name: "Aizvērt" }).click();
      await expect(dialog).toHaveCount(0);
    }
  });

  test("a new lead appears by itself, with a notice and an updated counter", async ({ page }) => {
    backend.leads.push(
      lead({ name: "Ilze Zariņa", company: "SIA Ilze", phone: "+371 20000007", email: "ilze@example.com", minutesAgo: 0 }),
    );
    await expect(page.getByText("Jauns līds: Ilze Zariņa")).toBeVisible({ timeout: 10_000 });
    await expect(articles(page)).toHaveCount(7);
    expect((await names(page))[0]).toBe("Ilze Zariņa");
    await expect(page).toHaveTitle("(4) Lead Inbox");
  });

  test("goes back to the PIN screen after logging out", async ({ page }) => {
    await page.getByRole("button", { name: "Iziet" }).click();
    await expect(page.getByLabel("PIN kods")).toBeVisible();
    expect(backend.logouts).toBe(1);
  });

  test("the filter bar does not jerk while it is scrolled", async ({ page, isMobile }) => {
    test.skip(!isMobile, "only phones scroll the filters");
    const scroller = page.locator(".MuiTabs-scroller");
    await expect(page.locator(".MuiTabs-scrollButtons")).toHaveCount(0);

    const box = () => scroller.evaluate((node) => ({ width: node.clientWidth, left: Math.round(node.getBoundingClientRect().left) }));
    const before = await box();
    for (const position of [4, 60, 9999]) {
      await scroller.evaluate((node, value) => (node.scrollLeft = value), position);
      await page.waitForTimeout(300);
      expect(await box()).toEqual(before);
    }

    // A refresh of the list must not throw the bar back to the start either.
    await scroller.evaluate((node) => (node.scrollLeft = 80));
    await page.waitForTimeout(5000);
    expect(await scroller.evaluate((node) => node.scrollLeft)).toBe(80);
  });

  test.describe("list and grid", () => {
    test("is a choice on a computer, and the choice is remembered", async ({ page, isMobile }) => {
      test.skip(isMobile, "only on a computer");
      const [first, second] = [card(page, "Jānis Bērziņš"), card(page, "Anna Kalniņa")];
      const top = async (locator: typeof first) => (await locator.boundingBox())!.y;

      expect(await top(first)).toBeLessThan(await top(second));
      await page.getByRole("button", { name: "Režģis" }).click();
      expect(await top(first)).toBeCloseTo(await top(second), 0);

      await page.reload();
      await expect(articles(page).first()).toBeVisible();
      expect(await top(first)).toBeCloseTo(await top(second), 0);
      expect(await page.evaluate(() => localStorage.getItem("inbox-view"))).toBe("grid");

      await page.getByRole("button", { name: "Saraksts" }).click();
      expect(await top(first)).toBeLessThan(await top(second));
    });

    test("is not offered on a phone, which always shows one column", async ({ page, isMobile }) => {
      test.skip(!isMobile, "only on a phone");
      await expect(page.getByRole("group", { name: "Līdu attēlojums" })).toBeHidden();
      const [first, second] = [card(page, "Jānis Bērziņš"), card(page, "Anna Kalniņa")];
      expect((await first.boundingBox())!.y).toBeLessThan((await second.boundingBox())!.y);
    });
  });
});

test.describe("inbox with special data", () => {
  test.beforeEach(async ({ context }) => {
    await logIn(context);
  });

  test("shows a friendly message when there are no leads yet", async ({ page }) => {
    await mockBackend(page, []);
    await page.goto("/inbox");
    await expect(page.getByText("Vēl nav līdu. Jauns pieteikums parādīsies šeit pats.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Notīrīt filtrus" })).toHaveCount(0);
  });

  test("warns when the list cannot be loaded", async ({ page }) => {
    await page.route("**/api/leads", (route) => route.fulfill({ status: 500, json: { error: "x" } }));
    await page.goto("/inbox");
    await expect(page.getByText("Nav savienojuma. Mēģinām vēlreiz.")).toBeVisible();
  });

  test("returns to the PIN screen when the session has ended", async ({ page, context }) => {
    await mockBackend(page);
    await page.route("**/api/leads", async (route) => {
      await context.clearCookies();
      return route.fulfill({ status: 401, json: { error: "Nav piekļuves" } });
    });
    await page.goto("/inbox");
    await expect(page.getByLabel("PIN kods")).toBeVisible();
  });

  test("a lead the AI has not rated yet shows that the AI is working", async ({ page }) => {
    await mockBackend(page, [lead({ name: "Tikko Ienācis", score: null, score_reason: null, opener: null, minutesAgo: 0 })]);
    await page.goto("/inbox");
    await expect(card(page, "Tikko Ienācis").getByText("AI vērtē…")).toBeVisible();
  });

  test("a lead that stayed without a rating is sent to the AI again by itself", async ({ page }) => {
    const backend = await mockBackend(page, [
      lead({ name: "Bez Vērtējuma", score: null, score_reason: null, opener: null, minutesAgo: 10 }),
    ]);
    await page.goto("/inbox");
    await expect.poll(() => backend.rescores.length).toBe(1);
    await expect(card(page, "Bez Vērtējuma").getByText("Silts", { exact: true })).toBeVisible();
    await expect(card(page, "Bez Vērtējuma").getByText("Labdien! Pastāstiet vairāk.")).toBeVisible();
  });

  test("the rating can be requested by hand when the automatic try did not help", async ({ page }) => {
    const backend = await mockBackend(page, [
      lead({ name: "Bez Vērtējuma", score: null, score_reason: null, opener: null, minutesAgo: 10 }),
    ]);
    // The first (automatic) answer is an error.
    let failures = 1;
    await page.route("**/api/leads/*", (route) => {
      if (route.request().method() === "POST" && failures-- > 0) {
        return route.fulfill({ status: 502, json: { error: "AI šobrīd neatbild. Mēģini pēc brīža." } });
      }
      return route.fallback();
    });
    await page.goto("/inbox");
    await page.getByRole("button", { name: "Novērtēt ar AI" }).click();
    await expect(card(page, "Bez Vērtējuma").getByText("Silts", { exact: true })).toBeVisible();
    expect(backend.rescores.length).toBeGreaterThanOrEqual(1);
  });

  test("a long goal can be expanded and collapsed", async ({ page }) => {
    const goal = "Vēlos vairāk klientu. ".repeat(30).trim();
    await mockBackend(page, [lead({ goal })]);
    await page.goto("/inbox");
    const janis = card(page, "Jānis Bērziņš");
    await expect(janis.getByRole("button", { name: "Rādīt visu" })).toBeVisible();
    await expect(janis.getByText(goal, { exact: true })).toHaveCount(0);
    await janis.getByRole("button", { name: "Rādīt visu" }).click();
    await expect(janis.getByText(goal, { exact: true })).toBeVisible();
    await janis.getByRole("button", { name: "Rādīt mazāk" }).click();
    await expect(janis.getByText(goal, { exact: true })).toHaveCount(0);
  });

  test("long names and e-mail addresses stay inside the card", async ({ page }) => {
    await mockBackend(page, [
      lead({ name: "Ļoti Garš Vārds Un Uzvārds Kas Neietilpst Vienā Rindā Nekādi", email: `${"a".repeat(70)}@example.com`, company: "SIA ".concat("Garš ".repeat(20)) }),
    ]);
    await page.goto("/inbox");
    await expect(articles(page)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("the sample data covers every status", async () => {
    expect(new Set(sampleLeads().map((item) => item.status))).toEqual(new Set(["new", "called", "meeting", "irrelevant"]));
  });
});
