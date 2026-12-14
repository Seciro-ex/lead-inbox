import { z } from "zod";
import { INDUSTRIES, REVENUES } from "./leads";

export const leadSchema = z.object({
  name: z.string().trim().min(2, "Ieraksti savu vārdu").max(100, "Pārāk garš vārds"),
  phone: z
    .string()
    .trim()
    .min(1, "Ieraksti telefona numuru")
    .max(30, "Pārāk garš numurs")
    .regex(/^\+?[\d\s()-]+$/, "Numurā drīkst būt tikai cipari un +")
    .refine((value) => value.replace(/\D/g, "").length >= 8, "Numurā jābūt vismaz 8 cipariem")
    .refine((value) => value.replace(/\D/g, "").length <= 15, "Numurā ir par daudz ciparu"),
  email: z.string().trim().max(200).pipe(z.email("Pārbaudi e-pasta adresi")),
  company: z.string().trim().min(1, "Ieraksti uzņēmuma nosaukumu").max(150, "Pārāk garš nosaukums"),
  industry: z.enum(INDUSTRIES, "Izvēlies nozari"),
  revenue: z.enum(REVENUES, "Izvēlies apgrozījumu"),
  goal: z.string().trim().min(3, "Pastāsti, ko vēlies sasniegt").max(1500, "Līdz 1500 zīmēm"),
});

export type LeadInput = z.infer<typeof leadSchema>;
