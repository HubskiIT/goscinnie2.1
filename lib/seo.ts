import { OKAZJE } from "@/content/okazje";
import { adresAplikacji } from "@/lib/adres";

export interface ElementOkruszkow {
  nazwa: string;
  sciezka?: string;
}

export interface ElementListyJsonLd {
  nazwa: string;
  sciezka: string;
}

export interface AktywnaTrasaKatalogu {
  rodzaj: "venue" | "service" | null;
  kategoria: string;
  miejscowosc: string;
}

export interface AktywnaTrasaOkazji {
  okazja: string;
  miejscowosc: string;
}

/** Buduje obiekt JSON-LD typu `BreadcrumbList` dla podstron katalogu i okazji. */
export function okruszkiJsonLd(elementy: ElementOkruszkow[]) {
  const adres = adresAplikacji();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: elementy.map((el, indeks) => ({
      "@type": "ListItem",
      position: indeks + 1,
      name: el.nazwa,
      ...(el.sciezka ? { item: new URL(el.sciezka, adres).toString() } : {}),
    })),
  };
}

/** Buduje obiekt JSON-LD typu `ItemList` dla stron katalogowych i lokalnych. */
export function listaPozycjiJsonLd(nazwa: string, elementy: readonly ElementListyJsonLd[]) {
  const adres = adresAplikacji();
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: nazwa,
    numberOfItems: elementy.length,
    itemListElement: elementy.map((el, indeks) => ({
      "@type": "ListItem",
      position: indeks + 1,
      name: el.nazwa,
      url: new URL(el.sciezka, adres).toString(),
    })),
  };
}

/**
 * Wyznacza unikalne pary (okazja × miejscowość) dla stron `/okazje/[okazja]/[miejscowosc]`.
 *
 * Włączamy wyłącznie miejscowości, w których istnieje co najmniej jeden
 * opublikowany lokal o rodzaju pasującym do danej okazji — dzięki temu
 * mapa witryny i linkowanie wewnętrzne nie generują pustych stron (thin content).
 */
export function aktywneTrasyOkazji(
  trasyKatalogu: readonly AktywnaTrasaKatalogu[],
): AktywnaTrasaOkazji[] {
  const widziane = new Set<string>();
  const wynik: AktywnaTrasaOkazji[] = [];

  for (const trasa of trasyKatalogu) {
    if (trasa.rodzaj === "service") continue;
    for (const o of OKAZJE) {
      if (!o.rodzajeLokali.includes(trasa.kategoria)) continue;
      const klucz = `${o.slug}:${trasa.miejscowosc}`;
      if (widziane.has(klucz)) continue;
      widziane.add(klucz);
      wynik.push({ okazja: o.slug, miejscowosc: trasa.miejscowosc });
    }
  }

  return wynik.sort(
    (a, b) =>
      a.okazja.localeCompare(b.okazja, "pl") || a.miejscowosc.localeCompare(b.miejscowosc, "pl"),
  );
}
