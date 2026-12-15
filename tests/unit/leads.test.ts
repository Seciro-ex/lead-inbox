import { describe, expect, it } from "vitest";
import { formatPhone, INDUSTRIES, phoneDigits, REVENUES, SCORES, STATUSES } from "@/lib/leads";

describe("phoneDigits", () => {
  it("adds the Latvian code to local 8-digit numbers", () => {
    expect(phoneDigits("20000001")).toBe("37120000001");
  });
  it("keeps numbers that already have a country code", () => {
    expect(phoneDigits("+371 20000001")).toBe("37120000001");
    expect(phoneDigits("+44 7700 900123")).toBe("447700900123");
  });
  it("turns a 00 prefix into a plain country code", () => {
    expect(phoneDigits("00371 20000001")).toBe("37120000001");
  });
  it("strips spaces, dashes and brackets", () => {
    expect(phoneDigits("(+371) 2000-0001")).toBe("37120000001");
  });
});

describe("formatPhone", () => {
  it("shows Latvian numbers as +371 and eight digits", () => {
    expect(formatPhone("20000001")).toBe("+371 20000001");
    expect(formatPhone("+371 2000 0001")).toBe("+371 20000001");
    expect(formatPhone("0037120000001")).toBe("+371 20000001");
  });
  it("shows other countries as +digits", () => {
    expect(formatPhone("+44 7700 900123")).toBe("+447700900123");
  });
});

describe("lists shown to people", () => {
  it("has the four statuses from the task, in Latvian", () => {
    expect(Object.values(STATUSES)).toEqual(["Jauns", "Piezvanīts", "Tikšanās norunāta", "Nav aktuāls"]);
  });
  it("has the three ratings from the task, in Latvian", () => {
    expect(Object.values(SCORES)).toEqual(["Karsts", "Silts", "Auksts"]);
  });
  it("has no duplicate choices in the form", () => {
    expect(new Set(INDUSTRIES).size).toBe(INDUSTRIES.length);
    expect(new Set(REVENUES).size).toBe(REVENUES.length);
  });
});
