import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "./env";

export const SESSION_COOKIE = "li_session";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

// The PIN is part of the signing key, so changing it signs everyone out.
const sign = (value: string) =>
  createHmac("sha256", `${env("SESSION_SECRET")}:${env("INBOX_PIN")}`).update(value).digest("hex");

function safeEqual(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export const isCorrectPin = (pin: string) => safeEqual(pin, env("INBOX_PIN"));

export function createSession() {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return {
    value: `${expires}.${sign(expires)}`,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_SECONDS,
      path: "/",
    },
  };
}

export async function isAuthed() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || Number(expires) * 1000 < Date.now()) return false;
  return safeEqual(signature, sign(expires));
}
