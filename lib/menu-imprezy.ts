/**
 * Menu imprezy zapisane zwykłym tekstem, rozłożone na części do pokazania.
 *
 * Zasada zapisu jest jedna i mieści się w podpowiedzi pod polem formularza:
 * pusta linia rozdziela części, pierwsza linia części to jej nazwa, każda
 * następna to osobna pozycja. Bez znaczników, bo pisze to właściciel lokalu.
 */
export const MAKS_ZNAKOW_MENU = 4000;

export type CzescMenu = { nazwa: string; pozycje: string[] };

export function czesciMenu(menu: string | null): CzescMenu[] {
  if (menu === null) return [];

  return menu
    .split(/\r?\n[ \t]*\r?\n/)
    .map((blok) =>
      blok
        .split(/\r?\n/)
        // Wklejona lista ma zwykle własne wypunktowanie, a my dodajemy swoje.
        .map((linia) => linia.trim().replace(/^[•*-]\s+/, ""))
        .filter((linia) => linia !== ""),
    )
    .flatMap(([nazwa, ...pozycje]) => (nazwa === undefined ? [] : [{ nazwa, pozycje }]));
}
