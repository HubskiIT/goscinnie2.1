/**
 * Przenoszenie intencji klienta między wyszukiwarką, stroną imprezy,
 * kartą lokalu i formularzami zapytania oraz zlecenia.
 *
 * Klient raz podaje miejscowość, termin albo liczbę osób — kolejne ekrany
 * odczytują te dane z adresu i podstawiają do pól, zamiast prosić o nie
 * od zera.
 */
import { PARAMETRY } from "@/lib/wyszukiwanie";

type SuroweParametry = Record<string, string | string[] | undefined>;

export interface KontekstZapytania {
  impreza: string | null;
  termin: string | null;
  goscie: number | null;
  wiadomosc: string | null;
}

const WZORZEC_DATY = /^\d{4}-\d{2}-\d{2}$/;
const MAKS_GOSCI = 5000;

function pierwszy(wartosc: string | string[] | undefined): string | null {
  if (wartosc === undefined) return null;
  const tekst = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  if (tekst === undefined) return null;
  const przyciete = tekst.trim();
  return przyciete === "" ? null : przyciete;
}

export function odczytajDateZAdresu(wartosc: string | string[] | undefined): string | null {
  const tekst = pierwszy(wartosc);
  if (tekst === null || !WZORZEC_DATY.test(tekst)) return null;
  return tekst;
}

export function odczytajGosciZAdresu(wartosc: string | string[] | undefined): number | null {
  const tekst = pierwszy(wartosc);
  if (tekst === null) return null;
  const liczba = Number.parseInt(tekst, 10);
  if (!Number.isFinite(liczba) || liczba < 1 || liczba > MAKS_GOSCI) return null;
  return liczba;
}

export function budujWiadomoscOImprezie(
  nazwaImprezy: string,
  data: string | null,
  goscie: number | null,
): string {
  const czystaNazwa = nazwaImprezy.trim();
  const czescGosci = goscie !== null ? ` dla ${goscie} os.` : "";
  const czescDaty = data !== null ? ` (${data})` : "";
  return `Dzień dobry, pytam o dostępność miejsc${czescGosci} na wydarzenie „${czystaNazwa}”${czescDaty}. Proszę o informację o wolnych miejscach i warunkach rezerwacji.`;
}

export function odczytajKontekstZapytania(parametry: SuroweParametry): KontekstZapytania {
  const impreza = pierwszy(parametry.impreza)?.slice(0, 160) ?? null;
  const termin = odczytajDateZAdresu(parametry[PARAMETRY.termin] ?? parametry.data);
  const goscie = odczytajGosciZAdresu(parametry[PARAMETRY.goscie] ?? parametry.osoby);
  const jawnaWiadomosc = pierwszy(parametry.wiadomosc)?.slice(0, 1500) ?? null;

  const wiadomosc =
    jawnaWiadomosc ?? (impreza !== null ? budujWiadomoscOImprezie(impreza, termin, goscie) : null);

  return { impreza, termin, goscie, wiadomosc };
}

export function adresZapytaniaZImprezy(
  slugFirmy: string,
  dane: { nazwaImprezy: string; data: string; goscie: number },
): string {
  const parametry = new URLSearchParams();
  parametry.set("impreza", dane.nazwaImprezy);
  if (WZORZEC_DATY.test(dane.data)) parametry.set(PARAMETRY.termin, dane.data);
  if (dane.goscie >= 1 && dane.goscie <= MAKS_GOSCI) {
    parametry.set(PARAMETRY.goscie, String(Math.floor(dane.goscie)));
  }
  return `/f/${slugFirmy}/zapytanie?${parametry.toString()}`;
}

export function adresProfiluZKontekstem(
  slugFirmy: string,
  kryteria: { termin: string | null; goscie: number | null },
): string {
  const parametry = new URLSearchParams();
  if (kryteria.termin !== null && WZORZEC_DATY.test(kryteria.termin)) {
    parametry.set(PARAMETRY.termin, kryteria.termin);
  }
  if (kryteria.goscie !== null && kryteria.goscie >= 1 && kryteria.goscie <= MAKS_GOSCI) {
    parametry.set(PARAMETRY.goscie, String(kryteria.goscie));
  }
  const zapytanie = parametry.toString();
  return zapytanie ? `/f/${slugFirmy}?${zapytanie}` : `/f/${slugFirmy}`;
}

export function adresDodajZlecenieZKontekstem(dane: {
  okazja?: string | null;
  miejscowosc?: string | null;
  goscie?: number | null;
  termin?: string | null;
  opis?: string | null;
}): string {
  const parametry = new URLSearchParams();
  if (dane.okazja) parametry.set("okazja", dane.okazja);
  if (dane.miejscowosc) parametry.set(PARAMETRY.miejscowosc, dane.miejscowosc);
  if (dane.goscie !== undefined && dane.goscie !== null && dane.goscie >= 1) {
    parametry.set(PARAMETRY.goscie, String(dane.goscie));
  }
  if (dane.termin && WZORZEC_DATY.test(dane.termin)) {
    parametry.set(PARAMETRY.termin, dane.termin);
  }
  if (dane.opis) parametry.set("opis", dane.opis.slice(0, 1500));
  const zapytanie = parametry.toString();
  return zapytanie ? `/dodaj-zlecenie?${zapytanie}` : "/dodaj-zlecenie";
}
