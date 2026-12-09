/**
 * Stan wyszukiwarki żyje w adresie, nie w pamięci komponentu.
 * Dzięki temu adres wklejony w nowej karcie daje ten sam wynik,
 * a formularz działa bez JavaScriptu jako zwykły GET.
 */
export interface KryteriaLokali {
  rodzaj: string | null;
  /** Slug okazji ze słownika content/okazje.ts albo `null`. */
  okazja: string | null;
  miejscowosc: string | null;
  promienKm: number;
  goscie: number | null;
  cenaDoZl?: number | null;
  termin: string | null;
  /** Klucze cech dodatkowych (np. `nocleg`, `ogrod`, `parking`). Też w adresie. */
  udogodnienia: readonly string[];
  /**
   * Cechy sali ze słownika content/wyposazenie-sal.ts: rzutnik, wi-fi,
   * światło dzienne. Dotyczą sali, nie obiektu, i pokazują się w pasku
   * dopiero przy okazji konferencyjnej.
   */
  cechySal: readonly string[];
}

export const PROMIENIE_KM = [0, 10, 25, 50] as const;
export const BUDZETY_ZA_OSOBE = [200, 300, 400, 600] as const;
const DOMYSLNY_PROMIEN_KM = 25;

/** Nazwy parametrów są krótkie, bo wchodzą w adres i w linki z okazji. */
export const PARAMETRY = {
  rodzaj: "rodzaj",
  okazja: "okazja",
  miejscowosc: "m",
  promien: "km",
  goscie: "goscie",
  cenaDo: "do",
  termin: "termin",
  udogodnienie: "u",
  cechaSali: "s",
} as const;

type Wejscie = Record<string, string | string[] | undefined>;

function jeden(wartosc: string | string[] | undefined): string | null {
  if (wartosc === undefined) return null;
  const tekst = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  if (tekst === undefined) return null;
  const przyciete = tekst.trim();
  return przyciete === "" ? null : przyciete;
}

function liczba(wartosc: string | string[] | undefined): number | null {
  const tekst = jeden(wartosc);
  if (tekst === null) return null;
  const n = Number.parseInt(tekst, 10);
  return Number.isNaN(n) ? null : n;
}

function wiele(wartosc: string | string[] | undefined): readonly string[] {
  if (wartosc === undefined) return [];
  const lista = Array.isArray(wartosc) ? wartosc : [wartosc];
  return lista.map((t) => t.trim()).filter((t) => t !== "");
}

export function odczytajKryteria(parametry: Wejscie): KryteriaLokali {
  const promien = liczba(parametry[PARAMETRY.promien]);
  const cenaDo = liczba(parametry[PARAMETRY.cenaDo]);
  return {
    rodzaj: jeden(parametry[PARAMETRY.rodzaj]),
    okazja: jeden(parametry[PARAMETRY.okazja]),
    miejscowosc: jeden(parametry[PARAMETRY.miejscowosc]),
    promienKm:
      promien !== null && PROMIENIE_KM.includes(promien as (typeof PROMIENIE_KM)[number])
        ? promien
        : DOMYSLNY_PROMIEN_KM,
    goscie: liczba(parametry[PARAMETRY.goscie]),
    cenaDoZl: cenaDo !== null && cenaDo > 0 ? cenaDo : null,
    termin: jeden(parametry[PARAMETRY.termin]),
    udogodnienia: wiele(parametry[PARAMETRY.udogodnienie]),
    cechySal: wiele(parametry[PARAMETRY.cechaSali]),
  };
}

/**
 * Czy człowiek cokolwiek zawęził.
 *
 * `promienKm` celowo się tu nie liczy: ma wartość domyślną, więc jest ustawiony
 * zawsze, także wtedy, gdy nikt go nie dotknął.
 */
export function czySaFiltry(kryteria: KryteriaLokali): boolean {
  return (
    kryteria.rodzaj !== null ||
    kryteria.okazja !== null ||
    kryteria.miejscowosc !== null ||
    kryteria.goscie !== null ||
    (kryteria.cenaDoZl ?? null) !== null ||
    kryteria.termin !== null ||
    kryteria.udogodnienia.length > 0 ||
    kryteria.cechySal.length > 0
  );
}

function bazoweParametry(kryteria: KryteriaLokali): URLSearchParams {
  const parametry = new URLSearchParams();
  if (kryteria.rodzaj !== null) parametry.set(PARAMETRY.rodzaj, kryteria.rodzaj);
  if (kryteria.okazja !== null) parametry.set(PARAMETRY.okazja, kryteria.okazja);
  if (kryteria.miejscowosc !== null) parametry.set(PARAMETRY.miejscowosc, kryteria.miejscowosc);
  parametry.set(PARAMETRY.promien, String(kryteria.promienKm));
  if (kryteria.goscie !== null) parametry.set(PARAMETRY.goscie, String(kryteria.goscie));
  if (kryteria.cenaDoZl) parametry.set(PARAMETRY.cenaDo, String(kryteria.cenaDoZl));
  if (kryteria.termin !== null) parametry.set(PARAMETRY.termin, kryteria.termin);
  return parametry;
}

/** Buduje adres listy z przełączoną jedną cechą szczegółową. Filtr to link, nie przycisk. */
export function adresZPrzelaczonym(kryteria: KryteriaLokali, udogodnienie: string): string {
  const parametry = bazoweParametry(kryteria);
  const wybrane = kryteria.udogodnienia.includes(udogodnienie)
    ? kryteria.udogodnienia.filter((u) => u !== udogodnienie)
    : [...kryteria.udogodnienia, udogodnienie];
  for (const u of wybrane) parametry.append(PARAMETRY.udogodnienie, u);
  for (const c of kryteria.cechySal) parametry.append(PARAMETRY.cechaSali, c);
  return `/lokale?${parametry.toString()}`;
}

/** Buduje adres listy z przełączoną jedną cechą sali. */
export function adresZPrzelaczonaCechaSali(kryteria: KryteriaLokali, cecha: string): string {
  const parametry = bazoweParametry(kryteria);
  for (const u of kryteria.udogodnienia) parametry.append(PARAMETRY.udogodnienie, u);
  const wybrane = kryteria.cechySal.includes(cecha)
    ? kryteria.cechySal.filter((c) => c !== cecha)
    : [...kryteria.cechySal, cecha];
  for (const c of wybrane) parametry.append(PARAMETRY.cechaSali, c);
  return `/lokale?${parametry.toString()}`;
}

/** Zwraca adres zachowujący główne pola wyszukiwarki, ale czyszczący wybrane cechy szczegółowe. */
export function adresBezCechSzczegolowych(kryteria: KryteriaLokali): string {
  const parametry = bazoweParametry(kryteria);
  const query = parametry.toString();
  return query ? `/lokale?${query}` : "/lokale";
}
