/**
 * Udogodnienia lokalu: jedna lista dla filtru, karty i profilu.
 *
 * DLACZEGO TO MUSI BYĆ SŁOWNIK, A NIE NAPISY W KOMPONENCIE
 *
 * Do grudnia 2026 pasek filtrów w `LokaleScreen` miał cztery napisy wpisane
 * na sztywno („ogród”, „nocleg dla 40 osób”, „sala na wyłączność”, „parking”),
 * a `lokalZFirmy` w lib/katalog.ts ustawiała każdemu lokalowi z bazy
 * `udogodnienia: []`. Filtr sprawdzał, czy wybrane napisy mieszczą się w tej
 * tablicy, więc **każde kliknięcie dawało zero wyników**, przy każdym lokalu
 * i przy każdym filtrze. Interfejs wyglądał na działający i nie działał.
 *
 * Tak się kończy trzymanie tej samej listy w dwóch miejscach. Tutaj jest
 * jedno: slug wchodzi do adresu, nazwa idzie na ekran, a `czyMa` wylicza
 * odpowiedź z wiersza `venue_details`. Dopisanie udogodnienia to dopisanie
 * jednego obiektu, a nie zmiana w komponencie, w zapytaniu i w filtrze naraz.
 *
 * SLUG, NIE NAZWA, WCHODZI DO ADRESU. Napis „nocleg dla 40 osób” w adresie
 * wymaga kodowania polskich znaków i spacji, rozsypuje się przy zmianie
 * brzmienia etykiety i nie daje się przełożyć na warunek w bazie.
 */

/** Odpowiedzi lokalu, z których wyliczamy udogodnienia. Podzbiór `venue_details`. */
export interface OdpowiedziLokalu {
  lodging: string | null;
  menuDlaDzieci: boolean | null;
  menuWegetarianskie: boolean | null;
  wlasnyTort: boolean | null;
  cateringNaZewnatrz: boolean | null;
  parking: string | null;
  outdoor: string | null;
  kids: string | null;
  kitchen: string | null;
  alcohol: string | null;
  exclusive: boolean | null;
  airConditioning: boolean | null;
  stepFreeEntrance: boolean | null;
}

export interface Udogodnienie {
  /** Wchodzi do adresu jako `u=<slug>`. */
  slug: string;
  /** Napis na pigułce filtru i na karcie. */
  nazwa: string;
  /**
   * Czy lokal to ma, na podstawie swoich odpowiedzi.
   *
   * Zwraca `false` także wtedy, gdy pole jest puste. Rozróżnienie „nie ma”
   * od „nie wiadomo” nie żyje tutaj, tylko wyżej: lokal bez wiersza
   * `venue_details` ma `szczegolyZnane: false` i trafia do osobnej sekcji
   * wyników, zamiast znikać. Patrz lib/wyszukiwanie-serwer.ts.
   */
  czyMa: (o: OdpowiedziLokalu) => boolean;
}

export const UDOGODNIENIA: readonly Udogodnienie[] = [
  {
    slug: "nocleg",
    nazwa: "Nocleg na miejscu",
    czyMa: (o) => o.lodging === "na-miejscu",
  },
  {
    slug: "parking",
    nazwa: "Parking przy obiekcie",
    czyMa: (o) => o.parking === "bezplatny" || o.parking === "platny",
  },
  {
    slug: "ogrod",
    nazwa: "Ogród lub taras",
    czyMa: (o) => o.outdoor === "ogrod" || o.outdoor === "taras" || o.outdoor === "plener",
  },
  {
    slug: "wylacznosc",
    nazwa: "Sala na wyłączność",
    czyMa: (o) => o.exclusive === true,
  },
  {
    slug: "wlasny-alkohol",
    nazwa: "Własny alkohol",
    czyMa: (o) => o.alcohol === "tak-bez-oplaty" || o.alcohol === "tak-z-korkowym",
  },
  {
    slug: "wlasny-catering",
    nazwa: "Można wnieść catering",
    czyMa: (o) => o.kitchen === "obcy-catering",
  },
  {
    slug: "dla-dzieci",
    nazwa: "Kącik lub plac zabaw",
    czyMa: (o) => o.kids === "kacik" || o.kids === "plac-zabaw",
  },
  {
    slug: "klimatyzacja",
    nazwa: "Klimatyzacja",
    czyMa: (o) => o.airConditioning === true,
  },
  {
    slug: "menu-dla-dzieci",
    nazwa: "Menu dla dzieci",
    czyMa: (o) => o.menuDlaDzieci === true,
  },
  {
    slug: "menu-wege",
    nazwa: "Opcje wegetariańskie",
    czyMa: (o) => o.menuWegetarianskie === true,
  },
  {
    slug: "wlasny-tort",
    nazwa: "Własny tort",
    czyMa: (o) => o.wlasnyTort === true,
  },
  {
    slug: "catering-na-zewnatrz",
    nazwa: "Catering u klienta",
    czyMa: (o) => o.cateringNaZewnatrz === true,
  },
  {
    slug: "bez-schodow",
    nazwa: "Wejście bez schodów",
    czyMa: (o) => o.stepFreeEntrance === true,
  },
] as const;

/** Slugi udogodnień, które lokal ma, w kolejności ze słownika. */
export function udogodnieniaLokalu(odpowiedzi: OdpowiedziLokalu): string[] {
  return UDOGODNIENIA.filter((u) => u.czyMa(odpowiedzi)).map((u) => u.slug);
}

export function pobierzUdogodnienie(slug: string): Udogodnienie | undefined {
  return UDOGODNIENIA.find((u) => u.slug === slug);
}

/**
 * Nazwa do pokazania na ekranie. Nieznany slug oddajemy bez zmian, zamiast
 * chować: przyszedł z adresu, więc człowiek ma prawo zobaczyć, co wpisał.
 */
export function nazwaUdogodnienia(slug: string): string {
  return pobierzUdogodnienie(slug)?.nazwa ?? slug;
}
