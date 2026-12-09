/**
 * Rachunki na salach, bez dotykania bazy.
 *
 * Osobno od lib/db/queries/sale.ts, bo tamten moduł trzyma konwencję
 * „każda funkcja przyjmuje widza i odmawia, zanim dotknie reszty”, której
 * pilnuje tests/konwencja-zapytan.test.ts. Funkcja czysta tej konwencji nie
 * spełnia i nie powinna: nie ma czego odmawiać, skoro dostaje gotowe dane.
 */
import type { Sala } from "@/lib/db/queries/sale";

/**
 * Czy którakolwiek sala obiektu przyjmie tylu gości.
 *
 * TO JEST INNE PYTANIE NIŻ „jaka jest pojemność obiektu” i w tym tkwił cały
 * błąd. Hotel z salami na 40, 120 i 450 osób ma pojemność 450, a szukającemu
 * sali na 50 osób odpowiada sala na 120. Pytanie o obiekt dawało tej osobie
 * odpowiedź „tak”, ale nie mówiło, która sala, a przy filtrze w drugą stronę
 * („sala na 50”) obiekt wypadał, bo 450 to nie 50.
 *
 * Liczymy po wszystkich ustawieniach, nie tylko po miejscach przy stołach:
 * sala na 60 osób w ustawieniu teatralnym jest odpowiedzią dla organizatora
 * konferencji, choćby przy stołach mieściła czterdzieści.
 */
export function salaDlaIluGosci(sale: readonly Sala[], goscie: number): Sala | null {
  return (
    sale.find((s) =>
      [
        s.miejscPrzyStolach,
        s.miejscNaStojaco,
        s.miejscTeatralnie,
        s.miejscSzkolnie,
        s.miejscPodkowa,
      ].some((ile) => ile !== null && ile >= goscie),
    ) ?? null
  );
}

/** Największa pojemność obiektu, licząc po wszystkich salach i ustawieniach. */
export function najwiekszaPojemnosc(sale: readonly Sala[]): number | null {
  const liczby = sale.flatMap((s) =>
    [
      s.miejscPrzyStolach,
      s.miejscNaStojaco,
      s.miejscTeatralnie,
      s.miejscSzkolnie,
      s.miejscPodkowa,
    ].filter((ile): ile is number => ile !== null),
  );
  return liczby.length === 0 ? null : Math.max(...liczby);
}
