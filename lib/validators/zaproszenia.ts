/**
 * Wejście akcji zaproszeń do przejęcia profilu.
 *
 * Dwa pola: firma i ślad zgody na wiadomość (art. 398 PKE). `companyId` przychodzi z `FormData`, czyli z przeglądarki, i nie ma
 * żadnego powodu zakładać, że jest identyfikatorem firmy.
 */
import { z } from "zod";

export const daneZaproszenia = z.object({
  companyId: z.uuid({ message: "Nieprawidłowa firma." }),
  zgoda: z
    .string({ message: "Wpisz, skąd i kiedy masz zgodę tej firmy na maila." })
    .trim()
    .min(10, "Wpisz, skąd i kiedy masz zgodę tej firmy na maila.")
    .max(500, "Skróć opis zgody."),
});

export type DaneZaproszenia = z.infer<typeof daneZaproszenia>;
