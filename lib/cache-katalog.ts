import { unstable_cache } from "next/cache";
import { pobierzImpreze, pobierzImprezy, pobierzImprezyLokalu } from "@/lib/db/queries/imprezy";
import {
  czyProfilDoIndeksu,
  pobierzAktywneTrasyKatalogu,
  pobierzFirmeKatalogu,
} from "@/lib/db/queries/katalog";
import { pobierzSzczegolyFirmyPoSlugu } from "@/lib/db/queries/szczegoly";
import { lokaleZBazy, uslugodawcyZBazy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const CZAS_CACHE_SEKUND = 300;

/**
 * Pamięć podręczna publicznych zapytań katalogowych (5 min).
 *
 * Katalog publiczny jest jednakowy dla każdego anonimowego gościa i robotów
 * wyszukiwarek (Googlebot, GPTBot, PerplexityBot). Buforowanie na warstwie
 * danych skraca TTFB na stronie głównej i stronach lokalnych bez zmiany
 * zachowania nagłówka zalogowanego użytkownika.
 */
export const pobierzPubliczneLokale = unstable_cache(
  async () => lokaleZBazy(ANONIM),
  ["katalog-publiczne-lokale"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPublicznychUslugodawcow = unstable_cache(
  async () => uslugodawcyZBazy(ANONIM),
  ["katalog-publiczni-uslugodawcy"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPubliczneAktywneTrasy = unstable_cache(
  async () => pobierzAktywneTrasyKatalogu(ANONIM),
  ["katalog-publiczne-trasy"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPubliczneImprezy = unstable_cache(
  async () => pobierzImprezy(ANONIM, { okazja: null, miejscowosc: null, od: null, do: null }),
  ["katalog-publiczne-imprezy"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPubliczneImprezyWg = unstable_cache(
  async (okazja: string | null, miejscowosc: string | null) =>
    pobierzImprezy(ANONIM, { okazja, miejscowosc, od: null, do: null }),
  ["katalog-publiczne-imprezy-wg"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

/*
 * Pojedyncze strony: profil lokalu i strona imprezy.
 *
 * Profil był najwolniejszą stroną serwisu (2,7 s do pierwszego bajtu), bo
 * dane firmy czytały się dwa razy, raz do tytułu strony i raz do treści,
 * a każde czytanie to kilka zapytań. Część publiczna profilu jest jednakowa
 * dla każdego widza, więc trzymamy ją w pamięci podręcznej tak jak listy.
 * To, co zależy od widza (czy to jego firma), dalej czyta się na żywo
 * w `pobierzProfilFirmy`.
 *
 * Klucz pamięci obejmuje argumenty funkcji, więc każdy slug ma swój wpis.
 */
export const pobierzPublicznaFirme = unstable_cache(
  async (slug: string) => pobierzFirmeKatalogu(ANONIM, slug),
  ["katalog-publiczna-firma"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const czyPublicznyProfilDoIndeksu = unstable_cache(
  async (slug: string) => czyProfilDoIndeksu(ANONIM, slug),
  ["katalog-publiczny-profil-do-indeksu"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPubliczneSzczegolyFirmy = unstable_cache(
  async (slug: string) => pobierzSzczegolyFirmyPoSlugu(ANONIM, slug),
  ["katalog-publiczne-szczegoly"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPubliczneImprezyLokalu = unstable_cache(
  async (slug: string) => pobierzImprezyLokalu(ANONIM, slug),
  ["katalog-publiczne-imprezy-lokalu"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);

export const pobierzPublicznaImpreze = unstable_cache(
  async (slug: string) => pobierzImpreze(ANONIM, slug),
  ["katalog-publiczna-impreza"],
  { revalidate: CZAS_CACHE_SEKUND, tags: ["katalog"] },
);
