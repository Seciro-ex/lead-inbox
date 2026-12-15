import { createHmac } from "node:crypto";
import type { BrowserContext, Page } from "@playwright/test";
import type { Lead } from "../../lib/leads";
import { PIN, SECRET } from "./constants";

/** A session cookie the test server accepts, built the same way the app builds it. */
function sessionCookie() {
  const expires = String(Math.floor(Date.now() / 1000) + 3600);
  const signature = createHmac("sha256", `${SECRET}:${PIN}`).update(expires).digest("hex");
  return `${expires}.${signature}`;
}

export const logIn = (context: BrowserContext) =>
  context.addCookies([{ name: "li_session", value: sessionCookie(), domain: "localhost", path: "/" }]);

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export function lead(overrides: Partial<Lead> & { minutesAgo?: number } = {}): Lead {
  const { minutesAgo: age = 10, ...rest } = overrides;
  return {
    id: crypto.randomUUID(),
    created_at: minutesAgo(age),
    name: "Jānis Bērziņš",
    phone: "+371 20000001",
    email: "janis@example.com",
    company: "SIA Baltijas Mēbeles",
    industry: "Ražošana",
    revenue: "50 000 – 200 000 €",
    goal: "Līdz pavasarim 40 jauni B2B pieprasījumi mēnesī.",
    status: "new",
    contacted_at: null,
    score: "hot",
    score_reason: "Liels apgrozījums un konkrēts mērķis.",
    opener: "Labdien, Jāni! Kurš tirgus Jums ir svarīgāks?",
    ...rest,
  };
}

/** Six leads covering every status and rating, newest first like the real API returns them. */
export function sampleLeads(): Lead[] {
  return [
    lead({ name: "Jānis Bērziņš", company: "SIA Baltijas Mēbeles", phone: "+371 20000001", email: "janis@example.com", minutesAgo: 2 }),
    lead({
      name: "Anna Kalniņa", company: "Studija Anna", phone: "+371 20000002", email: "anna@example.com", minutesAgo: 17,
      score: "warm", score_reason: "Strādājošs uzņēmums, bet mērķis ir vispārīgs.", opener: "Labdien, Anna! Cik pierakstu vēlaties?",
      industry: "Skaistums un veselība", revenue: "5 000 – 20 000 €", goal: "Vairāk klientu darba dienās.",
    }),
    lead({ name: "Mārtiņš Ozols", company: "SIA Ozola Jumti", phone: "+371 20000003", email: "martins@example.com", minutesAgo: 44, industry: "Būvniecība un remonts" }),
    lead({
      name: "Līga Liepiņa", company: "SIA Liepas Klīnika", phone: "+371 20000004", email: "liga@example.com", minutesAgo: 95,
      status: "called", contacted_at: minutesAgo(89), industry: "Medicīna",
    }),
    lead({
      name: "Edgars Krūmiņš", company: "Krūmiņa auto", phone: "+371 20000005", email: "edgars@example.com", minutesAgo: 180,
      status: "irrelevant", score: "cold", score_reason: "Neliels apgrozījums un vispārīgs mērķis.", opener: "Labdien, Edgar! Ko vēlaties pārdot?",
      industry: "Auto", revenue: "Līdz 5 000 €", goal: "Gribu pārdot vairāk.",
    }),
    lead({
      name: "Kristīne Vītola", company: "Vītola Mācību centrs", phone: "+371 20000006", email: "kristine@example.com", minutesAgo: 260,
      status: "meeting", contacted_at: minutesAgo(250), score: "warm", industry: "Izglītība", revenue: "5 000 – 20 000 €",
    }),
  ];
}

export type Backend = {
  leads: Lead[];
  /** Status changes the inbox sent. */
  patches: { id: string; status: string }[];
  /** Leads the inbox asked the AI to rate again. */
  rescores: string[];
  logouts: number;
  /** Make status changes fail. */
  failPatch: boolean;
};

/** Replaces the app's API inside the browser, so nothing reaches a real database. */
export async function mockBackend(page: Page, leads: Lead[] = sampleLeads()): Promise<Backend> {
  const state: Backend = { leads: structuredClone(leads), patches: [], rescores: [], logouts: 0, failPatch: false };

  await page.route("**/api/leads", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const sorted = [...state.leads].sort((a, b) => b.created_at.localeCompare(a.created_at));
    await route.fulfill({ json: { leads: sorted } });
  });

  await page.route("**/api/leads/*", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop()!;
    const target = state.leads.find((item) => item.id === id);
    if (!target) return route.fulfill({ status: 404, json: { error: "Līds nav atrasts" } });

    if (route.request().method() === "PATCH") {
      const { status } = route.request().postDataJSON();
      state.patches.push({ id, status });
      if (state.failPatch) return route.fulfill({ status: 500, json: { error: "Neizdevās saglabāt" } });
      target.status = status;
      target.contacted_at = status === "new" ? null : (target.contacted_at ?? new Date().toISOString());
      return route.fulfill({ json: { lead: target } });
    }

    state.rescores.push(id);
    Object.assign(target, { score: "warm", score_reason: "Ticams pieteikums.", opener: "Labdien! Pastāstiet vairāk." });
    return route.fulfill({ json: { lead: target } });
  });

  await page.route("**/api/auth", async (route) => {
    if (route.request().method() === "DELETE") {
      state.logouts++;
      await page.context().clearCookies();
      return route.fulfill({ json: { ok: true } });
    }
    if (route.request().postDataJSON()?.pin !== PIN) return route.fulfill({ status: 401, json: { error: "Nepareizs PIN" } });
    await logIn(page.context());
    return route.fulfill({ json: { ok: true } });
  });

  return state;
}
