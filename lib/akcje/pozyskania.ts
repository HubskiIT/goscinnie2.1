"use server";

/**
 * Akcje pozyskań: panel moderacji i strona podglądu dla firmy.
 *
 * SQL-a tu nie ma, cały mieszka w `lib/db/queries/pozyskania.ts` (zasada 3).
 * Tu jest ustalenie widza, walidacja wejścia, kopiowanie zdjęć po zgodzie
 * i tłumaczenie wyniku na stan formularza.
 *
 * ZDJĘCIA KOPIUJEMY DOPIERO PO ZGODZIE i dopiero przy publikacji. Do tej pory
 * podgląd pokazuje je spod adresu źródła, a w naszym magazynie nie ma ani
 * jednej kopii cudzego zdjęcia, na które nikt się nie zgodził.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type OdmowaPozyskania,
  opublikujPozyskanie,
  utworzPozyskanie,
  zapiszOdpowiedzFirmy,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { dodajZdjecieModeratora } from "@/lib/db/queries/zdjecia";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import type { Widz } from "@/lib/permissions";
import {
  daneAkcjiPozyskania,
  daneNowegoPozyskania,
  daneOdpowiedziFirmy,
} from "@/lib/validators/pozyskania";
import { MAKS_BAJTOW } from "@/lib/zdjecia/granice";
import { przygotujZdjecie } from "@/lib/zdjecia/obrobka";
import { sciezkaZdjecia, wyslijZdjecie } from "@/lib/zdjecia/skladowanie";

const KOMUNIKAT_ODMOWY: Record<OdmowaPozyskania, string> = {
  "brak-dostepu": "Brak uprawnień moderatora.",
  "brak-abonamentu": "Brak uprawnień moderatora.",
  "oferta-juz-zlozona": "Brak uprawnień moderatora.",
  "limit-planu-wyczerpany": "Brak uprawnień moderatora.",
  "zlecenie-nie-przyjmuje-ofert": "Brak uprawnień moderatora.",
  duplikat: "To ogłoszenie jest już w pozyskaniach. Nie dodajemy go drugi raz.",
  "nieznana-miejscowosc": "Nie ma takiej miejscowości. Wybierz ją z podpowiedzi.",
  "nieznana-kategoria": "Nie ma takiej kategorii.",
  "nieznana-okazja": "Nie ma takiej okazji.",
  "miejscowosc-bez-wspolrzednych":
    "Ta miejscowość nie ma współrzędnych, więc firma nie pojawiłaby się na mapie. Wybierz inną.",
  "nieznany-wlasciciel": "Nie znaleziono konta właściciela.",
  "nie-lokal": "Imprezę może organizować tylko lokal.",
  "niezgodna-wlasna-okazja": "Okazja „inna” wymaga własnej nazwy.",
  "zly-stan": "Tej akcji nie da się wykonać w obecnym stanie wpisu. Odśwież stronę.",
  "nie-znaleziono": "Nie znaleziono tego wpisu.",
};

export async function dodajPozyskanieAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowegoPozyskania.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await utworzPozyskanie(widz, wynik.data);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { _: [KOMUNIKAT_ODMOWY[zapis.powod]] },
      wartosci: Object.fromEntries(
        Object.entries(wejscie).filter((w): w is [string, string] => typeof w[1] === "string"),
      ),
    };
  }

  revalidatePath("/moderacja/pozyskania");
  return {
    status: "informacja",
    tresc: `Dodano „${wynik.data.nazwaFirmy}”. Szkic maila czeka na liście.`,
  };
}

export async function zmienPozyskanieAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneAkcjiPozyskania.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const { pozyskanieId, akcja } = wynik.data;

  if (akcja !== "opublikuj") {
    const zmiana = await zmienStanPozyskania(widz, pozyskanieId, akcja);
    revalidatePath("/moderacja/pozyskania");
    if (!zmiana.ok) {
      return { status: "informacja", waga: "ostrzezenie", tresc: KOMUNIKAT_ODMOWY[zmiana.powod] };
    }
    return { status: "informacja", tresc: "Zapisano." };
  }

  const publikacja = await opublikujPozyskanie(widz, pozyskanieId);
  if (!publikacja.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: KOMUNIKAT_ODMOWY[publikacja.powod],
    };
  }

  const { companyId, slugFirmy, zdjecia, imprezaPominieta } = publikacja.dane;
  const skopiowane = await skopiujZdjecia(widz, companyId, zdjecia);

  revalidatePath("/moderacja/pozyskania");
  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");
  revalidatePath("/imprezy");

  const uwagi: string[] = [];
  if (zdjecia.length > 0 && skopiowane < zdjecia.length) {
    uwagi.push(
      `Skopiowano ${skopiowane} z ${zdjecia.length} zdjęć. Brakujące dodaj ręcznie w katalogu firm.`,
    );
  }
  if (imprezaPominieta) {
    uwagi.push("Impreza pominięta: kategoria firmy nie jest lokalem.");
  }

  return {
    status: "informacja",
    waga: uwagi.length > 0 ? "ostrzezenie" : "neutralna",
    tresc: ["Opublikowano.", ...uwagi].join(" "),
    odnosnik: { tekst: "Zobacz profil", adres: `/f/${slugFirmy}` },
  };
}

/** Ile czekamy na jedno zdjęcie ze źródła. Wolny serwer nie może zawiesić publikacji. */
const CZAS_POBRANIA_MS = 15_000;

/**
 * Kopiuje zdjęcia ze źródła do magazynu. Zwraca, ile się udało.
 *
 * Nieudane zdjęcie nie cofa publikacji: firma dała zgodę i ma być w katalogu.
 * Moderator dostaje informację, ile brakuje, i dodaje resztę ręcznie.
 */
async function skopiujZdjecia(widz: Widz, companyId: string, adresy: string[]): Promise<number> {
  let udane = 0;

  for (const [i, adres] of adresy.entries()) {
    try {
      if (!adres.startsWith("https://")) continue;
      const odpowiedz = await fetch(adres, {
        signal: AbortSignal.timeout(CZAS_POBRANIA_MS),
        redirect: "follow",
      });
      if (!odpowiedz.ok) continue;

      const dlugosc = Number(odpowiedz.headers.get("content-length") ?? "0");
      if (dlugosc > MAKS_BAJTOW) continue;

      const typ = (odpowiedz.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
      const obrobione = await przygotujZdjecie(Buffer.from(await odpowiedz.arrayBuffer()), typ);
      if (!obrobione.ok) continue;

      const sciezka = sciezkaZdjecia(companyId, Date.now() + i);
      const wyslane = await wyslijZdjecie(sciezka, obrobione.zdjecie.dane);
      if (!wyslane.ok) {
        console.error(`Pozyskanie: wysyłka zdjęcia ${adres} nieudana:`, wyslane.blad.opis);
        continue;
      }

      const zapis = await dodajZdjecieModeratora(widz, companyId, {
        sciezka,
        szerokosc: obrobione.zdjecie.szerokosc,
        wysokosc: obrobione.zdjecie.wysokosc,
        kluczWysylki: crypto.randomUUID(),
      });
      if (zapis.ok) udane += 1;
    } catch (blad) {
      console.error(`Pozyskanie: nie udało się pobrać zdjęcia ${adres}:`, blad);
    }
  }

  return udane;
}

/** Odpowiedź firmy na stronie podglądu. Działa bez logowania: kluczem jest token. */
export async function odpowiedzFirmyAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneOdpowiedziFirmy.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await zapiszOdpowiedzFirmy(
    widz,
    wynik.data.token,
    wynik.data.odpowiedz,
    wynik.data.uwagi,
  );

  if (!zapis.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Ten link nie przyjmuje już odpowiedzi. Jeśli to pomyłka, odpisz na naszego maila.",
    };
  }

  revalidatePath(`/podglad/${wynik.data.token}`);
  revalidatePath("/moderacja/pozyskania");

  return {
    status: "informacja",
    tresc:
      wynik.data.odpowiedz === "zgoda"
        ? "Dziękujemy. Opublikujemy wpis w ciągu jednego dnia roboczego i wyślemy link."
        : "Rozumiemy. Wpis nie zostanie opublikowany i nie napiszemy ponownie.",
  };
}
