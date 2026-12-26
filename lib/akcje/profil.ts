"use server";

/**
 * Akcje kolejnych kroków kreatora zakładania firmy.
 *
 * Co tu jest, a czego nie ma: tu jest walidacja wejścia, ustalenie widza
 * i tłumaczenie wyniku na stan formularza. SQL-u nie ma ani jednej linii,
 * bo cały mieszka w `lib/db/queries/kreator.ts` — zasada 3 z CLAUDE.md.
 *
 * Firmy nie bierzemy z formularza. Każda akcja odnajduje szkic po sesji,
 * przez `pobierzSzkicFirmy`. Identyfikator przysłany z przeglądarki byłby
 * polem, które da się podmienić, czyli drogą do zapisywania w cudzej firmie,
 * a dodatkowo gubiłby się przy odświeżeniu strony.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ZodType } from "zod";
import { widzZZadania } from "@/lib/auth/widz";
import { dodajWolnyTerminFirmy } from "@/lib/db/queries/firmy";
import {
  opublikujSzkic,
  pobierzSzkicFirmy,
  sprawdzGotowoscSzkicu,
  zapiszKategorieSzkicu,
  zapiszLokalizacjeSzkicu,
  zapiszOpisSzkicu,
  zapiszWeryfikacjeSzkicu,
} from "@/lib/db/queries/kreator";
import { zapiszSzczegolyLokalu, zapiszSzczegolyUslugodawcy } from "@/lib/db/queries/szczegoly";
import type { StanFormularza } from "@/lib/formularze";
import { odswiezKatalog } from "@/lib/odswiez-katalog";
import type { PowodOdmowy, Widz } from "@/lib/permissions";
import { zawiadomModeratora } from "@/lib/poczta/zawiadom-moderatora";
import { DARMOWY_DOSTEP_DO, PLATNOSCI_WLACZONE } from "@/lib/serwis";
import {
  daneKategorii,
  daneLokalizacji,
  daneOpisu,
  daneWeryfikacji,
} from "@/lib/validators/kreator";
import {
  brakiLokalu,
  brakiUslugodawcy,
  listaWCenie,
  szczegolyLokalu,
  szczegolyUslugodawcy,
} from "@/lib/validators/szczegoly";

type WynikWalidacji<T> = { ok: true; dane: T } | { ok: false; stan: StanFormularza };

/**
 * Walidacja wejścia formularza.
 *
 * Wpisane wartości wracają do pól razem z błędami, żeby nieudana walidacja
 * nie kasowała tego, co człowiek właśnie napisał.
 */
function sprawdz<T>(schemat: ZodType<T>, dane: FormData): WynikWalidacji<T> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = schemat.safeParse(wejscie);

  if (wynik.success) return { ok: true, dane: wynik.data };

  const bledy: Record<string, string[]> = {};
  for (const problem of wynik.error.issues) {
    const pole = String(problem.path[0] ?? "_");
    bledy[pole] = [...(bledy[pole] ?? []), problem.message];
  }

  const wartosci: Record<string, string> = {};
  for (const [pole, wartosc] of Object.entries(wejscie)) {
    if (typeof wartosc === "string") wartosci[pole] = wartosc;
  }

  return { ok: false, stan: { status: "bledy", bledy, wartosci } };
}

/** Komunikaty odmowy z warstwy uprawnień, w języku formularza. */
const KOMUNIKAT_ODMOWY: Record<PowodOdmowy, string> = {
  "brak-dostepu": "Nie znaleziono Twojej firmy. Zacznij od pierwszego kroku.",
  "brak-abonamentu": "Ten krok wymaga aktywnego abonamentu.",
  "oferta-juz-zlozona": "To zgłoszenie już istnieje.",
  "limit-planu-wyczerpany": "Wyczerpałeś limit w swoim planie.",
  "zlecenie-nie-przyjmuje-ofert": "To zlecenie nie przyjmuje już zgłoszeń.",
};

function odmowa(powod: PowodOdmowy): StanFormularza {
  return { status: "bledy", bledy: { _: [KOMUNIKAT_ODMOWY[powod]] }, wartosci: {} };
}

function bladPola(pole: string, komunikat: string): StanFormularza {
  return { status: "bledy", bledy: { [pole]: [komunikat] }, wartosci: {} };
}

/**
 * Widz dla kreatora. Brak sesji kończy się przekierowaniem do logowania,
 * a nie błędem w formularzu: niezalogowany człowiek nie ma gdzie zapisać firmy.
 */
async function widzKreatora(): Promise<Widz> {
  const widz = await widzZZadania(await headers());
  if (widz.rodzaj === "anonim") redirect("/logowanie");
  return widz;
}

/**
 * Szkic, na którym pracuje ten człowiek.
 *
 * `null` znaczy „nie zaczął zakładać firmy”. Każdy krok poza pierwszym
 * sprawdza to sam, bo na każdy można wejść wprost z adresu, pomijając
 * poprzednie.
 */
async function szkicAlboOdmowa(
  widz: Widz,
): Promise<{ ok: true; companyId: string } | { ok: false; stan: StanFormularza }> {
  const szkic = await pobierzSzkicFirmy(widz);
  if (!szkic) return { ok: false, stan: odmowa("brak-dostepu") };
  return { ok: true, companyId: szkic.id };
}

/** Krok 1: rodzaj ogłoszenia i kategoria. Tu powstaje szkic firmy. */
export async function zapiszKrokKategoria(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(daneKategorii, dane);
  if (!wejscie.ok) return wejscie.stan;

  const widz = await widzKreatora();
  const nowa = dane.get("nowa") === "1";
  const wynik = await zapiszKategorieSzkicu(widz, wejscie.dane.kategoria, nowa);

  if (!wynik.ok) {
    /*
     * Jedyna odmowa, jaką może tu zwrócić warstwa zapytań, to kategoria spoza
     * słownika, więc komunikat trafia pod pole kategorii, a nie pod formularz.
     * Dla zalogowanego człowieka ten krok nie ma innej drogi odmowy.
     */
    return bladPola("kategoria", "Nie znamy takiego rodzaju ogłoszenia. Wybierz z listy.");
  }

  return { status: "zapisano" };
}

/** Krok 2: nazwa, opis, cena i pojemność. */
export async function zapiszKrokOpis(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(daneOpisu, dane);
  if (!wejscie.ok) return wejscie.stan;

  const widz = await widzKreatora();
  const szkic = await szkicAlboOdmowa(widz);
  if (!szkic.ok) return szkic.stan;

  const wynik = await zapiszOpisSzkicu(widz, szkic.companyId, wejscie.dane);
  if (!wynik.ok) return odmowa(wynik.powod);

  odswiezKatalog();
  return { status: "zapisano" };
}

/**
 * Krok 2, część druga: miejscowość.
 *
 * Osobna akcja, a nie kolejne pola w `zapiszKrokOpis`, bo zapisuje do innej
 * kolumny i ma własny tryb odmowy: miejscowość bez współrzędnych.
 */
export async function zapiszKrokLokalizacja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(daneLokalizacji, dane);
  if (!wejscie.ok) return wejscie.stan;

  const widz = await widzKreatora();
  const szkic = await szkicAlboOdmowa(widz);
  if (!szkic.ok) return szkic.stan;

  const wynik = await zapiszLokalizacjeSzkicu(widz, szkic.companyId, wejscie.dane.cityId);

  if (!wynik.ok) {
    if (wynik.powod === "miejscowosc-bez-wspolrzednych") {
      return bladPola(
        "cityId",
        "Nie mamy współrzędnych tej miejscowości, więc klienci nie znaleźliby " +
          "Cię w wyszukiwaniu po okolicy. Wybierz najbliższą większą miejscowość.",
      );
    }
    return odmowa(wynik.powod);
  }

  return { status: "zapisano" };
}

/** Krok 3: NIP i telefon. */
export async function zapiszKrokDaneKontaktowe(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(daneWeryfikacji, dane);
  if (!wejscie.ok) return wejscie.stan;

  const widz = await widzKreatora();
  const szkic = await szkicAlboOdmowa(widz);
  if (!szkic.ok) return szkic.stan;

  const wynik = await zapiszWeryfikacjeSzkicu(widz, szkic.companyId, wejscie.dane);
  if (!wynik.ok) return odmowa(wynik.powod);

  odswiezKatalog();
  return { status: "zapisano" };
}

/** Czego brakuje do publikacji, w języku formularza. */
const NAZWA_BRAKU = {
  kategoria: "rodzaju ogłoszenia",
  nazwa: "nazwy firmy",
  opis: "opisu działalności",
  lokalizacja: "miejscowości",
  nip: "NIP-u",
  szczegoly: "odpowiedzi o lokal albo usługę",
} as const;

/**
 * Ostatni krok: publikacja.
 *
 * Kompletność sprawdzamy **po stronie serwera**, a nie na podstawie tego, że
 * kreator przeprowadził człowieka przez wszystkie kroki. Na ostatni krok da się
 * wejść wprost z adresu, a firma bez lokalizacji albo bez kategorii nie pojawi
 * się ani w wyszukiwaniu, ani w katalogu.
 *
 * Dopóki płatności są wyłączone, publikacja daje darmowy dostęp.
 */
export async function wyslijDoZatwierdzenia(
  _poprzedni: StanFormularza,
  _dane: FormData,
): Promise<StanFormularza> {
  const widz = await widzKreatora();

  const gotowosc = await sprawdzGotowoscSzkicu(widz);
  if (!gotowosc.ok) return odmowa(gotowosc.powod);

  if (gotowosc.dane.braki.length > 0) {
    const czego = gotowosc.dane.braki.map((brak) => NAZWA_BRAKU[brak]).join(", ");

    /*
     * Przy brakujących szczegółach wymieniamy je po nazwie, zamiast
     * odesłać do kroku. „Brakuje odpowiedzi o lokal” przy formularzu
     * na dwadzieścia pól każe człowiekowi szukać, a listę pytań mamy
     * pod ręką i nic nie kosztuje ją pokazać.
     */
    const szczegoly = gotowosc.dane.brakiSzczegolow;
    const dopisek = szczegoly.length > 0 ? ` Konkretnie: ${szczegoly.join(", ")}.` : "";

    return {
      status: "bledy",
      bledy: {
        _: [`Do publikacji brakuje jeszcze: ${czego}. Wróć do wcześniejszych kroków.${dopisek}`],
      },
      wartosci: {},
    };
  }

  /*
   * Płatności wyłączone (lib/serwis.ts): publikacja od razu, z darmowym
   * dostępem i bez pytania o plan. Ścieżka do płatności zostaje w kodzie
   * na dzień, w którym przełącznik zmieni wartość.
   */
  const payuDziala = Boolean(process.env.PAYU_CLIENT_ID && process.env.PAYU_CLIENT_SECRET);
  if (PLATNOSCI_WLACZONE && payuDziala) redirect("/panel/wybierz-plan");

  const szkic = await pobierzSzkicFirmy(widz);
  const wynik = await opublikujSzkic(widz, gotowosc.dane.companyId, DARMOWY_DOSTEP_DO);
  if (!wynik.ok) return odmowa(wynik.powod);

  // Poprawka opublikowanego profilu też tędy idzie, a o niej nie piszemy.
  if (szkic?.status !== "active") await zawiadomModeratora("nowa-firma");
  odswiezKatalog();

  redirect("/panel?opublikowano=1");
}

/**
 * Przed pierwszą publikacją braki mówimy już w kroku piątym, a nie dopiero
 * po kliknięciu „Opublikuj profil”. Odpowiedzi są w tym momencie zapisane.
 * Opublikowanej firmy nic tu nie zatrzymuje.
 */
async function brakiPrzedPublikacja(widz: Widz, braki: string[]): Promise<StanFormularza | null> {
  if (braki.length === 0) return null;
  const szkic = await pobierzSzkicFirmy(widz);
  if (szkic?.status === "active") return null;
  return {
    status: "bledy",
    bledy: { _: [`Zapisane. Do publikacji brakuje jeszcze: ${braki.join(", ")}.`] },
    wartosci: {},
  };
}

/**
 * Krok 5: szczegóły lokalu.
 *
 * Osobna akcja od szczegółów usługodawcy, a nie jedna z rozgałęzieniem
 * w środku. Zestawy pytań nie mają ze sobą nic wspólnego poza tym, że
 * stoją na tym samym kroku, a wspólna akcja musiałaby zgadywać rodzaj
 * z zawartości formularza, czyli z wejścia. Rodzaj firmy jest w bazie
 * i tam go sprawdzamy.
 */
export async function zapiszKrokSzczegolowLokalu(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(szczegolyLokalu, dane);
  if (!wejscie.ok) return wejscie.stan;

  const widz = await widzKreatora();
  const szkic = await szkicAlboOdmowa(widz);
  if (!szkic.ok) return szkic.stan;

  const wynik = await zapiszSzczegolyLokalu(widz, szkic.companyId, wejscie.dane);
  if (!wynik.ok) return odmowa(wynik.powod);

  odswiezKatalog();
  return (await brakiPrzedPublikacja(widz, brakiLokalu(wejscie.dane))) ?? { status: "zapisano" };
}

/** Krok 5: szczegóły usługodawcy, razem z listą „co jest w cenie”. */
export async function zapiszKrokSzczegolowUslugodawcy(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = sprawdz(szczegolyUslugodawcy, dane);
  if (!wejscie.ok) return wejscie.stan;

  /*
   * Lista „co w cenie” jedzie jako wiele pól o tej samej nazwie, więc
   * bierzemy ją przez `getAll`, a nie przez `Object.fromEntries` jak resztę.
   * Ta druga droga zostawia z kilku pozycji wyłącznie ostatnią i robi to
   * po cichu: formularz z pięcioma pozycjami zapisuje jedną, bez błędu.
   *
   * Puste pozycje odsiewamy tutaj, bo człowiek zostawia puste wiersze
   * po skasowaniu treści, a nie po to, żeby zapisać pustą pozycję.
   */
  const wCenie = dane
    .getAll("wCenie")
    .map((w) => (typeof w === "string" ? w.trim() : ""))
    .filter((w) => w !== "");

  const pozycje = listaWCenie.safeParse(wCenie);
  if (!pozycje.success) {
    return bladPola("wCenie", pozycje.error.issues[0]?.message ?? "Popraw listę pozycji.");
  }

  const widz = await widzKreatora();
  const szkic = await szkicAlboOdmowa(widz);
  if (!szkic.ok) return szkic.stan;

  const wynik = await zapiszSzczegolyUslugodawcy(widz, szkic.companyId, wejscie.dane, pozycje.data);
  if (!wynik.ok) return odmowa(wynik.powod);

  odswiezKatalog();
  const braki = brakiUslugodawcy(wejscie.dane, pozycje.data.length);
  return (await brakiPrzedPublikacja(widz, braki)) ?? { status: "zapisano" };
}

export async function dodajWolnyTermin(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const companyId = dane.get("companyId");
  const data = dane.get("data");
  if (
    typeof companyId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(companyId) ||
    typeof data !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data)
  ) {
    return {
      status: "bledy",
      bledy: { _: ["Podaj poprawną datę wolnego terminu."] },
      wartosci: {},
    };
  }

  const widz = await widzKreatora();
  const zapis = await dodajWolnyTerminFirmy(widz, companyId, data);
  if (!zapis.ok) return odmowa(zapis.powod);

  revalidatePath("/moderacja");
  revalidatePath("/panel");
  return { status: "informacja", tresc: `Dodano wolny termin: ${data}.` };
}
