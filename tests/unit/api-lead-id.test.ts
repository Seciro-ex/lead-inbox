import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH, POST } from "@/app/api/leads/[id]/route";
import { FakeDb } from "../helpers/fake-db";
import { makeLead } from "../helpers/lead";

const mocks = vi.hoisted(() => ({
  db: undefined as unknown,
  isAuthed: vi.fn(),
  scoreLead: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: () => mocks.db, LEAD_COLUMNS: "*" }));
vi.mock("@/lib/auth", () => ({ isAuthed: mocks.isAuthed }));
vi.mock("@/lib/process-lead", () => ({ scoreLead: mocks.scoreLead }));

const FIRST_CALL = "2026-12-14T10:05:00.000Z";
let fake: FakeDb;

const context = (id: string) => ({ params: Promise.resolve({ id }) });
const patch = (id: string, body: unknown) =>
  PATCH(new Request(`http://localhost/api/leads/${id}`, { method: "PATCH", body: JSON.stringify(body) }), context(id));
const rescore = (id: string) => POST(new Request(`http://localhost/api/leads/${id}`, { method: "POST" }), context(id));
const stored = () => fake.tables.leads[0];

beforeEach(() => {
  fake = new FakeDb();
  mocks.db = fake;
  mocks.isAuthed.mockResolvedValue(true);
});

describe("PATCH /api/leads/:id (changing the status)", () => {
  it.each(["called", "meeting", "irrelevant", "new"])("saves the status %s", async (status) => {
    const lead = makeLead({ status: status === "new" ? "called" : "new" });
    fake.tables.leads = [lead];
    const response = await patch(lead.id, { status });
    expect(response.status).toBe(200);
    expect((await response.json()).lead.status).toBe(status);
    expect(stored().status).toBe(status);
  });

  it("remembers when the lead was first reached, to show the response time", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    const before = Date.now();
    await patch(lead.id, { status: "called" });
    expect(Date.parse(stored().contacted_at as string)).toBeGreaterThanOrEqual(before);
  });

  it("also counts a booked meeting as reached", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    await patch(lead.id, { status: "meeting" });
    expect(stored().contacted_at).toEqual(expect.any(String));
  });

  it("keeps the first contact time when the status changes again", async () => {
    const lead = makeLead({ status: "called", contacted_at: FIRST_CALL });
    fake.tables.leads = [lead];
    await patch(lead.id, { status: "meeting" });
    expect(stored().contacted_at).toBe(FIRST_CALL);
  });

  it("clears the contact time when the lead goes back to new", async () => {
    const lead = makeLead({ status: "called", contacted_at: FIRST_CALL });
    fake.tables.leads = [lead];
    await patch(lead.id, { status: "new" });
    expect(stored().contacted_at).toBeNull();
  });

  it("does not count 'not relevant' as reaching the lead", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    await patch(lead.id, { status: "irrelevant" });
    expect(stored().contacted_at).toBeNull();
  });

  it("is closed to visitors who have not entered the PIN", async () => {
    mocks.isAuthed.mockResolvedValue(false);
    const lead = makeLead();
    fake.tables.leads = [lead];
    expect((await patch(lead.id, { status: "called" })).status).toBe(401);
    expect(stored().status).toBe("new");
  });

  it.each([{ status: "won" }, { status: "" }, {}, { status: 5 }, null])("rejects the body %j", async (body) => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    expect((await patch(lead.id, body)).status).toBe(400);
    expect(stored().status).toBe("new");
  });

  it("rejects an id that is not a UUID", async () => {
    expect((await patch("1; drop table leads", { status: "called" })).status).toBe(400);
  });

  it("answers 400 for a lead that does not exist", async () => {
    expect((await patch(crypto.randomUUID(), { status: "called" })).status).toBe(400);
  });

  it("answers 500 when the database cannot save", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    fake.failing.add("leads:update");
    expect((await patch(lead.id, { status: "called" })).status).toBe(500);
  });
});

describe("POST /api/leads/:id (asking the AI again)", () => {
  it("returns the lead with its new rating", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    mocks.scoreLead.mockResolvedValue({ ...lead, score: "warm" });
    const response = await rescore(lead.id);
    expect(response.status).toBe(200);
    expect((await response.json()).lead.score).toBe("warm");
    expect(mocks.scoreLead).toHaveBeenCalledWith(expect.objectContaining({ id: lead.id }));
  });

  it("answers 502 with a clear message when the AI is down", async () => {
    const lead = makeLead();
    fake.tables.leads = [lead];
    mocks.scoreLead.mockRejectedValue(new Error("503"));
    const response = await rescore(lead.id);
    expect(response.status).toBe(502);
    expect((await response.json()).error).toBe("AI šobrīd neatbild. Mēģini pēc brīža.");
  });

  it("answers 404 for a lead that does not exist", async () => {
    expect((await rescore(crypto.randomUUID())).status).toBe(404);
    expect(mocks.scoreLead).not.toHaveBeenCalled();
  });

  it("is closed to visitors who have not entered the PIN", async () => {
    mocks.isAuthed.mockResolvedValue(false);
    const lead = makeLead();
    fake.tables.leads = [lead];
    expect((await rescore(lead.id)).status).toBe(401);
    expect(mocks.scoreLead).not.toHaveBeenCalled();
  });
});
