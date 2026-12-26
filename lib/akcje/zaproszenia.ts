"use server";

/**
 * Wysyłka zaproszenia do przejęcia profilu, jedna firma na kliknięcie.
 *
 * SQL-a tu nie ma, cały mieszka w `lib/db/queries/zaproszenia.ts` (zasada 3).
 * Tu jest ustalenie widza, walidacja wejścia, sam mail i domknięcie
 * rezerwacji.
 *
 * KOLEJNOŚĆ JEST CAŁĄ TREŚCIĄ TEGO PLIKU:
 *
 *   1. rezerwacja w bazie, czyli wiersz bez daty wysłania,
 *   2. mail,
 *   3. potwierdzenie albo zapis błędu.
 *
 * Odwrotna kolejność (mail, potem zapis) gubi wiadomości wysłane w chwili
 * awarii i wysyła je drugi raz przy następnym kliknięciu. Tu awaria zostawia
 * wiersz z powodem, widoczny w panelu i gotowy do ponowienia.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type OdmowaZaproszenia,
  oznaczNieudaneZaproszenie,
  potwierdzZaproszenie,
  zarezerwujZaproszenie,
} from "@/lib/db/queries/zaproszenia";
import type { StanFormularza } from "@/lib/formularze";
import { bledyZod } from "@/lib/formularze";
import { pobierzNadawce } from "@/lib/poczta";
import { zaproszenieDoPrzejeciaProfilu } from "@/lib/poczta/szablony";
import { MAKS_ZAPROSZEN_NA_FIRME, ODSTEP_ZAPROSZEN_DNI } from "@/lib/serwis";
import { przejecieProfilu as trasaPrzejecia } from "@/lib/trasy";
import { daneZaproszenia } from "@/lib/validators/zaproszenia";

const KOMUNIKAT_ODMOWY: Record<OdmowaZaproszenia, string> = {
  "brak-dostepu": "Brak uprawnień moderatora.",
  "brak-abonamentu": "Brak uprawnień moderatora.",
  "oferta-juz-zlozona": "Brak uprawnień moderatora.",
  "limit-planu-wyczerpany": "Brak uprawnień moderatora.",
  "zlecenie-nie-przyjmuje-ofert": "Brak uprawnień moderatora.",
  "nie-znaleziono": "Nie znaleziono tej firmy.",
  "profil-przejety": "Ten profil ma już właściciela, więc nie ma do czego zapraszać.",
  "brak-adresu":
    "To pozyskanie nie ma adresu e-mail firmy. Uzupełnij go w pozyskaniach, zanim wyślesz zaproszenie.",
  "profil-zawieszony": "Wpis jest zawieszony, więc zaproszenie prowadziłoby na stronę 404.",
  "zaproszenie-w-locie": "Dla tej firmy trwa już wysyłka. Odśwież stronę i sprawdź, czy się udała.",
  "za-wczesnie": `Od ostatniego zaproszenia nie minęło jeszcze ${ODSTEP_ZAPROSZEN_DNI} dni.`,
  "limit-wyczerpany": `Ta firma dostała już ${MAKS_ZAPROSZEN_NA_FIRME} zaproszenia. Więcej nie wysyłamy.`,
};

/** Powód po ludzku, bez wnętrzności wyjątku, ale na tyle konkretny, żeby coś z nim zrobić. */
function powodAwarii(blad: unknown): string {
  if (blad instanceof Error) return blad.message;
  return String(blad);
}

export async function wyslijZaproszenieAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneZaproszenia.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());

  const rezerwacja = await zarezerwujZaproszenie(widz, wynik.data.companyId, wynik.data.zgoda);
  if (!rezerwacja.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: KOMUNIKAT_ODMOWY[rezerwacja.powod],
    };
  }

  const zaproszenie = rezerwacja.dane;
  const baza = adresAplikacji();

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij(
      zaproszenieDoPrzejeciaProfilu({
        do: zaproszenie.email,
        nazwaFirmy: zaproszenie.nazwaFirmy,
        miejscowosc: zaproszenie.miejscowosc,
        przypomnienie: zaproszenie.przypomnienie,
        odsloniec: zaproszenie.odsloniec,
        zapytan: zaproszenie.zapytan,
        adresWizytowki: `${baza}/f/${zaproszenie.slugFirmy}`,
        adresPrzejecia: `${baza}${trasaPrzejecia(zaproszenie.slugFirmy)}`,
      }),
    );
  } catch (blad) {
    const powod = powodAwarii(blad);
    await oznaczNieudaneZaproszenie(widz, zaproszenie.zaproszenieId, powod);
    revalidatePath("/moderacja/zaproszenia");
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Nie udało się wysłać zaproszenia do „${zaproszenie.nazwaFirmy}”: ${powod}. Próbę zapisano, można ponowić.`,
    };
  }

  await potwierdzZaproszenie(widz, zaproszenie.zaproszenieId);
  revalidatePath("/moderacja/zaproszenia");

  const ktora = zaproszenie.przypomnienie
    ? `Przypomnienie numer ${zaproszenie.ktoraWysylka}`
    : "Pierwsze zaproszenie";

  return {
    status: "informacja",
    tresc: `${ktora} poszło do „${zaproszenie.nazwaFirmy}” na ${zaproszenie.email}.`,
    odnosnik: { tekst: "Zobacz profil", adres: `/f/${zaproszenie.slugFirmy}` },
  };
}
