/**
 * Liczby do wpisów poradnika.
 *
 * Odstępstwo od pierwotnego planu, świadome i opisane: miało tu powstać
 * `lib/db/queries/poradnik.ts` z własnym SQL. Nie powstało, bo nowy SQL nie
 * jest do niczego potrzebny. Katalog, który widzi gość, jest już czytany
 * przez `lib/cache-katalog.ts`, a widełki to arytmetyka na tej liście.
 *
 * Zysk jest konkretny: jedno źródło prawdy o tym, co jest w katalogu, zero
 * nowych zapytań do utrzymania i funkcja, którą da się przetestować bez
 * stawiania bazy. Zasada „cały SQL w lib/db/queries” nie jest złamana,
 * bo nie ma tu żadnego SQL.
 */
import type { Lokal } from "@/content/ogloszenia";

export interface StatystykiCen {
  /** Ile obiektów katalogu pasuje na tę okazję. Także te bez ceny. */
  obiektow: number;
  /** Ile z nich podało cenę od. Tabela opiera się na tej liczbie. */
  zCena: number;
  /** Grosze. */
  najtanszy: number;
  najdrozszy: number;
  mediana: number;
}

/**
 * Widełki cen za osobę dla okazji.
 *
 * Dopasowanie idzie przez **rodzaj lokalu**, a nie przez pole `okazje`,
 * i to jest poprawka po przejściu ścieżki ręcznie. `lokalZFirmy`
 * w `lib/katalog.ts` ustawia każdej firmie z bazy `okazje: []`, bo kreator
 * tego pola nie zbiera. Filtr po `okazje` przechodził testy i nie dopasowywał
 * w działającym serwisie ani jednego lokalu: testy same wypełniały to pole,
 * więc były ślepe z konstrukcji.
 *
 * Mechanizm jest ten sam, którego używają strony okazji: okazja wskazuje
 * rodzaje lokali (`content/okazje.ts`), a lokal ma swój rodzaj.
 *
 * `null`, gdy żaden pasujący obiekt nie podał ceny. To nie jest błąd ani
 * sytuacja wyjątkowa: nowa okazja w nowym mieście tak właśnie wygląda,
 * a wpis ma wtedy pokazać stan pusty, nie zero złotych.
 */
export function statystykiCen(
  lokale: readonly Lokal[],
  rodzajeLokali: readonly string[],
): StatystykiCen | null {
  const pasujace = lokale.filter((lokal) => rodzajeLokali.includes(lokal.rodzaj));
  if (pasujace.length === 0) return null;

  const ceny = pasujace
    .map((lokal) => lokal.cenaOdGrosze)
    .filter((cena): cena is number => cena !== null && cena > 0)
    .sort((a, b) => a - b);
  if (ceny.length === 0) return null;

  return {
    obiektow: pasujace.length,
    zCena: ceny.length,
    najtanszy: ceny[0] as number,
    najdrozszy: ceny[ceny.length - 1] as number,
    mediana: mediana(ceny),
  };
}

/**
 * Mediana, nie średnia.
 *
 * Jeden pałac za 1300 złotych od osoby przesuwa średnią tak, że przestaje
 * ona opisywać cokolwiek. Mediana mówi, ile kosztuje środkowa oferta,
 * i to jest liczba, której szuka ktoś planujący budżet.
 */
function mediana(posortowane: readonly number[]): number {
  const srodek = Math.floor(posortowane.length / 2);
  if (posortowane.length % 2 === 1) return posortowane[srodek] as number;
  return Math.round(((posortowane[srodek - 1] as number) + (posortowane[srodek] as number)) / 2);
}

/** Koszt całego przyjęcia dla podanej liczby gości, w groszach. */
export function kosztPrzyjecia(statystyki: StatystykiCen, gosci: number) {
  return {
    najtanszy: statystyki.najtanszy * gosci,
    mediana: statystyki.mediana * gosci,
    najdrozszy: statystyki.najdrozszy * gosci,
  };
}
