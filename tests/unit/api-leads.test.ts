import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/leads/route";
import { FakeDb } from "../helpers/fake-db";
import { makeLead, validInput } from "../helpers/lead";

const mocks = vi.hoisted(() => ({
  db: undefined as unknown,
  isAuthed: vi.fn(),
  processNewLead: vi.fn(),
  after: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: () => mocks.db, LEAD_COLUMNS: "*" }));
vi.mock("@/lib/auth", () => ({ isAuthed: mocks.isAuthed }));
vi.mock("@/lib/process-lead", () => ({ processNewLead: mocks.processNewLead }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: mocks.after,
}));

let fake: FakeDb;
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/leads", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  fake = new FakeDb();
  mocks.db = fake;
  mocks.isAuthed.mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/leads (the public form)", () => {
  it("saves a valid application and answers 201", async () => {
    const response = await post(validInput);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(fake.tables.leads).toHaveLength(1);
    expect(fake.tables.leads[0]).toMatchObject({ ...validInput, status: "new", score: null });
  });

  it("works without logging in", async () => {
    mocks.isAuthed.mockResolvedValue(false);
    expect((await post(validInput)).status).toBe(201);
  });

  it("hands the saved lead to the background job, so the visitor does not wait for AI or Telegram", async () => {
    await post(validInput);
    expect(mocks.after).toHaveBeenCalledTimes(1);
    expect(mocks.processNewLead).not.toHaveBeenCalled();

    await mocks.after.mock.calls[0][0]();
    expect(mocks.processNewLead).toHaveBeenCalledWith(expect.objectContaining({ name: validInput.name }));
  });

  it("trims the text before saving", async () => {
    await post({ ...validInput, name: "  Jānis  ", goal: "  Vairāk klientu  " });
    expect(fake.tables.leads[0]).toMatchObject({ name: "Jānis", goal: "Vairāk klientu" });
  });

  it("only saves the known fields, so nobody can set their own rating or status", async () => {
    await post({ ...validInput, status: "meeting", score: "hot", id: "my-own-id", notified_at: "2020-01-01" });
    const saved = fake.tables.leads[0];
    expect(saved).toMatchObject({ status: "new", score: null, notified_at: null });
    expect(saved.id).not.toBe("my-own-id");
  });

  it("answers 422 with a message per field for a bad application, and saves nothing", async () => {
    const response = await post({ ...validInput, phone: "123", email: "nope", name: "" });
    expect(response.status).toBe(422);
    const { fields } = await response.json();
    expect(Object.keys(fields).sort()).toEqual(["email", "name", "phone"]);
    expect(fields.phone[0]).toBe("Numurā jābūt vismaz 8 cipariem");
    expect(fake.tables.leads ?? []).toHaveLength(0);
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("answers 400 when the body is not JSON", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post("")).status).toBe(400);
    expect(fake.tables.leads ?? []).toHaveLength(0);
  });

  it("quietly drops bot submissions that fill the hidden field", async () => {
    const response = await post({ ...validInput, website: "http://spam.example" });
    expect(response.status).toBe(201);
    expect(fake.tables.leads ?? []).toHaveLength(0);
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("accepts the form's empty hidden field", async () => {
    expect((await post({ ...validInput, website: "" })).status).toBe(201);
    expect(fake.tables.leads).toHaveLength(1);
  });

  it("answers 500 with a friendly message when the database fails, and starts no background job", async () => {
    fake.failing.add("leads");
    const response = await post(validInput);
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Neizdevās saglabāt. Mēģini vēlreiz.");
    expect(mocks.after).not.toHaveBeenCalled();
  });
});

describe("GET /api/leads (the inbox list)", () => {
  it("is closed to visitors who have not entered the PIN", async () => {
    mocks.isAuthed.mockResolvedValue(false);
    fake.tables.leads = [makeLead()];
    const response = await GET();
    expect(response.status).toBe(401);
    expect(JSON.stringify(await response.json())).not.toContain("Jānis");
  });

  it("returns the newest leads first", async () => {
    const old = makeLead({ name: "Old", created_at: "2026-12-01T10:00:00.000Z" });
    const newest = makeLead({ name: "Newest", created_at: "2026-12-14T10:00:00.000Z" });
    const middle = makeLead({ name: "Middle", created_at: "2026-12-10T10:00:00.000Z" });
    fake.tables.leads = [old, newest, middle];

    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).leads.map((lead: { name: string }) => lead.name)).toEqual(["Newest", "Middle", "Old"]);
  });

  it("is never cached, so the inbox always shows the latest", async () => {
    expect((await GET()).headers.get("cache-control")).toBe("no-store");
  });

  it("returns an empty list when there are no leads", async () => {
    expect((await (await GET()).json()).leads).toEqual([]);
  });

  it("answers 500 when the database fails", async () => {
    fake.failing.add("leads");
    expect((await GET()).status).toBe(500);
  });

  it("returns at most 500 leads", async () => {
    fake.tables.leads = Array.from({ length: 520 }, (_, index) =>
      makeLead({ created_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString() }),
    );
    expect((await (await GET()).json()).leads).toHaveLength(500);
  });
});
