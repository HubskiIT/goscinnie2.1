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

/**
 * Serializuje obiekt JSON-LD z ucieczką znaku `<` (`\u003c`), aby opis firmy
 * lub imprezy zawierający `</script>` nie mógł przerwać znacznika w HTML.
 */
export function bezpiecznyJsonLd(dane: unknown): string {
  return JSON.stringify(dane).replace(/</g, "\\u003c");
}

/** Buduje obiekt JSON-LD typu `BreadcrumbList` dla podstron katalogu i okazji. */
export function okruszkiJsonLd(elementy: ElementOkruszkow[]) {
  const adres = adresAplikacji();
  const ostatniaSciezka = [...elementy].reverse().find((e) => e.sciezka)?.sciezka;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    ...(ostatniaSciezka
      ? { "@id": `${new URL(ostatniaSciezka, adres).toString()}#breadcrumb` }
      : {}),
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

export interface DatyWydarzeniaJsonLd {
  startDate: string;
  endDate?: string;
}

function parsujDateIso(dataIso: string): [number, number, number] {
  const czesci = dataIso.split("-");
  const rok = Number(czesci[0] ?? 2026);
  const miesiac = Number(czesci[1] ?? 1);
  const dzien = Number(czesci[2] ?? 1);
  return [rok, miesiac, dzien];
}

function przesuniecieStrefyWarszawa(dataIso: string): string {
  const [rok, miesiac, dzien] = parsujDateIso(dataIso);
  const chwila = new Date(Date.UTC(rok, miesiac - 1, dzien, 12, 0, 0));
  const czesci = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    timeZoneName: "shortOffset",
  }).formatToParts(chwila);
  const strefa = czesci.find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const dopasowanie = strefa.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);
  const znak = dopasowanie?.[1];
  const godz = dopasowanie?.[2];
  if (!znak || !godz) return "+01:00";
  const min = dopasowanie?.[3] ?? "00";
  return `${znak}${godz.padStart(2, "0")}:${min}`;
}

function normalizujGodzine(godzina: string): string {
  const czesci = godzina.trim().split(":");
  const hh = (czesci[0] ?? "00").padStart(2, "0");
  const mm = (czesci[1] ?? "00").padStart(2, "0");
  const ss = (czesci[2] ?? "00").padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function nastepnyDzienIso(dataIso: string): string {
  const [rok, miesiac, dzien] = parsujDateIso(dataIso);
  const dt = new Date(Date.UTC(rok, miesiac - 1, dzien + 1));
  return dt.toISOString().slice(0, 10);
}

/**
 * Buduje `startDate` i opcjonalnie `endDate` w ISO-8601 ze strefą Polski
 * (`+01:00` / `+02:00`). Gdy godzina zakończenia jest wcześniejsza niż
 * rozpoczęcia (np. 20:00 → 04:00), przesuwa datę końca na kolejny dzień.
 */
export function datyWydarzeniaJsonLd(
  data: string,
  godzinaOd: string,
  godzinaDo: string | null,
): DatyWydarzeniaJsonLd {
  const startCzas = normalizujGodzine(godzinaOd);
  const startDate = `${data}T${startCzas}${przesuniecieStrefyWarszawa(data)}`;
  if (!godzinaDo) return { startDate };

  const koniecCzas = normalizujGodzine(godzinaDo);
  const dataKonca = koniecCzas <= startCzas ? nastepnyDzienIso(data) : data;
  return {
    startDate,
    endDate: `${dataKonca}T${koniecCzas}${przesuniecieStrefyWarszawa(dataKonca)}`,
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

/**
 * `Article` dla wpisu poradnika.
 *
 * `dateModified` bierze się z pola `zaktualizowano` wpisu, a nie z czasu
 * budowania. Data budowania zmienia się przy każdym wdrożeniu i obiecuje
 * świeżość, której nie ma, a modele i wyszukiwarka ważą ją mocno.
 */
export function artykulJsonLd({
  tytul,
  opis,
  sciezka,
  zaktualizowano,
}: {
  tytul: string;
  opis: string;
  sciezka: string;
  zaktualizowano: string;
}) {
  const adres = adresAplikacji();
  const url = new URL(sciezka, adres).toString();
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: tytul,
    description: opis,
    inLanguage: "pl-PL",
    dateModified: zaktualizowano,
    datePublished: zaktualizowano,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    publisher: { "@type": "Organization", name: "Gościnnie", url: adres },
  };
}

/** `FAQPage` dla sekcji pytań we wpisie. */
export function faqJsonLd(pytania: readonly { pytanie: string; odpowiedz: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pytania.map((p) => ({
      "@type": "Question",
      name: p.pytanie,
      acceptedAnswer: { "@type": "Answer", text: p.odpowiedz },
    })),
  };
}
