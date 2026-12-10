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

/** Adres kwadratowego logo marki i jego wymiary, patrz `public/logo.png`. */
export const LOGO_MARKI = { sciezka: "/logo.png", bok: 256 } as const;

/**
 * `WebSite` i `Organization` strony głównej, jako jedna para.
 *
 * DLACZEGO TO JEST JEDNA FUNKCJA, A NIE DWA OBIEKTY W STRONIE
 *
 * Bo te dwa obiekty mają sens wyłącznie razem. `WebSite` bez `publisher`
 * i `Organization` bez pasującego `@id` to dla wyszukiwarki witryna
 * i firma, które przypadkiem nazywają się tak samo. Rozdzielone w kodzie,
 * rozjeżdżają się przy pierwszej zmianie adresu i nikt tego nie zauważy,
 * bo strona dalej się renderuje.
 *
 * CO TO MA ZAŁATWIĆ
 *
 * „Gościnnie” jest w polszczyźnie przysłówkiem i pierwsza strona wyników
 * dla samej nazwy to słowniki: PWN, WSJP, Wikisłownik. Przy nazwie
 * dwuznacznej wyszukiwarka potrzebuje potwierdzenia, że chodzi o podmiot,
 * a nie o hasło słownikowe. Te dane są jednym z dwóch źródeł takiego
 * potwierdzenia; drugim są linki z zewnątrz, których kod nie wyprodukuje.
 *
 * CZEGO TU JESZCZE NIE MA
 *
 * `sameAs`, czyli adresy profili marki w innych serwisach. To jest
 * najmocniejsze pole w całym tym obiekcie i zostaje puste do czasu, aż
 * profile powstaną. Wpisanie adresów, pod którymi nic nie ma, jest gorsze
 * niż brak pola: wyszukiwarka sprawdza te linki.
 */
export function markaJsonLd({
  adres,
  sciezkaKontaktu,
  celWyszukiwania,
}: {
  adres: string;
  sciezkaKontaktu: string;
  /** Adres wyszukiwarki katalogu z `{search_term_string}` w miejscu frazy. */
  celWyszukiwania: string;
}) {
  const idOrganizacji = `${adres}/#organization`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${adres}/#website`,
      name: "Gościnnie",
      alternateName: "goscinnie.pl",
      url: adres,
      inLanguage: "pl-PL",
      publisher: { "@id": idOrganizacji },
      potentialAction: {
        "@type": "SearchAction",
        target: celWyszukiwania,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": idOrganizacji,
      name: "Gościnnie",
      alternateName: "Gościnnie.pl",
      url: adres,
      /*
       * Kwadratowe logo, nie obrazek Open Graph. `/opengraph-image` ma
       * 1200x630 i jest kartą do wklejenia w komunikator; w tym polu
       * wyszukiwarka oczekuje znaku marki i odrzuca panoramę. Wymiary
       * podane wprost, żeby robot nie musiał pobierać pliku.
       */
      logo: {
        "@type": "ImageObject",
        url: new URL(LOGO_MARKI.sciezka, adres).toString(),
        width: LOGO_MARKI.bok,
        height: LOGO_MARKI.bok,
      },
      description:
        "Katalog sal, lokali i usługodawców na wesela, komunie, chrzciny, osiemnastki i przyjęcia firmowe oraz giełda zleceń bez prowizji od umów.",
      areaServed: { "@type": "Country", name: "Polska" },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: new URL(sciezkaKontaktu, adres).toString(),
        availableLanguage: ["Polish"],
      },
    },
  ];
}

/**
 * `AboutPage` strony `/o-nas`, wskazujący na ten sam podmiot co strona główna.
 *
 * DLACZEGO TA STRONA W OGÓLE ISTNIEJE
 *
 * Nazwa marki jest słowem ze słownika. Pierwsza strona wyników dla samej
 * nazwy to PWN, WSJP i Wikisłownik, bo wyszukiwarka nie ma powodu sądzić,
 * że pytanie dotyczy podmiotu. Strona, która wprost mówi „Gościnnie to
 * katalog X i giełda Y”, jest tym powodem: jest miejscem, do którego
 * `mainEntity` kieruje, gdy ktoś pyta, czym to jest.
 *
 * `mainEntity` wskazuje `#organization` ze strony głównej, a nie powiela
 * danych podmiotu. Powielone dane rozjeżdżają się przy pierwszej zmianie
 * i wtedy serwis mówi o sobie dwie różne rzeczy pod dwoma adresami.
 */
export function stronaOPodmiocieJsonLd(adres: string, sciezka: string) {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${new URL(sciezka, adres).toString()}#aboutpage`,
    url: new URL(sciezka, adres).toString(),
    name: "O Gościnnie",
    inLanguage: "pl-PL",
    isPartOf: { "@id": `${adres}/#website` },
    mainEntity: { "@id": `${adres}/#organization` },
  };
}
