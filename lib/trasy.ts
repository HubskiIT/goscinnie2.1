/**
 * Jedyne miejsce, w którym żyją adresy serwisu.
 * Komponenty nie składają ścieżek z kawałków tekstu.
 */
import type { RolaKonta } from "@/lib/db/queries/konto";
export const TRASY = {
  glowna: "/",
  lokale: "/lokale",
  uslugodawcy: "/uslugodawcy",
  zlecenia: "/zlecenia",
  dodajZlecenie: "/dodaj-zlecenie",
  krotkaLista: "/krotka-lista",
  imprezy: "/imprezy",
  /** Zgłoszenie imprezy bez konta. */
  zglosImpreze: "/zglos-impreze",
  poradnik: "/poradnik",
  dlaFirm: "/dla-firm",
  cennik: "/cennik",
  /** Definicja podmiotu dla wyszukiwarki i dla człowieka, patrz lib/seo.ts. */
  oNas: "/o-nas",
  kontakt: "/kontakt",
  regulamin: "/regulamin",
  politykaPrywatnosci: "/polityka-prywatnosci",
  logowanie: "/logowanie",
  /** Rozdroże: firma albo klient. Tu prowadzi każde ogólne „załóż konto". */
  rejestracja: "/rejestracja",
  rejestracjaKlienta: "/rejestracja/klient",
  rejestracjaFirmy: "/rejestracja-firmy",
  panel: "/panel",
  panelProfil: "/panel/profil",
  panelAbonament: "/panel/abonament",
  moje: "/moje",
  wiadomosci: "/wiadomosci",
} as const;

/** Drugi krok kreatora, czyli pierwszy po założeniu konta. */
export const KREATOR_KROK_2 = `${TRASY.rejestracjaFirmy}?krok=2`;

/**
 * Dokąd odesłać człowieka po potwierdzeniu adresu kodem z maila.
 *
 * Wcześniej była tu stała prowadząca zawsze do kreatora firmy, bo inna droga
 * do konta nie istniała. Klient, który potwierdzał adres, lądował na ekranie
 * „Dodaj swoją firmę do katalogu".
 *
 * Nieznana rola i brak odczytu prowadzą na `/moje`. To jest właściwy kierunek
 * pomyłki: `/moje` niczego nie odsłania i nie zaczyna żadnego procesu,
 * a kreator firmy wyglądałby jak polecenie założenia firmy.
 */
export function trasaPoWeryfikacji(rola: RolaKonta | null): string {
  return rola === "company_owner" ? KREATOR_KROK_2 : TRASY.moje;
}

/**
 * Waliduje parametr `?powrot=`, dopuszczając wyłącznie względne ścieżki
 * wewnętrzne (zaczynające się od `/`, ale nie `//`), aby wykluczyć open-redirect.
 */
export function bezpiecznyPowrot(wartosc: unknown): string | null {
  if (typeof wartosc !== "string") return null;
  const przycieta = wartosc.trim();
  if (!przycieta.startsWith("/") || przycieta.startsWith("//")) return null;
  return przycieta;
}

export const firma = (slug: string) => `/f/${slug}`;
/** Logowanie albo rejestracja klienta z powrotem pod wskazany adres. */
export const zPowrotem = (trasa: string, powrot: string) =>
  `${trasa}?powrot=${encodeURIComponent(powrot)}`;
export const zapytanieDoFirmy = (slug: string) => `/f/${slug}/zapytanie`;
/** Odbiór profilu przez lokal. Adres z zaproszeń, poza mapą strony i poza indeksem. */
export const przejecieProfilu = (slug: string) => `/f/${slug}/przejmij`;

/**
 * Przejście z profilu dalej: na stronę lokalu, w telefon, w trasę dojazdu.
 *
 * Prowadzi przez nasz adres, a nie wprost do lokalu, żeby dało się policzyć,
 * ile ruchu mu przysyłamy. Uzasadnienie stoi w app/(publiczne)/wyjscie.
 */
export const wyjscie = (slug: string, cel: "strona" | "mapa" | "impreza", imprezaSlug?: string) => {
  const parametry = new URLSearchParams({ cel });
  if (imprezaSlug) parametry.set("impreza", imprezaSlug);
  return `/wyjscie/${slug}?${parametry.toString()}`;
};
export const impreza = (slug: string) => `/imprezy/${slug}`;
export const wpisPoradnika = (slug: string) => `/poradnik/${slug}`;
/*
 * Węzeł okazji w poradniku. Dwa segmenty, więc nie zasłania `/poradnik/[slug]`;
 * segment stały „okazja" wygrywa z dynamicznym tylko dla samego siebie, a wpisu
 * o slugu „okazja" nie ma i mieć nie będzie.
 */
export const poradnikOkazji = (okazja: string) => `/poradnik/okazja/${okazja}`;
export const zlecenie = (id: string) => `/zlecenia/${id}`;
export const okazja = (nazwa: string) => `/okazje/${nazwa}`;
export const okazjaWg = (nazwa: string, miejscowosc: string) => `/okazje/${nazwa}/${miejscowosc}`;
export const lokaleWg = (rodzaj: string, miejscowosc: string) => `/lokale/${rodzaj}/${miejscowosc}`;
export const uslugodawcyKategoria = (kategoria: string) => `/uslugodawcy/${kategoria}`;
export const uslugodawcyWg = (kategoria: string, miejscowosc: string) =>
  `/uslugodawcy/${kategoria}/${miejscowosc}`;
