import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { processNewLead, scoreLead } from "@/lib/process-lead";
import { FakeDb } from "../helpers/fake-db";
import { makeLead } from "../helpers/lead";

const mocks = vi.hoisted(() => ({
  db: undefined as unknown,
  assessLead: vi.fn(),
  notifyNewLead: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: () => mocks.db, LEAD_COLUMNS: "*" }));
vi.mock("@/lib/ai", () => ({ assessLead: mocks.assessLead }));
vi.mock("@/lib/telegram", () => ({ notifyNewLead: mocks.notifyNewLead }));

const verdict = { score: "hot", reason: "Konkrēts mērķis.", opener: "Labdien, Jāni!" };
const lead = makeLead();
let fake: FakeDb;

/** The lead's row in the database. */
const row = () => fake.tables.leads[0];
/** Runs the whole pipeline, including the 15 second wait before the retry. */
async function run() {
  const done = processNewLead(lead);
  await vi.advanceTimersByTimeAsync(15_000);
  await done;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake = new FakeDb({ leads: [{ ...lead, notified_at: null }] });
  mocks.db = fake;
  mocks.notifyNewLead.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("processing a new lead", () => {
  it("rates the lead, saves the rating and sends one Telegram message", async () => {
    mocks.assessLead.mockResolvedValue(verdict);
    await run();

    expect(row()).toMatchObject({ score: "hot", score_reason: "Konkrēts mērķis.", opener: "Labdien, Jāni!" });
    expect(row().notified_at).toEqual(expect.any(String));
    expect(mocks.notifyNewLead).toHaveBeenCalledTimes(1);
    expect(mocks.notifyNewLead.mock.calls[0][0]).toMatchObject({ id: lead.id, score: "hot" });
    expect(mocks.assessLead).toHaveBeenCalledTimes(1);
  });

  it("still notifies right away when the AI is down, then sends the rating after a retry", async () => {
    mocks.assessLead.mockRejectedValueOnce(new Error("503")).mockResolvedValueOnce(verdict);
    const done = processNewLead(lead);

    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.notifyNewLead).toHaveBeenCalledTimes(1);
    expect(mocks.notifyNewLead.mock.calls[0][0].score).toBeNull();

    await vi.advanceTimersByTimeAsync(15_000);
    await done;
    expect(mocks.notifyNewLead).toHaveBeenCalledTimes(2);
    expect(mocks.notifyNewLead.mock.calls[1][0].score).toBe("hot");
    expect(row().score).toBe("hot");
  });

  it("keeps the lead, notifies once and tries only twice when the AI never answers", async () => {
    mocks.assessLead.mockRejectedValue(new Error("down"));
    await run();

    expect(mocks.assessLead).toHaveBeenCalledTimes(2);
    expect(mocks.notifyNewLead).toHaveBeenCalledTimes(1);
    expect(row()).toMatchObject({ id: lead.id, score: null });
    expect(row().notified_at).toEqual(expect.any(String));
  });

  it("does not fail when Telegram is down, and does not mark the lead as notified", async () => {
    mocks.assessLead.mockResolvedValue(verdict);
    mocks.notifyNewLead.mockRejectedValue(new Error("telegram down"));
    await expect(run()).resolves.toBeUndefined();

    expect(row().score).toBe("hot");
    expect(row().notified_at).toBeNull();
  });
});

describe("scoreLead", () => {
  it("returns the updated lead", async () => {
    mocks.assessLead.mockResolvedValue(verdict);
    await expect(scoreLead(lead)).resolves.toMatchObject({ id: lead.id, score: "hot", opener: "Labdien, Jāni!" });
  });

  it("fails when the AI fails", async () => {
    mocks.assessLead.mockRejectedValue(new Error("503"));
    await expect(scoreLead(lead)).rejects.toThrow("503");
  });

  it("fails when the rating cannot be saved", async () => {
    mocks.assessLead.mockResolvedValue(verdict);
    fake.failing.add("leads");
    await expect(scoreLead(lead)).rejects.toThrow("boom");
  });
});
