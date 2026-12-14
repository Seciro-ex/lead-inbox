import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Called once a day by Vercel Cron so the free database is not paused for inactivity.
export async function GET() {
  const { error } = await db().from("leads").select("id", { head: true }).limit(1);
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200, headers: { "cache-control": "no-store" } });
}
