import type { Lead } from "@/lib/leads";

/** A valid lead as it comes out of the database. */
export function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    name: "Jānis Bērziņš",
    phone: "+371 20000001",
    email: "janis@example.com",
    company: "SIA Baltijas Mēbeles",
    industry: "Ražošana",
    revenue: "50 000 – 200 000 €",
    goal: "Līdz pavasarim 40 jauni B2B pieprasījumi mēnesī.",
    status: "new",
    contacted_at: null,
    score: null,
    score_reason: null,
    opener: null,
    ...overrides,
  };
}

/** What the public form sends. */
export const validInput = {
  name: "Jānis Bērziņš",
  phone: "+371 20000001",
  email: "janis@example.com",
  company: "SIA Baltijas Mēbeles",
  industry: "Ražošana",
  revenue: "5 000 – 20 000 €",
  goal: "Vairāk klientu no Lietuvas.",
};
