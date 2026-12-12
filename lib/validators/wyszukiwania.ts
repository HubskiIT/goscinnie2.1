import { z } from "zod";
import { SEKCJE_WYSZUKIWAN } from "@/lib/db/schema/wyszukiwania";

const normalizujTekst = (limit: number) =>
  z
    .string()
    .optional()
    .default("")
    .transform((wartosc) => wartosc.trim().toLowerCase().replace(/\s+/g, " ").slice(0, limit));

export const daneWyszukiwaniaSchemat = z
  .object({
    sekcja: z.enum(SEKCJE_WYSZUKIWAN),
    fraza: normalizujTekst(80),
    kategoria: normalizujTekst(50),
    okazja: normalizujTekst(50),
    miejscowosc: normalizujTekst(80),
    maWyniki: z.boolean(),
  })
  .refine((dane) => Boolean(dane.fraza || dane.kategoria || dane.okazja || dane.miejscowosc), {
    message: "Wymagane co najmniej jedno kryterium wyszukiwania.",
  });

export type DaneWyszukiwania = z.infer<typeof daneWyszukiwaniaSchemat>;
