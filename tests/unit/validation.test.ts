import { describe, expect, it } from "vitest";
import { z } from "zod";
import { leadSchema } from "@/lib/validation";
import { validInput } from "../helpers/lead";

/** The first error message per field, or {} when the input is valid. */
function errorsFor(input: Record<string, unknown>) {
  const result = leadSchema.safeParse(input);
  if (result.success) return {};
  return Object.fromEntries(
    Object.entries(z.flattenError(result.error).fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
  );
}

describe("lead form validation", () => {
  it("accepts a complete application", () => {
    expect(leadSchema.safeParse(validInput).success).toBe(true);
  });

  it("trims the text fields", () => {
    const result = leadSchema.parse({ ...validInput, name: "  Jānis  ", company: " SIA Test ", goal: "  Vairāk klientu  " });
    expect(result).toMatchObject({ name: "Jānis", company: "SIA Test", goal: "Vairāk klientu" });
  });

  it("reports every empty field at once", () => {
    expect(errorsFor({})).toMatchObject({
      name: expect.any(String),
      phone: expect.any(String),
      email: expect.any(String),
      company: expect.any(String),
      industry: expect.any(String),
      revenue: expect.any(String),
      goal: expect.any(String),
    });
  });

  describe("name", () => {
    it("needs at least two characters", () => {
      expect(errorsFor({ ...validInput, name: "J" }).name).toBe("Ieraksti savu vārdu");
      expect(errorsFor({ ...validInput, name: "   " }).name).toBe("Ieraksti savu vārdu");
    });
    it("has an upper limit", () => {
      expect(errorsFor({ ...validInput, name: "a".repeat(101) }).name).toBe("Pārāk garš vārds");
    });
  });

  describe("phone", () => {
    it.each(["+371 20000001", "20000001", "+371 2000 0001", "+371 (20) 000-001", "00371 20000001", "+447700900123"])(
      "accepts %s",
      (phone) => {
        expect(errorsFor({ ...validInput, phone }).phone).toBeUndefined();
      },
    );

    it("asks for a number when empty", () => {
      expect(errorsFor({ ...validInput, phone: "" }).phone).toBe("Ieraksti telefona numuru");
    });
    it("rejects letters", () => {
      expect(errorsFor({ ...validInput, phone: "abc12345678" }).phone).toBe("Numurā drīkst būt tikai cipari un +");
    });
    it("needs at least 8 digits", () => {
      expect(errorsFor({ ...validInput, phone: "1234567" }).phone).toBe("Numurā jābūt vismaz 8 cipariem");
    });
    it("allows at most 15 digits", () => {
      expect(errorsFor({ ...validInput, phone: "+1234567890123456" }).phone).toBe("Numurā ir par daudz ciparu");
    });
    it("limits the length of the text", () => {
      expect(errorsFor({ ...validInput, phone: "1".repeat(31) }).phone).toBe("Pārāk garš numurs");
    });
  });

  describe("email", () => {
    it.each(["janis@example.com", "a.b+c@mail.lv"])("accepts %s", (email) => {
      expect(errorsFor({ ...validInput, email }).email).toBeUndefined();
    });
    it.each(["", "janis", "janis@", "@example.com", "janis@example", "jan is@example.com"])("rejects %j", (email) => {
      expect(errorsFor({ ...validInput, email }).email).toBe("Pārbaudi e-pasta adresi");
    });
  });

  describe("company, industry, revenue", () => {
    it("needs a company name", () => {
      expect(errorsFor({ ...validInput, company: "" }).company).toBe("Ieraksti uzņēmuma nosaukumu");
      expect(errorsFor({ ...validInput, company: "a".repeat(151) }).company).toBe("Pārāk garš nosaukums");
    });
    it("only takes industries from the list", () => {
      expect(errorsFor({ ...validInput, industry: "" }).industry).toBe("Izvēlies nozari");
      expect(errorsFor({ ...validInput, industry: "Kosmosa tūrisms" }).industry).toBe("Izvēlies nozari");
    });
    it("only takes revenues from the list", () => {
      expect(errorsFor({ ...validInput, revenue: "" }).revenue).toBe("Izvēlies apgrozījumu");
      expect(errorsFor({ ...validInput, revenue: "1 000 000 €" }).revenue).toBe("Izvēlies apgrozījumu");
    });
  });

  describe("goal", () => {
    it("needs a few words", () => {
      expect(errorsFor({ ...validInput, goal: "ok" }).goal).toBe("Pastāsti, ko vēlies sasniegt");
    });
    it("is limited to 1500 characters", () => {
      expect(errorsFor({ ...validInput, goal: "a".repeat(1500) }).goal).toBeUndefined();
      expect(errorsFor({ ...validInput, goal: "a".repeat(1501) }).goal).toBe("Līdz 1500 zīmēm");
    });
  });

  it("ignores unknown fields", () => {
    const result = leadSchema.parse({ ...validInput, status: "hot", id: "x" });
    expect(result).not.toHaveProperty("status");
    expect(result).not.toHaveProperty("id");
  });
});
