import type { Lokal } from "@/content/ogloszenia";

/**
 * Kilka lokali na wizytówkę strony (główna, okazje): ze zdjęciem i ceną, każdy z innego miasta.
 *
 * Kolejność zmienia się raz na dobę (skrót ze sluga i daty), żeby na górze
 * nie stały zawsze te same nazwy zaczynające się od cyfry i litery A.
 * Raz na dobę, a nie przy każdym wejściu, bo strona trzyma się w pamięci
 * podręcznej, a losowanie na żądanie i tak zostałoby zamrożone.
 */
export function wybraneLokale(lokale: readonly Lokal[], ile = 6): Lokal[] {
  const dzien = new Date().toISOString().slice(0, 10);
  const waga = (slug: string) => {
    let h = 0;
    for (const znak of `${dzien}:${slug}`) h = (h * 31 + znak.charCodeAt(0)) | 0;
    return h;
  };
  const kandydaci = lokale
    .filter((l) => l.zdjecie && (l.cenaOdGrosze !== null || l.najblizszaImpreza?.cenaGrosze))
    .sort((a, b) => waga(a.slug) - waga(b.slug));
  const wybrane: Lokal[] = [];
  const miasta = new Set<string>();
  for (const lokal of kandydaci) {
    if (miasta.has(lokal.miejscowosc.slug)) continue;
    miasta.add(lokal.miejscowosc.slug);
    wybrane.push(lokal);
    if (wybrane.length === ile) break;
  }
  // Gdy kandydatów z różnych miast zabraknie, dopełniamy zwykłą kolejnością.
  for (const lokal of lokale) {
    if (wybrane.length === ile) break;
    if (!wybrane.includes(lokal)) wybrane.push(lokal);
  }
  return wybrane;
}
