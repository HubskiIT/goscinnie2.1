import type { Sala } from "@/lib/db/queries/sale";

/**
 * Wyposażenie i cechy sali, po których da się filtrować.
 *
 * Ten sam wzorzec co `content/udogodnienia.ts` i z tego samego powodu: slug
 * wchodzi do adresu, nazwa idzie na ekran, a warunek liczy się z wiersza sali.
 * Trzymanie tej listy w dwóch miejscach kończy się paskiem filtrów, który
 * wygląda na działający i nie działa.
 *
 * RÓŻNICA WOBEC UDOGODNIEŃ jest taka, że te pytania dotyczą **sali**, a nie
 * obiektu, i że zadaje je prawie wyłącznie jeden klient: organizator
 * konferencji albo spotkania firmowego. Para szukająca sali weselnej nie pyta
 * o flipchart. Dlatego pasek pokazuje te filtry dopiero po wybraniu okazji
 * konferencyjnej (`OKAZJE_KONFERENCYJNE` niżej), zamiast stać w nim zawsze
 * i rozpraszać wszystkich pozostałych.
 */
export interface CechaSali {
  /** Wchodzi do adresu jako `s=<slug>`. */
  slug: string;
  nazwa: string;
  /**
   * Czy sala to ma.
   *
   * Puste pole daje `false`, tak samo jak przy udogodnieniach. Rozróżnienie
   * „nie ma” od „nie wiadomo” nie żyje tutaj, tylko wyżej: obiekt, którego
   * żadna sala nie odpowiedziała na to pytanie, trafia do listy „nie wiadomo”
   * zamiast wypadać z wyników.
   */
  czyMa: (sala: Sala) => boolean;
  /** Czy sala w ogóle odpowiedziała na to pytanie. */
  czyOdpowiedziala: (sala: Sala) => boolean;
}

/** Krótki zapis cechy opartej na jednej kolumnie logicznej. */
function logiczna(slug: string, nazwa: string, pole: (s: Sala) => boolean | null): CechaSali {
  return {
    slug,
    nazwa,
    czyMa: (s) => pole(s) === true,
    czyOdpowiedziala: (s) => pole(s) !== null,
  };
}

export const CECHY_SAL: readonly CechaSali[] = [
  logiczna("rzutnik", "Rzutnik", (s) => s.rzutnik),
  logiczna("wifi", "Wi-fi dla gości", (s) => s.wifi),
  logiczna("swiatlo-dzienne", "Światło dzienne", (s) => s.swiatloDzienne),
  logiczna("zaciemnienie", "Zaciemnienie", (s) => s.zaciemnienie),
  logiczna("naglosnienie", "Nagłośnienie", (s) => s.naglosnienie),
  logiczna("mikrofon", "Mikrofon bezprzewodowy", (s) => s.mikrofonBezprzewodowy),
  logiczna("flipchart", "Flipchart", (s) => s.flipchart),
  logiczna("scena", "Scena", (s) => s.scena),
  logiczna("parkiet", "Parkiet", (s) => s.parkiet),
  logiczna("klimatyzacja", "Klimatyzacja w sali", (s) => s.klimatyzacja),
  logiczna("osobne-wejscie", "Osobne wejście", (s) => s.osobneWejscie),
  {
    slug: "dzielona",
    nazwa: "Dzieli się na mniejsze",
    czyMa: (s) => s.dzieliSieNa !== null && s.dzieliSieNa >= 2,
    /*
     * Tu puste pole znaczy „nie dzieli się”, a nie „nie wiadomo”, i to jest
     * jedyna cecha z takim zachowaniem. Podzielność jest widoczna gołym okiem
     * przy wpisywaniu sali, więc firma, która jej nie zaznaczyła, odpowiedziała
     * przecząco. Gdyby liczyła się jako niewiadoma, każda zwykła sala
     * weselna lądowałaby w sekcji „nie wiadomo” przy tym filtrze.
     */
    czyOdpowiedziala: () => true,
  },
];

/**
 * Okazje, przy których pasek pokazuje filtry sal.
 *
 * Slugi z zasiewu okazji (`event_types`). Lista jest krótka celowo: to są
 * jedyne okazje, przy których ktoś pyta o rzutnik.
 */
export const OKAZJE_KONFERENCYJNE: readonly string[] = ["event-firmowy", "spotkanie-firmowe"];

export function pobierzCecheSali(slug: string): CechaSali | undefined {
  return CECHY_SAL.find((c) => c.slug === slug);
}

export function nazwaCechySali(slug: string): string {
  return pobierzCecheSali(slug)?.nazwa ?? slug;
}

/** Slugi cech, które ta sala ma, w kolejności ze słownika. */
export function cechySali(sala: Sala): string[] {
  return CECHY_SAL.filter((c) => c.czyMa(sala)).map((c) => c.slug);
}
