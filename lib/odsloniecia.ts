import { czyPobranieZGory, czyRobot } from "@/lib/boty";
import type { DanaKontaktowa } from "@/lib/db/schema/przejscia";
import type { Widz } from "@/lib/permissions";

/**
 * Odsłanianie numeru i e-maila na profilu firmy. Czyste funkcje, bez bazy.
 */

/** Co widzi człowiek po naciśnięciu „Pokaż numer” albo „Pokaż e-mail”. */
export type StanOdsloniecia =
  | { status: "zakryte" }
  | { status: "odsloniete"; wartosc: string; odnosnik: string }
  | { status: "blad"; tresc: string };

export const STAN_ZAKRYTY: StanOdsloniecia = { status: "zakryte" };

/** Odnośnik, który od razu dzwoni albo otwiera pocztę. */
export function odnosnikKontaktu(dana: DanaKontaktowa, wartosc: string): string {
  return dana === "telefon" ? `tel:${wartosc.replace(/[^\d+]/g, "")}` : `mailto:${wartosc}`;
}

/**
 * Czy to odsłonięcie ma podbić licznik.
 *
 * Liczba trafia do maila do firmy, więc liczymy wyłącznie klientów. Odpadają:
 *   1. roboty i pobrania z góry,
 *   2. moderator, bo to my sprawdzamy własny katalog,
 *   3. firma oglądająca swój profil.
 *
 * Dane kontaktowe dostaje każdy z nich. Różnica jest tylko w liczniku.
 */
export function czyLiczycOdsloniecie(widz: Widz, companyId: string, naglowki: Headers): boolean {
  if (czyRobot(naglowki.get("user-agent")) || czyPobranieZGory(naglowki)) return false;
  if (widz.rodzaj === "moderator") return false;
  return !(widz.rodzaj === "firma" && widz.companyId === companyId);
}
