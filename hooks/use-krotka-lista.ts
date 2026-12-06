"use client";

import { useCallback, useSyncExternalStore } from "react";

const KLUCZ = "goscinnie:krotka-lista:v2";
const STARY_KLUCZ = "goscinnie:krotka-lista";

export interface PozycjaKrotkiejListy {
  slug: string;
  nazwa: string;
}

const PUSTA: readonly PozycjaKrotkiejListy[] = [];

/*
 * Jeden stan na całą stronę, nie jeden na komponent.
 *
 * `useSyncExternalStore` czyta ten sam magazyn we wszystkich miejscach
 * i obsługuje render po stronie serwera, gdzie `localStorage` nie istnieje.
 * Przechowujemy zarówno `slug` jak i `nazwa`, żeby z krótkiej listy dało się
 * wysłać jedno zbiorcze zapytanie bezpośrednio do wybranych obiektów.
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

function zPrzegladarki(): readonly PozycjaKrotkiejListy[] {
  try {
    const zapisane = window.localStorage.getItem(KLUCZ);
    if (!zapisane) {
      window.localStorage.removeItem(STARY_KLUCZ);
      return PUSTA;
    }
    const dane: unknown = JSON.parse(zapisane);
    if (!Array.isArray(dane)) return PUSTA;
    return dane.filter(czyPoprawnaPozycja);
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

  const czyNaLiscie = useCallback(
    (slug: string) => lista.some((pozycja) => pozycja.slug === slug),
    [lista],
  );

  const przelacz = useCallback((pozycja: PozycjaKrotkiejListy) => {
    const obecna = migawka();
    const istnieje = obecna.some((p) => p.slug === pozycja.slug);
    zapisz(istnieje ? obecna.filter((p) => p.slug !== pozycja.slug) : [...obecna, pozycja]);
  }, []);

  const usun = useCallback((slug: string) => {
    const obecna = migawka();
    zapisz(obecna.filter((p) => p.slug !== slug));
  }, []);

  const wyczysc = useCallback(() => {
    zapisz(PUSTA);
  }, []);

  return { lista, czyNaLiscie, przelacz, usun, wyczysc };
}
