export const INDUSTRIES = [
  "E-komercija",
  "Mazumtirdzniecība",
  "Būvniecība un remonts",
  "Nekustamais īpašums",
  "Skaistums un veselība",
  "Medicīna",
  "Izglītība",
  "IT un tehnoloģijas",
  "Ražošana",
  "Ēdināšana un viesmīlība",
  "Auto",
  "Finanses un juridiskie pakalpojumi",
  "Cita",
] as const;

export const REVENUES = [
  "Līdz 5 000 €",
  "5 000 – 20 000 €",
  "20 000 – 50 000 €",
  "50 000 – 200 000 €",
  "Virs 200 000 €",
] as const;

export const STATUSES = {
  new: "Jauns",
  called: "Piezvanīts",
  meeting: "Tikšanās norunāta",
  irrelevant: "Nav aktuāls",
} as const;

export const SCORES = { hot: "Karsts", warm: "Silts", cold: "Auksts" } as const;

export type Status = keyof typeof STATUSES;
export type Score = keyof typeof SCORES;

export type Lead = {
  id: string;
  created_at: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  industry: string;
  revenue: string;
  goal: string;
  status: Status;
  contacted_at: string | null;
  score: Score | null;
  score_reason: string | null;
  opener: string | null;
};

/** "+371 20000000" for Latvian numbers, "+digits" for the rest. */
export function formatPhone(phone: string) {
  const digits = phoneDigits(phone);
  return digits.length === 11 && digits.startsWith("371") ? `+371 ${digits.slice(3)}` : `+${digits}`;
}

/** Digits only, with the Latvian country code added to local 8-digit numbers. */
export function phoneDigits(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  return digits.length === 8 ? `371${digits}` : digits;
}
