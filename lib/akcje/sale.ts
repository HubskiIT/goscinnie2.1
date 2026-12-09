"use server";

/**
 * Akcje sal obiektu: dodanie i zdjęcie z profilu.
 *
 * Co tu jest: ustalenie widza, walidacja wejścia i tłumaczenie wyniku na
 * stan formularza. SQL-u nie ma ani jednej linii, bo cały mieszka
 * w `lib/db/queries/sale.ts` — zasada 3 z CLAUDE.md.
 *
 * FIRMY NIE BIERZEMY Z FORMULARZA, tak samo jak przy imprezach. Bierze się
 * z widza: identyfikator przysłany z przeglądarki byłby polem, które da się
 * podmienić, czyli drogą do dopisania sali do cudzego obiektu.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { widzZZadania } from "@/lib/auth/widz";
import { MAKS_SAL, utworzSale, zarchiwizujSale } from "@/lib/db/queries/sale";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { daneArchiwizacjiSali, daneNowejSali } from "@/lib/validators/sale";

const NIE_FIRMA: StanFormularza = {
  status: "informacja",
  waga: "ostrzezenie",
  tresc: "Sale opisuje lokal. Zaloguj się na konto firmy, do której należą.",
};

const NIE_LOKAL: StanFormularza = {
  status: "informacja",
  waga: "ostrzezenie",
  tresc: "Sale mają lokale. Twój wpis jest wpisem usługodawcy, więc nie ma sal do opisania.",
};

const BRAK_DOSTEPU: StanFormularza = {
  status: "informacja",
  waga: "ostrzezenie",
  tresc: "Nie masz dostępu do tego obiektu.",
};

export async function dodajSale(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowejSali.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj !== "firma") return NIE_FIRMA;

  const zapis = await utworzSale(widz, widz.companyId, {
    nazwa: wynik.data.nazwa,
    metraz: wynik.data.metraz ?? null,
    miejscPrzyStolach: wynik.data.miejscPrzyStolach ?? null,
    miejscNaStojaco: wynik.data.miejscNaStojaco ?? null,
    miejscTeatralnie: wynik.data.miejscTeatralnie ?? null,
    miejscSzkolnie: wynik.data.miejscSzkolnie ?? null,
    miejscPodkowa: wynik.data.miejscPodkowa ?? null,
    dzieliSieNa: wynik.data.dzieliSieNa ?? null,
    wysokoscCm: wynik.data.wysokoscCm ?? null,
    swiatloDzienne: wynik.data.swiatloDzienne,
    klimatyzacja: wynik.data.klimatyzacja,
    parkiet: wynik.data.parkiet,
    scena: wynik.data.scena,
    osobneWejscie: wynik.data.osobneWejscie,
    rzutnik: wynik.data.rzutnik,
    ekran: wynik.data.ekran,
    naglosnienie: wynik.data.naglosnienie,
    mikrofonBezprzewodowy: wynik.data.mikrofonBezprzewodowy,
    flipchart: wynik.data.flipchart,
    wifi: wynik.data.wifi,
    zaciemnienie: wynik.data.zaciemnienie,
    oswietlenieSceniczne: wynik.data.oswietlenieSceniczne,
  });

  if (!zapis.ok) {
    if (zapis.powod === "nie-lokal") return NIE_LOKAL;
    if (zapis.powod === "za-duzo-sal") {
      return {
        status: "informacja",
        waga: "ostrzezenie",
        tresc: `Obiekt może mieć najwyżej ${MAKS_SAL} sal. Zdejmij którąś, zanim dodasz kolejną.`,
      };
    }
    return BRAK_DOSTEPU;
  }

  odswiezProfil();
  return {
    status: "informacja",
    waga: "neutralna",
    tresc: `Sala „${wynik.data.nazwa}” jest już na profilu.`,
  };
}

export async function zdejmijSale(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneArchiwizacjiSali.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj !== "firma") return NIE_FIRMA;

  const zapis = await zarchiwizujSale(widz, widz.companyId, wynik.data.id);
  if (!zapis.ok) {
    if (zapis.powod === "nie-lokal") return NIE_LOKAL;
    return BRAK_DOSTEPU;
  }

  odswiezProfil();
  return {
    status: "informacja",
    waga: "neutralna",
    tresc: "Sala zdjęta z profilu. Została w historii wysłanych zapytań.",
  };
}

/**
 * Profil i panel czytają sale z pamięci podręcznej katalogu, więc po zmianie
 * trzeba ją unieważnić. Bez tego firma zapisuje salę i przez pięć minut jej
 * nie widzi, czyli wygląda to na błąd zapisu.
 */
function odswiezProfil(): void {
  revalidatePath("/panel/sale");
  revalidatePath("/lokale");
}
