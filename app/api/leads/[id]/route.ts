import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthed } from "@/lib/auth";
import { db, LEAD_COLUMNS } from "@/lib/db";
import { STATUSES, type Lead, type Status } from "@/lib/leads";
import { scoreLead } from "@/lib/process-lead";

export const maxDuration = 60;

const patchSchema = z.object({ status: z.enum(Object.keys(STATUSES) as [Status, ...Status[]]) });

type Context = { params: Promise<{ id: string }> };

async function findLead(context: Context) {
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) return null;
  const { data } = await db().from("leads").select(LEAD_COLUMNS).eq("id", id.data).maybeSingle<Lead>();
  return data;
}

export async function PATCH(request: Request, context: Context) {
  if (!(await isAuthed())) return NextResponse.json({ error: "Nav piekļuves" }, { status: 401 });

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  const lead = parsed.success ? await findLead(context) : null;
  if (!parsed.success || !lead) return NextResponse.json({ error: "Nederīgs pieprasījums" }, { status: 400 });

  const { status } = parsed.data;
  // Remember the first time the lead was actually reached, to show the response time.
  const reached = status === "called" || status === "meeting";
  const contacted_at = status === "new" ? null : (lead.contacted_at ?? (reached ? new Date().toISOString() : null));

  const { data, error } = await db()
    .from("leads")
    .update({ status, contacted_at })
    .eq("id", lead.id)
    .select(LEAD_COLUMNS)
    .single<Lead>();
  if (error) return NextResponse.json({ error: "Neizdevās saglabāt" }, { status: 500 });
  return NextResponse.json({ lead: data });
}

/** Ask the AI again, for a lead that has no assessment yet. */
export async function POST(_request: Request, context: Context) {
  if (!(await isAuthed())) return NextResponse.json({ error: "Nav piekļuves" }, { status: 401 });

  const lead = await findLead(context);
  if (!lead) return NextResponse.json({ error: "Līds nav atrasts" }, { status: 404 });
  try {
    return NextResponse.json({ lead: await scoreLead(lead) });
  } catch {
    return NextResponse.json({ error: "AI šobrīd neatbild. Mēģini pēc brīža." }, { status: 502 });
  }
}
