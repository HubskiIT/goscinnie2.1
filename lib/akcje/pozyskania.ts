"use server";

/**
 * Akcje pozyskań w panelu moderacji.
 *
 * SQL-a tu nie ma, cały mieszka w `lib/db/queries/pozyskania.ts` (zasada 3).
 * Tu jest ustalenie widza, walidacja wejścia, kopiowanie zdjęć po publikacji
 * i tłumaczenie wyniku na stan formularza.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type OdmowaPozyskania,
  type OpublikowanePozyskanie,
  opublikujPozyskanie,
  utworzPozyskanie,
  zapiszZdjeciaWKatalogu,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import type { Widz } from "@/lib/permissions";
import { skopiujZdjeciaZeZrodla } from "@/lib/pozyskania/zdjecia";
import { daneAkcjiPozyskania, daneNowegoPozyskania } from "@/lib/validators/pozyskania";

const KOMUNIKAT_ODMOWY: Record<OdmowaPozyskania, string> = {
  "brak-dostepu": "Brak uprawnień moderatora.",
  "brak-abonamentu": "Brak uprawnień moderatora.",
  "oferta-juz-zlozona": "Brak uprawnień moderatora.",
  "limit-planu-wyczerpany": "Brak uprawnień moderatora.",
  "zlecenie-nie-przyjmuje-ofert": "Brak uprawnień moderatora.",
  duplikat: "To ogłoszenie jest już w pozyskaniach. Nie dodajemy go drugi raz.",
  "firma-juz-istnieje":
    "Firma o tej nazwie w tej miejscowości już jest. Kolejną imprezę dodaj w Centrum moderacji, w zakładce imprez.",
  "nieznana-miejscowosc": "Nie ma takiej miejscowości. Wybierz ją z podpowiedzi.",
  "nieznana-kategoria": "Nie ma takiej kategorii.",
  "nieznana-okazja": "Nie ma takiej okazji.",
  "miejscowosc-bez-wspolrzednych":
    "Ta miejscowość nie ma współrzędnych, więc firma nie pojawiłaby się na mapie. Wybierz inną.",
  "nieznany-wlasciciel": "Nie znaleziono konta właściciela.",
  "nie-lokal": "Imprezę może organizować tylko lokal.",
  "niezgodna-wlasna-okazja": "Okazja „inna” wymaga własnej nazwy.",
  "brak-planu":
    "Ta kategoria nie ma planu „start”, więc firma nie byłaby widoczna w katalogu. Zmień kategorię albo dodaj plan.",
  "zly-stan": "Tej akcji nie da się wykonać w obecnym stanie wpisu. Odśwież stronę.",
  "nie-znaleziono": "Nie znaleziono tego wpisu.",
};

/**
 * Zdjęcia po publikacji i komunikat dla moderatora.
 * Nieudane zdjęcie nie cofa publikacji, tylko trafia do komunikatu.
 */
async function poPublikacji(
  widz: Widz,
  pozyskanieId: string,
  dane: OpublikowanePozyskanie,
  nazwa: string,
): Promise<StanFormularza> {
  const zdjecia = await skopiujZdjeciaZeZrodla(widz, dane.companyId, dane.zdjecia);
  await zapiszZdjeciaWKatalogu(widz, pozyskanieId, zdjecia.skopiowane);

  const uwagi: string[] = [];
  if (dane.zdjecia.length > 0 && zdjecia.nieudane.length > 0) {
    uwagi.push(
      `Zdjęcia: ${zdjecia.skopiowane} z ${dane.zdjecia.length}. Nie weszły: ${zdjecia.nieudane
        .map((n) => `${n.adres} (${n.powod})`)
        .join("; ")}.`,
    );
  }
  if (dane.imprezaPominieta) uwagi.push("Impreza pominięta: kategoria firmy nie jest lokalem.");

  return {
    status: "informacja",
    waga: uwagi.length > 0 ? "ostrzezenie" : "neutralna",
    tresc: [`Opublikowano „${nazwa}”, zdjęć w katalogu: ${zdjecia.skopiowane}.`, ...uwagi].join(
      " ",
    ),
    odnosnik: { tekst: "Zobacz profil", adres: `/f/${dane.slugFirmy}` },
  };
}

/** Ścieżki, na których po publikacji zmienia się treść. */
function odswiezKatalog(): void {
  revalidatePath("/moderacja/pozyskania");
  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");
  revalidatePath("/imprezy");
}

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

  // Formularz od razu publikuje: wpis z ogłoszenia jest gotową ofertą.
  const publikacja = await opublikujPozyskanie(widz, zapis.dane.id);
  if (!publikacja.ok) {
    odswiezKatalog();
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Dodano „${wynik.data.nazwaFirmy}”, ale publikacja się nie udała: ${KOMUNIKAT_ODMOWY[publikacja.powod]}`,
    };
  }
  const stan = await poPublikacji(widz, zapis.dane.id, publikacja.dane, wynik.data.nazwaFirmy);
  odswiezKatalog();
  return stan;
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
    odswiezKatalog();
    return { status: "informacja", waga: "ostrzezenie", tresc: KOMUNIKAT_ODMOWY[publikacja.powod] };
  }
  const stan = await poPublikacji(widz, pozyskanieId, publikacja.dane, "wpis");
  odswiezKatalog();
  return stan;
}
