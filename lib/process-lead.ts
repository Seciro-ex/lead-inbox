import "server-only";
import { assessLead } from "./ai";
import { db, LEAD_COLUMNS } from "./db";
import type { Lead } from "./leads";
import { notifyNewLead } from "./telegram";

export async function scoreLead(lead: Lead): Promise<Lead> {
  const { score, reason, opener } = await assessLead(lead);
  const { data, error } = await db()
    .from("leads")
    .update({ score, score_reason: reason, opener })
    .eq("id", lead.id)
    .select(LEAD_COLUMNS)
    .single<Lead>();
  if (error) throw new Error(error.message);
  return data;
}

const RETRY_DELAY_MS = 15_000;

async function tryScore(lead: Lead) {
  try {
    return await scoreLead(lead);
  } catch (error) {
    console.error("Scoring failed for lead", lead.id, error instanceof Error ? error.message : error);
    return null;
  }
}

async function tryNotify(lead: Lead) {
  try {
    await notifyNewLead(lead);
    await db().from("leads").update({ notified_at: new Date().toISOString() }).eq("id", lead.id);
  } catch (error) {
    console.error("Notification failed for lead", lead.id, error instanceof Error ? error.message : error);
  }
}

/** Runs after the visitor already got a response. A failed AI call never blocks the notification. */
export async function processNewLead(lead: Lead) {
  const scored = await tryScore(lead);
  await tryNotify(scored ?? lead);
  if (scored) return;

  // The salesperson already has the lead; try once more and send the verdict when it arrives.
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  const retried = await tryScore(lead);
  if (retried) await tryNotify(retried);
}
