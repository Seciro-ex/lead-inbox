import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, isAuthed, isCorrectPin, SESSION_COOKIE } from "@/lib/auth";

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "li_session" && jar.value ? { name, value: jar.value } : undefined),
  }),
}));

beforeEach(() => {
  vi.stubEnv("INBOX_PIN", "123456");
  vi.stubEnv("SESSION_SECRET", "test-secret");
  jar.value = undefined;
});
afterEach(() => vi.useRealTimers());

describe("PIN", () => {
  it("accepts the right PIN", () => {
    expect(isCorrectPin("123456")).toBe(true);
  });
  it.each(["", "12345", "1234567", "654321", " 123456"])("rejects %j", (pin) => {
    expect(isCorrectPin(pin)).toBe(false);
  });
});

describe("session", () => {
  it("is a signed cookie that nobody can read from JavaScript", () => {
    const { options } = createSession();
    expect(SESSION_COOKIE).toBe("li_session");
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 24 * 60 * 60 });
  });

  it("lets a visitor in who holds a fresh session", async () => {
    jar.value = createSession().value;
    expect(await isAuthed()).toBe(true);
  });

  it("keeps people out when there is no cookie", async () => {
    expect(await isAuthed()).toBe(false);
  });

  it.each(["garbage", ".", "123.", ".abc", "9999999999.not-the-signature"])("rejects the forged cookie %j", async (value) => {
    jar.value = value;
    expect(await isAuthed()).toBe(false);
  });

  it("rejects a cookie whose expiry was changed", async () => {
    const [expires, signature] = createSession().value.split(".");
    jar.value = `${Number(expires) + 1_000_000}.${signature}`;
    expect(await isAuthed()).toBe(false);
  });

  it("expires after 7 days", async () => {
    vi.useFakeTimers();
    jar.value = createSession().value;
    vi.advanceTimersByTime(6 * 24 * 60 * 60 * 1000);
    expect(await isAuthed()).toBe(true);
    vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000);
    expect(await isAuthed()).toBe(false);
  });

  it("signs everybody out when the PIN changes", async () => {
    jar.value = createSession().value;
    vi.stubEnv("INBOX_PIN", "999999");
    expect(await isAuthed()).toBe(false);
  });

  it("is not valid with a different secret", async () => {
    jar.value = createSession().value;
    vi.stubEnv("SESSION_SECRET", "another-secret");
    expect(await isAuthed()).toBe(false);
  });
});
