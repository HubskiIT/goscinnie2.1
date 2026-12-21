"use server";

/**
 * Odsłonięcie numeru telefonu albo adresu e-mail na profilu firmy.
 *
 * Akcja, a nie odnośnik: roboty chodzą po odnośnikach, ale nie wysyłają
 * formularzy. Dlatego też sam numer i e-mail nie są częścią strony, tylko
 * odpowiedzią na naciśnięcie przycisku.
 */
import { headers } from "next/headers";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzDanaKontaktowa } from "@/lib/db/queries/katalog";
import { zapiszPrzejscie } from "@/lib/db/queries/przejscia";
import { CEL_ODSLONIECIA } from "@/lib/db/schema/przejscia";
import { czyLiczycOdsloniecie, odnosnikKontaktu, type StanOdsloniecia } from "@/lib/odsloniecia";
import { daneOdsloniecia } from "@/lib/validators/przejscia";

export async function odslonKontakt(
  _poprzedni: StanOdsloniecia,
  dane: FormData,
): Promise<StanOdsloniecia> {
  const wejscie = daneOdsloniecia.safeParse(Object.fromEntries(dane.entries()));
  if (!wejscie.success) {
    return { status: "blad", tresc: "Nie udało się pokazać kontaktu. Odśwież stronę." };
  }

  const { slug, dana } = wejscie.data;
  const naglowki = await headers();
  const widz = await widzZZadania(naglowki);
  const kontakt = await pobierzDanaKontaktowa(widz, slug, dana);
  if (kontakt === null) {
    return { status: "blad", tresc: "Ta firma nie podaje już tej danej." };
  }

  /*
   * Nieudany zapis nie może zabrać człowiekowi numeru: licznik jest nasz,
   * a telefon jest mu potrzebny teraz.
   */
  try {
    if (czyLiczycOdsloniecie(widz, kontakt.companyId, naglowki)) {
      await zapiszPrzejscie(widz, { companyId: kontakt.companyId, cel: CEL_ODSLONIECIA[dana] });
    }
  } catch (blad) {
    console.error("Nie udało się zapisać odsłonięcia kontaktu", blad);
  }

  return {
    status: "odsloniete",
    wartosc: kontakt.wartosc,
    odnosnik: odnosnikKontaktu(dana, kontakt.wartosc),
  };
}
