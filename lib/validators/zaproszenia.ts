/**
 * Wejście akcji zaproszeń do przejęcia profilu.
 *
 * Jedno pole, a schemat i tak jest, bo granica jest granicą (zasada 4):
 * `companyId` przychodzi z `FormData`, czyli z przeglądarki, i nie ma
 * żadnego powodu zakładać, że jest identyfikatorem firmy.
 */
import { z } from "zod";

export const daneZaproszenia = z.object({
  companyId: z.uuid({ message: "Nieprawidłowa firma." }),
});

export type DaneZaproszenia = z.infer<typeof daneZaproszenia>;
