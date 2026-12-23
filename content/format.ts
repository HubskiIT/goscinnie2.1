const ZLOTE = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
  maximumFractionDigits: 0,
});

/**
 * Strefa wszystkich dat w serwisie.
 *
 * Bez niej data imprezy zależała od strefy czytającego: „2026-12-31” to
 * północ UTC, więc w Ameryce, gdzie stoi część robotów Google, strona
 * pokazywała 30 grudnia obok danych strukturalnych z 31 grudnia.
 */
const STREFA = "Europe/Warsaw";

const DATA_DLUGA = new Intl.DateTimeFormat("pl-PL", {
  timeZone: STREFA,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const DZIEN_TYGODNIA = new Intl.DateTimeFormat("pl-PL", { timeZone: STREFA, weekday: "long" });

/** Ceny trzymamy w groszach, tak jak zrobi to baza. Formatujemy dopiero na wyjściu. */
export function zlote(grosze: number): string {
  return ZLOTE.format(grosze / 100);
}

/** Napis przy imprezie bez ceny, którą lokal ogłosił jako darmową. */
export const WSTEP_WOLNY = "wstęp wolny";

/**
 * Napis przy imprezie, której ceny nie znamy: wpisał ją import z ogłoszenia
 * bez ceny. Nie „wstęp wolny”, bo tego nikt nie powiedział.
 */
export const CENA_U_ORGANIZATORA = "cena u organizatora";

/**
 * Czy dzień `RRRR-MM-DD` już minął, liczony w polskiej strefie.
 * Dzisiejszy dzień jeszcze nie minął.
 */
export function minalDzien(iso: string, teraz: Date = new Date()): boolean {
  const dzis = new Intl.DateTimeFormat("sv-SE", { timeZone: STREFA }).format(teraz);
  return iso < dzis;
}

export function dataDluga(iso: string): string {
  return DATA_DLUGA.format(new Date(iso));
}

/**
 * Polska odmiana rzeczownika po liczbie: „1 obiekt”, „2 obiekty”, „0 obiektów”.
 *
 * Powstała z prostego `ile === 1 ? "obiekt" : "obiekty"`, rozsianego po
 * ekranach. Ten zapis jest poprawny dokładnie dla jedynki i dla dwójki, a
 * pusty katalog, czyli stan, w którym serwis startuje i w którym odwiedza go
 * pierwszy prawdziwy użytkownik, pokazywał **„0 obiekty”**.
 *
 * Reguła, wbrew wrażeniu, nie jest uznaniowa: forma mnoga druga wchodzi dla
 * końcówek 2, 3 i 4, ale nie dla nastek, bo „12 obiekty” jest błędne, a
 * „22 obiekty” poprawne.
 */
export function odmiana(ile: number, jeden: string, kilka: string, wiele: string): string {
  if (ile === 1) return jeden;

  const setki = ile % 100;
  if (setki >= 12 && setki <= 14) return wiele;

  const jednosci = ile % 10;
  return jednosci >= 2 && jednosci <= 4 ? kilka : wiele;
}

/** Dzień tygodnia liczony z daty, żeby nie rozjechał się z nią jak w prototypie. */
export function dzienTygodnia(iso: string): string {
  return DZIEN_TYGODNIA.format(new Date(iso));
}

const DATA_KROTKA = new Intl.DateTimeFormat("pl-PL", {
  timeZone: STREFA,
  day: "numeric",
  month: "long",
});

/** „31 grudnia”, bez roku. Na kartach rok jest oczywisty z kontekstu. */
export function dataKrotka(iso: string): string {
  return DATA_KROTKA.format(new Date(iso));
}

const DZIEN_MIESIACA = new Intl.DateTimeFormat("pl-PL", { timeZone: STREFA, day: "numeric" });
const MIESIAC_SKROT = new Intl.DateTimeFormat("pl-PL", { timeZone: STREFA, month: "short" });

/** „31”, do kafelka z datą. */
export function dzienMiesiaca(iso: string): string {
  return DZIEN_MIESIACA.format(new Date(iso));
}

/** „gru”, do kafelka z datą. */
export function miesiacSkrot(iso: string): string {
  return MIESIAC_SKROT.format(new Date(iso));
}

/** Co karta lokalu pokazuje w miejscu ceny. */
export type CenaNaKarcie = {
  /** Duży napis, na przykład „od 180 zł” albo „Sylwester od 499 zł”. */
  glowna: string;
  /** Mały dopisek pod spodem, na przykład „za osobę, 31 grudnia”. */
  dopisek: string | null;
};

/**
 * Cena na karcie lokalu.
 *
 * Kolejność źródeł: własna cena od lokalu, potem cena biletu najbliższej
 * imprezy, potem sama data imprezy. Gdy nie ma żadnego z nich, zwracamy
 * `null` i karta nie pokazuje ceny wcale. Wielki napis „Cena niepodana”
 * na każdej karcie przeczył obietnicy ze strony głównej i niczego klientowi
 * nie mówił.
 */
export function cenaNaKarcie(lokal: {
  cenaOdGrosze: number | null;
  jednostkaCeny: string;
  najblizszaImpreza?: { okazja: string; data: string; cenaGrosze: number | null } | null;
}): CenaNaKarcie | null {
  if (lokal.cenaOdGrosze !== null) {
    return { glowna: `od ${zlote(lokal.cenaOdGrosze)}`, dopisek: lokal.jednostkaCeny || null };
  }
  const impreza = lokal.najblizszaImpreza;
  if (!impreza) return null;
  // Zero nie jest ceną do pokazania: „Sylwester od 0 zł” brzmi jak błąd.
  if (impreza.cenaGrosze !== null && impreza.cenaGrosze > 0) {
    return {
      glowna: `${impreza.okazja} od ${zlote(impreza.cenaGrosze)}`,
      dopisek: `za osobę, ${dataKrotka(impreza.data)}`,
    };
  }
  return { glowna: `${impreza.okazja}, ${dataKrotka(impreza.data)}`, dopisek: "cena u lokalu" };
}

/**
 * Pierwsze zdanie albo dwa z opisu, do karty w katalogu.
 *
 * Tniemy na granicy zdania, a gdy pierwsze zdanie jest za długie, na granicy
 * słowa z wielokropkiem. Pełny opis zostaje na profilu.
 */
export function zajawka(opis: string, maksZnakow = 170): string {
  const tekst = opis.split("\n\n")[0]?.trim() ?? "";
  if (tekst.length <= maksZnakow) return tekst;
  const zdania = tekst.match(/[^.!?]+[.!?]+/g) ?? [];
  let wynik = "";
  for (const zdanie of zdania) {
    if ((wynik + zdanie).trim().length > maksZnakow) break;
    wynik += zdanie;
  }
  if (wynik.trim().length > 0) return wynik.trim();
  const uciete = tekst.slice(0, maksZnakow);
  return `${uciete.slice(0, uciete.lastIndexOf(" "))}…`;
}
