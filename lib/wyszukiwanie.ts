/**
 * Stan wyszukiwarki żyje w adresie, nie w pamięci komponentu.
 * Dzięki temu adres wklejony w nowej karcie daje ten sam wynik,
 * a formularz działa bez JavaScriptu jako zwykły GET.
 */
export interface KryteriaLokali {
  okazja?: string | null;
  rodzaj: string | null;
  miejscowosc: string | null;
  promienKm: number;
  goscie: number | null;
  cenaDoZl?: number | null;
  termin: string | null;
  /** Klucze cech dodatkowych (np. `nocleg`, `ogrod`, `parking`). Też w adresie. */
  udogodnienia: readonly string[];
}

export const PROMIENIE_KM = [0, 10, 25, 50] as const;
export const BUDZETY_ZA_OSOBE = [200, 300, 400, 600] as const;
const DOMYSLNY_PROMIEN_KM = 25;

export interface CechaLokalu {
  slug: string;
  nazwa: string;
  grupa: "Przestrzeń i nocleg" | "Zasady i kuchnia" | "Komfort i spotkania";
  szybka: boolean;
}

export const CECHY_LOKALU: readonly CechaLokalu[] = [
  { slug: "nocleg", nazwa: "Nocleg na miejscu", grupa: "Przestrzeń i nocleg", szybka: true },
  { slug: "ogrod", nazwa: "Ogród lub taras", grupa: "Przestrzeń i nocleg", szybka: true },
  { slug: "wylacznosc", nazwa: "Sala na wyłączność", grupa: "Przestrzeń i nocleg", szybka: true },
  { slug: "parking", nazwa: "Parking dla gości", grupa: "Zasady i kuchnia", szybka: true },
  { slug: "wlasny-alkohol", nazwa: "Własny alkohol", grupa: "Zasady i kuchnia", szybka: true },
  { slug: "wlasny-catering", nazwa: "Własny catering", grupa: "Zasady i kuchnia", szybka: false },
  { slug: "klimatyzacja", nazwa: "Klimatyzacja", grupa: "Komfort i spotkania", szybka: false },
  { slug: "dla-dzieci", nazwa: "Strefa dla dzieci", grupa: "Komfort i spotkania", szybka: false },
  {
    slug: "konferencje",
    nazwa: "Zaplecze konferencyjne",
    grupa: "Komfort i spotkania",
    szybka: false,
  },
] as const;

export function pobierzCecheLokalu(slug: string): CechaLokalu | undefined {
  return CECHY_LOKALU.find((c) => c.slug === slug);
}

/** Nazwy parametrów są krótkie, bo wchodzą w adres i w linki z okazji. */
export const PARAMETRY = {
  okazja: "okazja",
  rodzaj: "rodzaj",
  miejscowosc: "m",
  promien: "km",
  goscie: "goscie",
  cenaDo: "do",
  termin: "termin",
  udogodnienie: "u",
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
    okazja: jeden(parametry[PARAMETRY.okazja]),
    rodzaj: jeden(parametry[PARAMETRY.rodzaj]),
    miejscowosc: jeden(parametry[PARAMETRY.miejscowosc]),
    promienKm:
      promien !== null && PROMIENIE_KM.includes(promien as (typeof PROMIENIE_KM)[number])
        ? promien
        : DOMYSLNY_PROMIEN_KM,
    goscie: liczba(parametry[PARAMETRY.goscie]),
    cenaDoZl: cenaDo !== null && cenaDo > 0 ? cenaDo : null,
    termin: jeden(parametry[PARAMETRY.termin]),
    udogodnienia: wiele(parametry[PARAMETRY.udogodnienie]),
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
    (kryteria.okazja ?? null) !== null ||
    kryteria.rodzaj !== null ||
    kryteria.miejscowosc !== null ||
    kryteria.goscie !== null ||
    (kryteria.cenaDoZl ?? null) !== null ||
    kryteria.termin !== null ||
    kryteria.udogodnienia.length > 0
  );
}

function bazoweParametry(kryteria: KryteriaLokali): URLSearchParams {
  const parametry = new URLSearchParams();
  if (kryteria.okazja) parametry.set(PARAMETRY.okazja, kryteria.okazja);
  if (kryteria.rodzaj !== null) parametry.set(PARAMETRY.rodzaj, kryteria.rodzaj);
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
  return `/lokale?${parametry.toString()}`;
}

/** Zwraca adres zachowujący główne pola wyszukiwarki, ale czyszczący wybrane cechy szczegółowe. */
export function adresBezCechSzczegolowych(kryteria: KryteriaLokali): string {
  const parametry = bazoweParametry(kryteria);
  const query = parametry.toString();
  return query ? `/lokale?${query}` : "/lokale";
}
