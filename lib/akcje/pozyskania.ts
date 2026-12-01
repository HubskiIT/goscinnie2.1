"use server";

/**
 * Akcje pozyskań: panel moderacji i strona dla firmy z linku.
 *
 * SQL-a tu nie ma, cały mieszka w `lib/db/queries/pozyskania.ts` (zasada 3).
 * Tu jest ustalenie widza, walidacja wejścia i tłumaczenie wyniku na stan
 * formularza.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type OdmowaPozyskania,
  opublikujPozyskanie,
  utworzPozyskanie,
  zglosUsuniecieWpisu,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import {
  daneAkcjiPozyskania,
  daneNowegoPozyskania,
  daneProsbyOUsuniecie,
} from "@/lib/validators/pozyskania";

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
  "brak-planu":
    "Ta kategoria nie ma planu „start”, więc firma nie byłaby widoczna w katalogu. Zmień kategorię albo dodaj plan.",
  "zly-stan": "Tej akcji nie da się wykonać w obecnym stanie wpisu. Odśwież stronę.",
  "nie-znaleziono": "Nie znaleziono tego wpisu.",
};

/** Ścieżki, na których po publikacji albo usunięciu zmienia się treść. */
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
  odswiezKatalog();
  if (!publikacja.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Dodano „${wynik.data.nazwaFirmy}”, ale publikacja się nie udała: ${KOMUNIKAT_ODMOWY[publikacja.powod]}`,
    };
  }
  return {
    status: "informacja",
    tresc: `Opublikowano „${wynik.data.nazwaFirmy}”. Szkic maila do firmy czeka na liście.`,
    odnosnik: { tekst: "Zobacz profil", adres: `/f/${publikacja.dane.slugFirmy}` },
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
  odswiezKatalog();
  if (!publikacja.ok) {
    return { status: "informacja", waga: "ostrzezenie", tresc: KOMUNIKAT_ODMOWY[publikacja.powod] };
  }

  return {
    status: "informacja",
    waga: publikacja.dane.imprezaPominieta ? "ostrzezenie" : "neutralna",
    tresc: publikacja.dane.imprezaPominieta
      ? "Opublikowano. Impreza pominięta: kategoria firmy nie jest lokalem."
      : "Opublikowano.",
    odnosnik: { tekst: "Zobacz profil", adres: `/f/${publikacja.dane.slugFirmy}` },
  };
}

/** Prośba firmy o usunięcie wpisu. Działa bez logowania: kluczem jest token. */
export async function zglosUsuniecieAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneProsbyOUsuniecie.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await zglosUsuniecieWpisu(widz, wynik.data.token, wynik.data.uwagi);

  if (!zapis.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc:
        "Tego wpisu nie da się już usunąć z tego linku. Napisz do nas na kontakt@goscinnie.pl.",
    };
  }

  revalidatePath(`/podglad/${wynik.data.token}`);
  odswiezKatalog();
  return {
    status: "informacja",
    tresc: "Wpis został usunięty z katalogu. Nie napiszemy do Państwa ponownie.",
  };
}
