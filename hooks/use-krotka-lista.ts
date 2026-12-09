"use client";

import { useCallback, useSyncExternalStore } from "react";

const KLUCZ = "goscinnie:krotka-lista:v2";
const STARY_KLUCZ = "goscinnie:krotka-lista";

/** Maksymalna liczba obiektów odkładanych naraz do koszyka zapytań (krótkiej listy). */
export const MAKS_KROTKA_LISTA = 10;

export interface PozycjaKrotkiejListy {
  slug: string;
  nazwa: string;
  zdjecie?: string | null | undefined;
  lokalizacja?: string | null | undefined;
  cena?: string | null | undefined;
}

const PUSTA: readonly PozycjaKrotkiejListy[] = [];

/*
 * Jeden stan na całą stronę, nie jeden na komponent.
 *
 * `useSyncExternalStore` czyta ten sam magazyn we wszystkich miejscach
 * i obsługuje render po stronie serwera, gdzie `localStorage` nie istnieje.
 * Przechowujemy `slug`, `nazwa` oraz opcjonalną miniaturę zdjęcia, lokalizację
 * i cenę, żeby krótka lista działała jak czytelny koszyk wybranych obiektów.
 */
let pamiec: readonly PozycjaKrotkiejListy[] = PUSTA;
let odczytana = false;
const sluchacze = new Set<() => void>();

function czyPoprawnaPozycja(wartosc: unknown): wartosc is PozycjaKrotkiejListy {
  if (typeof wartosc !== "object" || wartosc === null) return false;
  const rekord = wartosc as Record<string, unknown>;
  return (
    typeof rekord.slug === "string" &&
    rekord.slug.trim() !== "" &&
    typeof rekord.nazwa === "string" &&
    rekord.nazwa.trim() !== ""
  );
}

function normalizujPozycje(rekord: PozycjaKrotkiejListy): PozycjaKrotkiejListy {
  return {
    slug: rekord.slug.trim(),
    nazwa: rekord.nazwa.trim(),
    zdjecie: typeof rekord.zdjecie === "string" && rekord.zdjecie !== "" ? rekord.zdjecie : null,
    lokalizacja:
      typeof rekord.lokalizacja === "string" && rekord.lokalizacja.trim() !== ""
        ? rekord.lokalizacja.trim()
        : null,
    cena: typeof rekord.cena === "string" && rekord.cena.trim() !== "" ? rekord.cena.trim() : null,
  };
}

function zPrzegladarki(): readonly PozycjaKrotkiejListy[] {
  try {
    const zapisane = window.localStorage.getItem(KLUCZ);
    if (!zapisane) {
      window.localStorage.removeItem(STARY_KLUCZ);
      return PUSTA;
    }
    const dane: unknown = JSON.parse(zapisane);
    if (!Array.isArray(dane)) return PUSTA;
    return dane.filter(czyPoprawnaPozycja).slice(0, MAKS_KROTKA_LISTA).map(normalizujPozycje);
  } catch {
    return PUSTA;
  }
}

function migawka(): readonly PozycjaKrotkiejListy[] {
  if (!odczytana) {
    pamiec = zPrzegladarki();
    odczytana = true;
  }
  return pamiec;
}

function migawkaSerwera(): readonly PozycjaKrotkiejListy[] {
  return PUSTA;
}

function subskrybuj(sluchacz: () => void): () => void {
  sluchacze.add(sluchacz);
  return () => {
    sluchacze.delete(sluchacz);
  };
}

function zapisz(nowa: readonly PozycjaKrotkiejListy[]): void {
  pamiec = nowa;
  odczytana = true;
  try {
    window.localStorage.setItem(KLUCZ, JSON.stringify(nowa));
  } catch {
    // Zapis nieobowiązkowy, lista działa do końca sesji.
  }
  for (const sluchacz of sluchacze) sluchacz();
}

export function useKrotkaLista() {
  const lista = useSyncExternalStore(subskrybuj, migawka, migawkaSerwera);
  const pelna = lista.length >= MAKS_KROTKA_LISTA;

  const czyNaLiscie = useCallback(
    (slug: string) => lista.some((pozycja) => pozycja.slug === slug),
    [lista],
  );

  const przelacz = useCallback((pozycja: PozycjaKrotkiejListy): boolean => {
    const obecna = migawka();
    const istnieje = obecna.some((p) => p.slug === pozycja.slug);
    if (istnieje) {
      zapisz(obecna.filter((p) => p.slug !== pozycja.slug));
      return true;
    }
    if (obecna.length >= MAKS_KROTKA_LISTA) {
      return false;
    }
    zapisz([...obecna, normalizujPozycje(pozycja)]);
    return true;
  }, []);

  /**
   * Uzupełnia brakujące miniatury, lokalizację i cenę dla pozycji, które były
   * zapisane wcześniej samym slugiem i nazwą.
   */
  const uzupelnijDane = useCallback((znane: readonly PozycjaKrotkiejListy[]) => {
    const obecna = migawka();
    if (obecna.length === 0 || znane.length === 0) return;

    const mapa = new Map(znane.map((z) => [z.slug, z]));
    let zmieniono = false;
    const zaktualizowana = obecna.map((p) => {
      const zrodlo = mapa.get(p.slug);
      if (!zrodlo) return p;
      const noweZdjecie = p.zdjecie ?? zrodlo.zdjecie ?? null;
      const nowaLokalizacja = p.lokalizacja ?? zrodlo.lokalizacja ?? null;
      const nowaCena = p.cena ?? zrodlo.cena ?? null;
      if (
        noweZdjecie !== (p.zdjecie ?? null) ||
        nowaLokalizacja !== (p.lokalizacja ?? null) ||
        nowaCena !== (p.cena ?? null)
      ) {
        zmieniono = true;
        return {
          ...p,
          nazwa: zrodlo.nazwa || p.nazwa,
          zdjecie: noweZdjecie,
          lokalizacja: nowaLokalizacja,
          cena: nowaCena,
        };
      }
      return p;
    });

    if (zmieniono) {
      zapisz(zaktualizowana);
    }
  }, []);

  const usun = useCallback((slug: string) => {
    const obecna = migawka();
    zapisz(obecna.filter((p) => p.slug !== slug));
  }, []);

  const wyczysc = useCallback(() => {
    zapisz(PUSTA);
  }, []);

  return { lista, pelna, czyNaLiscie, przelacz, uzupelnijDane, usun, wyczysc };
}
