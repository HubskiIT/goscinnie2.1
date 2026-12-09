import {
  bezZnakow,
  type Miejscowosc,
  pobierzMiejscowosc,
  podpowiedzMiejscowosci,
} from "@/content/miejscowosci";
import { type Lokal, pobierzLokale } from "@/content/ogloszenia";
import { pobierzOkazje_ } from "@/content/okazje";
import { CECHY_LOKALU, type KryteriaLokali } from "@/lib/wyszukiwanie";

/**
 * Filtrowanie po stronie serwera. Ta część sięga po plik z miejscowościami,
 * więc nie może trafić do paczki przeglądarki i stoi osobno od lib/wyszukiwanie.ts.
 */

const PROMIEN_ZIEMI_KM = 6371;

function odlegloscKm(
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

function lokalMaCeche(lokal: Lokal, klucz: string): boolean {
  if (lokal.cechy?.includes(klucz)) return true;
  if (lokal.udogodnienia.includes(klucz)) return true;
  return false;
}

function lokalPasujeDoOkazji(lokal: Lokal, slugOkazji: string): boolean {
  if (lokal.okazje.includes(slugOkazji)) return true;
  const okazja = pobierzOkazje_(slugOkazji);
  if (!okazja) return true;
  if (okazja.rodzajeLokali.includes(lokal.rodzaj)) return true;
  if (
    lokal.najblizszaImpreza &&
    bezZnakow(lokal.najblizszaImpreza.okazja) === bezZnakow(okazja.nazwa)
  ) {
    return true;
  }
  return false;
}

function cenaPorownawczaGrosze(lokal: Lokal): number | null {
  if (lokal.cenaOdGrosze !== null) return lokal.cenaOdGrosze;
  return lokal.najblizszaImpreza?.cenaGrosze ?? null;
}

/**
 * @param zBazy firmy opublikowane przez kreator (lib/katalog.ts). Idą przed
 * przykładowymi ogłoszeniami, bo to one są prawdziwe.
 */
export function wyszukajLokale(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
): readonly Lokal[] {
  const szukana = dopasujMiejscowosc(kryteria.miejscowosc);
  const wybranaOkazja = kryteria.okazja ?? null;
  const limitCenyGrosze =
    kryteria.cenaDoZl !== null && kryteria.cenaDoZl !== undefined ? kryteria.cenaDoZl * 100 : null;

  return [...zBazy, ...pobierzLokale()].filter((lokal) => {
    if (wybranaOkazja !== null && !lokalPasujeDoOkazji(lokal, wybranaOkazja)) return false;

    if (kryteria.rodzaj !== null && lokal.rodzaj !== kryteria.rodzaj) return false;

    if (kryteria.goscie !== null) {
      if (lokal.pojemnoscMax !== null && lokal.pojemnoscMax < kryteria.goscie) return false;
      if (lokal.pojemnoscMin !== null && lokal.pojemnoscMin > kryteria.goscie) return false;
    }

    if (limitCenyGrosze !== null) {
      const cena = cenaPorownawczaGrosze(lokal);
      if (cena === null || cena > limitCenyGrosze) return false;
    }

    if (
      kryteria.udogodnienia.length > 0 &&
      !kryteria.udogodnienia.every((u) => lokalMaCeche(lokal, u))
    ) {
      return false;
    }

    if (szukana === null) return true;
    if (kryteria.promienKm === 0) return lokal.miejscowosc.slug === szukana.slug;

    const tutaj = pobierzMiejscowosc(lokal.miejscowosc.slug);
    if (
      tutaj === undefined ||
      tutaj.szerokosc === null ||
      tutaj.dlugosc === null ||
      szukana.szerokosc === null ||
      szukana.dlugosc === null
    ) {
      return true;
    }
    return (
      odlegloscKm(szukana.szerokosc, szukana.dlugosc, tutaj.szerokosc, tutaj.dlugosc) <=
      kryteria.promienKm
    );
  });
}

const PROMIENIE_ZAPASOWE_KM = [25, 50, 100] as const;

export function wyszukajLokaleZPoszerzeniem(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
): { lokale: readonly Lokal[]; poszerzonyPromienKm: number | null } {
  const dokladne = wyszukajLokale(kryteria, zBazy);
  if (dokladne.length > 0 || kryteria.miejscowosc === null) {
    return { lokale: dokladne, poszerzonyPromienKm: null };
  }

  for (const zapasowyKm of PROMIENIE_ZAPASOWE_KM) {
    if (zapasowyKm <= kryteria.promienKm) continue;
    const szersze = wyszukajLokale({ ...kryteria, promienKm: zapasowyKm }, zBazy);
    if (szersze.length > 0) {
      return { lokale: szersze, poszerzonyPromienKm: zapasowyKm };
    }
  }

  return { lokale: [], poszerzonyPromienKm: null };
}

/**
 * Liczy, ile obiektów zostanie po włączeniu danej cechy przy obecnych
 * pozostałych kryteriach (dzięki temu nie podsuwamy użytkownikowi martwych
 * filtrów prowadzących do 0 wyników).
 */
export function policzCechyLokali(
  kryteria: KryteriaLokali,
  zBazy: readonly Lokal[] = [],
  promienNadpisanyKm: number | null = null,
): Record<string, number> {
  const efektywneKryteria: KryteriaLokali =
    promienNadpisanyKm !== null ? { ...kryteria, promienKm: promienNadpisanyKm } : kryteria;
  const liczniki: Record<string, number> = {};

  for (const cecha of CECHY_LOKALU) {
    const wybrane = efektywneKryteria.udogodnienia.includes(cecha.slug)
      ? efektywneKryteria.udogodnienia
      : [...efektywneKryteria.udogodnienia, cecha.slug];
    liczniki[cecha.slug] = wyszukajLokale(
      { ...efektywneKryteria, udogodnienia: wybrane },
      zBazy,
    ).length;
  }

  return liczniki;
}
