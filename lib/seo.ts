import { adresAplikacji } from "@/lib/adres";

export interface ElementOkruszkow {
  nazwa: string;
  sciezka?: string;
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
