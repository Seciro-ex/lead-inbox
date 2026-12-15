import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, POST } from "@/app/api/auth/route";
import { FakeDb } from "../helpers/fake-db";

const mocks = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/lib/db", () => ({ db: () => mocks.db, LEAD_COLUMNS: "*" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const PIN = "123456";
let fake: FakeDb;

const login = (pin: unknown, ip = "203.0.113.7") =>
  POST(
    new Request("http://localhost/api/auth", {
      method: "POST",
      headers: { "x-real-ip": ip },
      body: JSON.stringify({ pin }),
    }),
  );
const attempts = (ip: string) => (fake.tables.login_attempts ?? []).filter((row) => row.ip === ip).length;

beforeEach(() => {
  vi.stubEnv("INBOX_PIN", PIN);
  vi.stubEnv("SESSION_SECRET", "test-secret");
  fake = new FakeDb();
  mocks.db = fake;
});

describe("POST /api/auth (PIN login)", () => {
  it("lets the right PIN in and sets a session cookie that scripts cannot read", async () => {
    const response = await login(PIN);
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("li_session=");
    expect(cookie).toMatch(/httponly/i);
    expect(cookie).toMatch(/samesite=lax/i);
    expect(cookie).toMatch(/max-age=604800/i);
  });

  it("refuses a wrong PIN with a clear message and no cookie", async () => {
    const response = await login("000000");
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe("Nepareizs PIN");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([undefined, null, "", 123456, ["123456"], { pin: PIN }])("refuses the PIN %j", async (pin) => {
    expect((await login(pin)).status).toBe(401);
  });

  it("refuses a request that is not JSON", async () => {
    const response = await POST(new Request("http://localhost/api/auth", { method: "POST", body: "oops" }));
    expect(response.status).toBe(401);
  });

  it("clears the failed attempts after a successful login", async () => {
    await login("000000");
    await login("111111");
    expect(attempts("203.0.113.7")).toBe(2);
    await login(PIN);
    expect(attempts("203.0.113.7")).toBe(0);
  });

  describe("guessing protection", () => {
    it("allows 5 attempts, then blocks even the right PIN for 15 minutes", async () => {
      for (let attempt = 1; attempt <= 5; attempt++) expect((await login("000000")).status).toBe(401);

      const blocked = await login(PIN);
      expect(blocked.status).toBe(429);
      expect((await blocked.json()).error).toBe("Pārāk daudz mēģinājumu. Pagaidi 15 minūtes.");
      expect(blocked.headers.get("set-cookie")).toBeNull();
    });

    it("does not block other visitors", async () => {
      for (let attempt = 1; attempt <= 6; attempt++) await login("000000", "198.51.100.1");
      expect((await login(PIN, "203.0.113.9")).status).toBe(200);
    });

    it("forgets old attempts after 15 minutes", async () => {
      const old = new Date(Date.now() - 16 * 60 * 1000).toISOString();
      fake.tables.login_attempts = Array.from({ length: 10 }, () => ({ id: crypto.randomUUID(), ip: "203.0.113.7", created_at: old }));
      expect((await login(PIN)).status).toBe(200);
    });

    it("blocks everybody when there are more than 100 attempts in total, so spreading guesses over many addresses does not help", async () => {
      const recent = new Date().toISOString();
      fake.tables.login_attempts = Array.from({ length: 101 }, (_, index) => ({
        id: crypto.randomUUID(),
        ip: `192.0.2.${index}`,
        created_at: recent,
      }));
      expect((await login(PIN, "203.0.113.50")).status).toBe(429);
    });

    it("answers 500 and does not log in when the attempts cannot be recorded", async () => {
      fake.failing.add("login_attempts");
      const response = await login(PIN);
      expect(response.status).toBe(500);
      expect(response.headers.get("set-cookie")).toBeNull();
    });
  });
});

describe("DELETE /api/auth (logout)", () => {
  it("removes the session cookie", async () => {
    const response = await DELETE();
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/li_session=;/);
  });
});
