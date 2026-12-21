import { z } from "zod";
import { CELE_WYJSCIA, DANE_KONTAKTOWE } from "@/lib/db/schema/przejscia";

/**
 * Wejście do `/wyjscie/[slug]`.
 *
 * Adres docelowy **nie jest** częścią wejścia i nigdy nie będzie: endpoint
 * bierze go z bazy po slugu. Gdyby przychodził w parametrze, każdy mógłby
 * wysłać link `goscinnie.pl/wyjscie/...` prowadzący dokądkolwiek, a nasza
 * domena firmowałaby cudzą stronę. Tu walidujemy wyłącznie **który** cel
 * i **czyjej** imprezy dotyczy przejście.
 */
export const parametryPrzejsciaSchemat = z.object({
  cel: z.enum(CELE_WYJSCIA).default("strona"),
  /** Slug imprezy, gdy przejście wyszło z jej karty. */
  impreza: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional()
    .transform((v) => v ?? null),
});

/** Naciśnięcie „Pokaż numer” albo „Pokaż e-mail” na profilu. */
export const daneOdsloniecia = z.object({
  slug: z.string().trim().min(1).max(200),
  dana: z.enum(DANE_KONTAKTOWE),
});

export type ParametryPrzejscia = z.infer<typeof parametryPrzejsciaSchemat>;
