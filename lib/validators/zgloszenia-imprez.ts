import { z } from "zod";
import { daneNowejImprezy } from "@/lib/validators/imprezy";

/** Impreza zgłoszona bez konta: te same reguły co w panelu plus lokal i kontakt. */
export const daneZgloszeniaImprezy = daneNowejImprezy.safeExtend({
  nazwaLokalu: z
    .string()
    .trim()
    .min(2, "Podaj nazwę lokalu.")
    .max(120, "Nazwa lokalu jest za długa."),
  cityId: z.uuid({ message: "Wybierz miejscowość z listy podpowiedzi." }),
  email: z.string().trim().toLowerCase().max(200).email("Podaj poprawny adres e-mail."),
  telefon: z.preprocess((wartosc) => {
    if (typeof wartosc !== "string") return null;
    return wartosc.trim() === "" ? null : wartosc.trim();
  }, z.string().max(30, "Numer jest za długi.").nullable()),
});

export type DaneZgloszeniaImprezy = z.infer<typeof daneZgloszeniaImprezy>;

export const decyzjaZgloszeniaImprezy = z.discriminatedUnion("akcja", [
  z.object({
    akcja: z.literal("opublikuj"),
    zgloszenieId: z.uuid(),
    companyId: z.uuid({ message: "Wybierz lokal z listy." }),
  }),
  z.object({ akcja: z.literal("odrzuc"), zgloszenieId: z.uuid() }),
]);
