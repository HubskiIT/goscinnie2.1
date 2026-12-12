import {
  bezZnakow,
  type Miejscowosc,
  pobierzMiejscowosc,
  podpowiedzMiejscowosci,
} from "@/content/miejscowosci";
import { type Lokal, pobierzLokale, type Uslugodawca } from "@/content/ogloszenia";
import { UDOGODNIENIA } from "@/content/udogodnienia";
import { pobierzCecheSali } from "@/content/wyposazenie-sal";
import { salaDlaIluGosci } from "@/lib/sale";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";

/**
 * Filtrowanie po stronie serwera. Ta część sięga po plik z miejscowościami,
 * więc nie może trafić do paczki przeglądarki i stoi osobno od lib/wyszukiwanie.ts.
 */

const PROMIEN_ZIEMI_KM = 6371;

export function odlegloscKm(
  aSzerokosc: number,
  aDlugosc: number,
  bSzerokosc: number,
  bDlugosc: number,
): number {
  const naRadiany = (stopnie: number) => (stopnie * Math.PI) / 180;
  const roznicaSzerokosci = naRadiany(bSzerokosc - aSzerokosc);
  const roznicaDlugosci = naRadiany(bDlugosc - aDlugosc);
  const a =
    Math.sin(roznicaSzerokosci / 2) ** 2 +
    Math.cos(naRadiany(aSzerokosc)) *
      Math.cos(naRadiany(bSzerokosc)) *
      Math.sin(roznicaDlugosci / 2) ** 2;
  return 2 * PROMIEN_ZIEMI_KM * Math.asin(Math.sqrt(a));
}

export function dopasujMiejscowosc(wartosc: string | null): Miejscowosc | null {
  if (wartosc === null) return null;
  const poSlugu = pobierzMiejscowosc(wartosc);
  if (poSlugu !== undefined) return poSlugu;
  const dokladne = podpowiedzMiejscowosci(wartosc, 8).find(
    (m) => bezZnakow(m.nazwa) === bezZnakow(wartosc),
  );
  return dokladne ?? podpowiedzMiejscowosci(wartosc, 1)[0] ?? null;
}

function cenaPorownawczaGrosze(lokal: Lokal): number | null {
  if (lokal.cenaOdGrosze !== null) return lokal.cenaOdGrosze;
  return lokal.najblizszaImpreza?.cenaGrosze ?? null;
}

/**
 * Czy obiekt ma salę ze wszystkimi żądanymi cechami.
 *
 * JEDNA SALA MUSI MIEĆ WSZYSTKO. Hotel z salą konferencyjną z rzutnikiem
 * i osobną salą balową z nagłośnieniem nie spełnia warunku „rzutnik
 * i nagłośnienie”: organizator wynajmuje jedną salę, a nie obiekt. Suma po
 * salach odpowiadałaby na pytanie, którego nikt nie zadał.
 */
function maSaleZCechami(lokal: Lokal, cechy: readonly string[]): boolean {
  if (cechy.length === 0) return true;
  return lokal.sale.some((sala) =>
    cechy.every((slug) => pobierzCecheSali(slug)?.czyMa(sala) === true),
  );
}

/**
 * Czy o tych cechach w ogóle wiadomo cokolwiek przy tym lokalu.
 *
 * Lokal bez opisanych sal nie wie nic. Lokal, którego sale są opisane,
 * ale żadna nie odpowiedziała na to konkretne pytanie, też nie wie.
 * W obu przypadkach nie wypada z wyników, tylko schodzi pod nie.
 */
function cechySalZnane(lokal: Lokal, cechy: readonly string[]): boolean {
  if (lokal.sale.length === 0) return false;
  return cechy.every((slug) => {
    const cecha = pobierzCecheSali(slug);
    return cecha !== undefined && lokal.sale.some((sala) => cecha.czyOdpowiedziala(sala));
  });
}

/**
 * Czy obiekt przyjmie tylu gości.
 *
 * Pyta o SALE, a nie o obiekt, i to jest sedno zmiany. Hotel z salami na 40,
 * 120 i 450 osób ma w `companies` pojemność 450. Szukający sali na pięćdziesiąt
 * osób dostawał odpowiedź „nie”, bo 450 to nie 50, choć sala na 120 jest
 * dokładnie tym, czego szukał. Wystarczy, że **którakolwiek** sala się nadaje.
 *
 * Gdy lokal nie opisał sal, zostaje stara ścieżka: pojemność z karty firmy.
 * Tak ma dziś każdy wpis z pozyskań i nie wolno ich przez to wyciąć.
 */
function przyjmieGosci(lokal: Lokal, goscie: number): boolean {
  if (lokal.sale.length > 0) return salaDlaIluGosci(lokal.sale, goscie) !== null;
  if (lokal.pojemnoscMax !== null && lokal.pojemnoscMax < goscie) return false;
  if (lokal.pojemnoscMin !== null && lokal.pojemnoscMin > goscie) return false;
  return true;
}

/** Domyślny promień dla usługodawcy bez podanego `zasiegDojazduKm`, w km. */
const DOMYSLNY_ZASIEG_USLUGODAWCY_KM = 50;

/**
 * Dopasowuje usługodawców z danej kategorii do wybranej miejscowości.
 *
 * W przeciwieństwie do lokalu, usługodawca dojeżdża do klienta: pasuje firma
 * z tego samego miasta, z okolicy mieszczącej się w jej zasięgu dojazdu
 * (albo w domyślnym promieniu 50 km) oraz usługodawca obsługujący całą Polskę.
 * Lokalni wykonawcy idą przed ogólnopolskimi.
 */
export function filtrujUslugodawcowWgMiejscowosci(
  uslugodawcy: readonly Uslugodawca[],
  miasto: Miejscowosc,
): Uslugodawca[] {
  const zRankingiem: { u: Uslugodawca; priorytet: number; dystans: number }[] = [];

  for (const u of uslugodawcy) {
    if (u.miejscowosc.slug === miasto.slug) {
      zRankingiem.push({ u, priorytet: 0, dystans: 0 });
      continue;
    }

    const calaPolska = /ca[łl][aeą]\s*polsk|ca[łl]y\s*kraj/i.test(u.opis);
    const tutaj = pobierzMiejscowosc(u.miejscowosc.slug);
    const dystans =
      tutaj !== undefined &&
      tutaj.szerokosc !== null &&
      tutaj.dlugosc !== null &&
      miasto.szerokosc !== null &&
      miasto.dlugosc !== null
        ? odlegloscKm(miasto.szerokosc, miasto.dlugosc, tutaj.szerokosc, tutaj.dlugosc)
        : Number.POSITIVE_INFINITY;
    const zasieg = u.zasiegDojazduKm ?? DOMYSLNY_ZASIEG_USLUGODAWCY_KM;

    if (dystans <= zasieg) {
      zRankingiem.push({ u, priorytet: 1, dystans });
    } else if (calaPolska) {
      zRankingiem.push({ u, priorytet: 2, dystans });
    }
  }

  return zRankingiem
    .sort((a, b) => a.priorytet - b.priorytet || a.dystans - b.dystans)
    .map((w) => w.u);
}

/** Kryteria bez udogodnień: rodzaj, pojemność i okolica. */
function pasujePoza(
  lokal: Lokal,
  kryteria: KryteriaLokali,
  szukana: Miejscowosc | null,
  promienKm: number,
): boolean {
  if (kryteria.rodzaj !== null && lokal.rodzaj !== kryteria.rodzaj) return false;

  if (kryteria.goscie !== null && !przyjmieGosci(lokal, kryteria.goscie)) return false;

  if (kryteria.cenaDoZl !== null && kryteria.cenaDoZl !== undefined) {
    const cena = cenaPorownawczaGrosze(lokal);
    if (cena === null || cena > kryteria.cenaDoZl * 100) return false;
  }

  if (szukana === null) return true;
  if (promienKm === 0) return lokal.miejscowosc.slug === szukana.slug;

  const tutaj = pobierzMiejscowosc(lokal.miejscowosc.slug);
  if (
    tutaj === undefined ||
    tutaj.szerokosc === null ||
    tutaj.dlugosc === null ||
    szukana.szerokosc === null ||
    szukana.dlugosc === null
  ) {
    // Brak współrzędnych po którejś stronie: nie wycinamy wpisu po cichu.
    return true;
  }
  return (
    odlegloscKm(szukana.szerokosc, szukana.dlugosc, tutaj.szerokosc, tutaj.dlugosc) <= promienKm
  );
}

export interface WynikLokali {
  /** Lokale spełniające wszystkie kryteria, łącznie z udogodnieniami. */
  lokale: readonly Lokal[];
  /**
   * Lokale, które spełniają resztę kryteriów, a o zaznaczonych udogodnieniach
   * **nic nie wiadomo**, bo firma nie wypełniła szczegółów.
   *
   * DLACZEGO NIE WYCINAMY ICH PO CICHU. Wszystkie wpisy z pierwszej fali
   * pozyskań mają `venue_details` puste, bo moduł pozyskań zapisuje opis,
   * zdjęcia i pojemność, a o parking nie pyta nikogo. W dniu, w którym filtr
   * udogodnień zaczął działać naprawdę, wycięcie pustych pól skasowałoby
   * z wyników niemal cały katalog, a odwiedzający zobaczyłby, że w jego
   * mieście nie ma ani jednej sali z parkingiem. To nieprawda: nie wiadomo.
   *
   * Pusta lista, gdy nikt nie zaznaczył żadnego udogodnienia. Wtedy nie ma
   * czego nie wiedzieć.
   */
  bezDanych: readonly Lokal[];
}

/**
 * @param zBazy firmy opublikowane przez kreator (lib/katalog.ts). Idą przed
 * przykładowymi ogłoszeniami, bo to one są prawdziwe.
 */
export function wyszukajLokale(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
  promienKm: number = kryteria.promienKm,
): WynikLokali {
  const szukana = dopasujMiejscowosc(kryteria.miejscowosc);
  const kandydaci = [...zBazy, ...pobierzLokale()].filter((lokal) =>
    pasujePoza(lokal, kryteria, szukana, promienKm),
  );

  if (
    kryteria.udogodnienia.length === 0 &&
    kryteria.okazja === null &&
    kryteria.cechySal.length === 0
  ) {
    return { lokale: kandydaci, bezDanych: [] };
  }

  const lokale: Lokal[] = [];
  const bezDanych: Lokal[] = [];
  for (const lokal of kandydaci) {
    const maUdogodnienia = kryteria.udogodnienia.every((u) => lokal.udogodnienia.includes(u));
    const przyjmujeOkazje = kryteria.okazja === null || lokal.okazje.includes(kryteria.okazja);
    const maSale = maSaleZCechami(lokal, kryteria.cechySal);

    if (maUdogodnienia && przyjmujeOkazje && maSale) {
      lokale.push(lokal);
      continue;
    }

    /*
     * „Nie wiadomo” liczy się osobno dla każdego kryterium. Lokal, który
     * odpowiedział na udogodnienia i nie odpowiedział na okazje, jest
     * niewiadomy tylko w tym drugim; lokal, który jawnie nie przyjmuje
     * wesel, nie jest niewiadomy wcale i wypada.
     */
    const niewiadomeUdogodnienia = !maUdogodnienia && !lokal.szczegolyZnane;
    const niewiadomaOkazja = !przyjmujeOkazje && !lokal.okazjeZnane;
    const niewiadomeSale = !maSale && !cechySalZnane(lokal, kryteria.cechySal);
    const odpadlZPowodu =
      (!maUdogodnienia && !niewiadomeUdogodnienia) ||
      (!przyjmujeOkazje && !niewiadomaOkazja) ||
      (!maSale && !niewiadomeSale);

    if (!odpadlZPowodu) bezDanych.push(lokal);
  }
  return { lokale, bezDanych };
}

/**
 * Ile lokali ma dane udogodnienie, przy pozostałych kryteriach bez zmian.
 *
 * Po co: pigułka filtru, która da zero wyników, ma być widoczna jako zero,
 * zanim ktoś w nią kliknie, a pigułka bez pokrycia w danych nie ma po co
 * istnieć. Liczymy przy wyłączonym filtrze udogodnień, bo inaczej każda
 * pigułka poza zaznaczonymi pokazywałaby zero i nie dałoby się dołożyć
 * drugiego warunku.
 */
export function policzUdogodnienia(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
  promienKm: number = kryteria.promienKm,
): Record<string, number> {
  const szukana = dopasujMiejscowosc(kryteria.miejscowosc);
  const liczniki: Record<string, number> = {};
  for (const udogodnienie of UDOGODNIENIA) liczniki[udogodnienie.slug] = 0;

  for (const lokal of [...zBazy, ...pobierzLokale()]) {
    if (!pasujePoza(lokal, kryteria, szukana, promienKm)) continue;
    for (const slug of lokal.udogodnienia) {
      const ile = liczniki[slug];
      if (ile !== undefined) liczniki[slug] = ile + 1;
    }
  }
  return liczniki;
}

const PROMIENIE_ZAPASOWE_KM = [25, 50, 100] as const;

/**
 * Wyszukiwanie z automatycznym poszerzeniem promienia, gdy w wybranym
 * zasięgu wokół miejscowości nie ma jeszcze żadnego obiektu.
 *
 * Klient szukający w małej gminie z promieniem „tylko tu” albo „10 km”
 * dostaje od razu najbliższe dostępne obiekty wraz z informacją o poszerzeniu,
 * zamiast pustej strony.
 *
 * Poszerzamy, gdy pusta jest **suma obu list**. Lokal bez wypełnionych
 * szczegółów też jest obiektem w okolicy, więc poszerzanie promienia przy
 * niepustej liście „nie wiadomo” odesłałoby człowieka sto kilometrów dalej
 * mimo sali za rogiem.
 */
export function wyszukajLokaleZPoszerzeniem(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
): WynikLokali & { poszerzonyPromienKm: number | null; liczniki: Record<string, number> } {
  const dokladne = wyszukajLokale(kryteria, zBazy);
  if (dokladne.lokale.length + dokladne.bezDanych.length > 0 || kryteria.miejscowosc === null) {
    return {
      ...dokladne,
      poszerzonyPromienKm: null,
      liczniki: policzUdogodnienia(kryteria, zBazy),
    };
  }

  for (const zapasowyKm of PROMIENIE_ZAPASOWE_KM) {
    if (zapasowyKm <= kryteria.promienKm) continue;
    const szersze = wyszukajLokale(kryteria, zBazy, zapasowyKm);
    if (szersze.lokale.length + szersze.bezDanych.length > 0) {
      return {
        ...szersze,
        poszerzonyPromienKm: zapasowyKm,
        liczniki: policzUdogodnienia(kryteria, zBazy, zapasowyKm),
      };
    }
  }

  return { ...dokladne, poszerzonyPromienKm: null, liczniki: policzUdogodnienia(kryteria, zBazy) };
}
