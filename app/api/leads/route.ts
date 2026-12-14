import { after, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthed } from "@/lib/auth";
import { db, LEAD_COLUMNS } from "@/lib/db";
import type { Lead } from "@/lib/leads";
import { processNewLead } from "@/lib/process-lead";
import { leadSchema } from "@/lib/validation";

export const maxDuration = 120;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Nederīgs pieprasījums" }, { status: 400 });

  // Honeypot: people never see this field, bots fill it in.
  if (body.website) return NextResponse.json({ ok: true }, { status: 201 });

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ fields: z.flattenError(parsed.error).fieldErrors }, { status: 422 });
  }

  const { data, error } = await db().from("leads").insert(parsed.data).select(LEAD_COLUMNS).single<Lead>();
  if (error) {
    console.error("Insert failed:", error.message);
    return NextResponse.json({ error: "Neizdevās saglabāt. Mēģini vēlreiz." }, { status: 500 });
  }

  after(() => processNewLead(data));
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function GET() {
  if (!(await isAuthed())) return NextResponse.json({ error: "Nav piekļuves" }, { status: 401 });

  const { data, error } = await db()
    .from("leads")
    .select(LEAD_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("List failed:", error.message);
    return NextResponse.json({ error: "Neizdevās ielādēt" }, { status: 500 });
  }
  return NextResponse.json({ leads: data }, { headers: { "cache-control": "no-store" } });
}
