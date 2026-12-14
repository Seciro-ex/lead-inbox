import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | undefined;

/** Server-only client. The secret key bypasses RLS, so it never reaches the browser. */
export function db() {
  client ??= createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export const LEAD_COLUMNS =
  "id, created_at, name, phone, email, company, industry, revenue, goal, status, contacted_at, score, score_reason, opener";
