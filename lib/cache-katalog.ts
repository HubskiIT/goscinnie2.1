import { unstable_cache } from "next/cache";
import { pobierzImprezy } from "@/lib/db/queries/imprezy";
import { pobierzAktywneTrasyKatalogu } from "@/lib/db/queries/katalog";
import { lokaleZBazy } from "@/lib/katalog";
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
