import { NextResponse } from "next/server";
import { createSession, isCorrectPin, SESSION_COOKIE } from "@/lib/auth";
import { db } from "@/lib/db";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 5;
const MAX_TOTAL = 100;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const pin = typeof body?.pin === "string" ? body.pin : "";
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const since = new Date(Date.now() - WINDOW_MS).toISOString();

  // Record the attempt before counting, so parallel guesses cannot slip past the limit.
  const attempts = db().from("login_attempts");
  const { error } = await attempts.insert({ ip });
  const count = () =>
    db().from("login_attempts").select("id", { count: "exact", head: true }).gte("created_at", since);
  const [mine, total] = await Promise.all([count().eq("ip", ip), count()]);
  if (error || mine.error || total.error) {
    return NextResponse.json({ error: "Neizdevās pārbaudīt PIN. Mēģini vēlreiz." }, { status: 500 });
  }
  if ((mine.count ?? 0) > MAX_PER_IP || (total.count ?? 0) > MAX_TOTAL) {
    return NextResponse.json({ error: "Pārāk daudz mēģinājumu. Pagaidi 15 minūtes." }, { status: 429 });
  }
  if (!isCorrectPin(pin)) return NextResponse.json({ error: "Nepareizs PIN" }, { status: 401 });

  await db().from("login_attempts").delete().eq("ip", ip);
  const session = createSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, session.value, session.options);
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
