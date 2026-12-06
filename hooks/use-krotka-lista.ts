"use client";

import { useCallback, useSyncExternalStore } from "react";

const KLUCZ = "goscinnie:krotka-lista";
const PUSTA: readonly string[] = [];

/*
 * Jeden stan na całą stronę, nie jeden na komponent.
 *
 * Wcześniej każde wywołanie hooka trzymało własny `useState`, więc licznik
 * w pasku akcji nie wiedział o kliknięciu w karcie lokalu i odwrotnie.
 * `useSyncExternalStore` czyta ten sam magazyn we wszystkich miejscach
 * i obsługuje render po stronie serwera, gdzie `localStorage` nie istnieje.
 */
let pamiec: readonly string[] = PUSTA;
let odczytana = false;
const sluchacze = new Set<() => void>();

function zPrzegladarki(): readonly string[] {
  try {
    const zapisane = window.localStorage.getItem(KLUCZ);
    if (!zapisane) return PUSTA;
    const dane: unknown = JSON.parse(zapisane);
    if (!Array.isArray(dane)) return PUSTA;
    return dane.filter((pozycja): pozycja is string => typeof pozycja === "string");
  } catch {
    // Prywatne okno, zablokowane dane strony albo uszkodzony wpis.
    return PUSTA;
  }
}

function migawka(): readonly string[] {
  if (!odczytana) {
    pamiec = zPrzegladarki();
    odczytana = true;
  }
  return pamiec;
}

/** Na serwerze lista jest zawsze pusta: nie ma tam `localStorage`. */
function migawkaSerwera(): readonly string[] {
  return PUSTA;
}

function subskrybuj(sluchacz: () => void): () => void {
  sluchacze.add(sluchacz);
  return () => {
    sluchacze.delete(sluchacz);
  };
}

function zapisz(nowa: readonly string[]): void {
  pamiec = nowa;
  odczytana = true;
  try {
    window.localStorage.setItem(KLUCZ, JSON.stringify(nowa));
  } catch {
    // Zapis nieobowiązkowy, lista działa do końca sesji.
  }
  for (const sluchacz of sluchacze) sluchacz();
}

/**
 * Krótka lista (ulubione) bez konta: trzymana w przeglądarce.
 * Po wejściu logowania przenosimy ją na konto, punkt 9.4 planu.
 */
export function useKrotkaLista() {
  const lista = useSyncExternalStore(subskrybuj, migawka, migawkaSerwera);

  const przelacz = useCallback((nazwa: string) => {
    const obecna = migawka();
    zapisz(obecna.includes(nazwa) ? obecna.filter((n) => n !== nazwa) : [...obecna, nazwa]);
  }, []);

  return { lista, przelacz };
}
