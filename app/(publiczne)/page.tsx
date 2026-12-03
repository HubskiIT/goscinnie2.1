import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { MainScreen, type PopularneMiasto, type Sezon } from "@/components/screens/MainScreen";
import type { Lokal } from "@/content/ogloszenia";
import { adresAplikacji } from "@/lib/adres";
import { pobierzPubliczneImprezy, pobierzPubliczneLokale } from "@/lib/cache-katalog";
import type { ImprezaPubliczna } from "@/lib/db/queries/imprezy";
import { PARAMETRY_IMPREZ } from "@/lib/filtry";
import { TRASY } from "@/lib/trasy";
import { PARAMETRY } from "@/lib/wyszukiwanie";

const TYTUL_GLOWNEJ = "Gościnnie, sale i usługodawcy na każdą okazję";
const OPIS_GLOWNEJ =
  "Sale, lokale i usługodawcy na wesela, komunie, chrzciny, osiemnastki i przyjęcia firmowe. Wystaw zlecenie i odbierz oferty. Klient nie płaci prowizji.";

/*
 * Tytuł `absolute`, nie zwykły napis: szablon z `app/layout.tsx` dokleja
 * „| Gościnnie", więc tytuł „Gościnnie" dałby „Gościnnie | Gościnnie".
 * Strona główna jest jedynym miejscem, gdzie marka stoi w tytule sama.
 *
 * Open Graph i Twitter muszą być podane w komplecie, bo w App Routerze
 * obiekt `openGraph` zastępuje w całości ten z `app/layout.tsx` (samo `url`
 * kasowało `siteName`, `locale`, `type` i opis).
 */
export const metadata: Metadata = {
  title: { absolute: TYTUL_GLOWNEJ },
  description: OPIS_GLOWNEJ,
  alternates: { canonical: TRASY.glowna },
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "Gościnnie",
    title: TYTUL_GLOWNEJ,
    description: OPIS_GLOWNEJ,
    url: TRASY.glowna,
  },
  twitter: {
    card: "summary_large_image",
    title: TYTUL_GLOWNEJ,
    description: OPIS_GLOWNEJ,
  },
};

/** Ile kafli miast pokazuje strona główna. Cztery w rzędzie, dwa rzędy. */
const KAFLI_MIAST = 8;

/**
 * Miasta z największą liczbą lokali, do kafli na stronie głównej.
 *
 * Zastępują dawną ścianę kilkudziesięciu linków „Hotele Ustka”, „Kluby
 * Sopot”. Lokalne strony SEO zostają pod swoimi adresami i w sitemap.xml,
 * znika tylko ich lista ze strony głównej, bo dla człowieka była szumem.
 */
function popularneMiasta(lokale: readonly Lokal[]): PopularneMiasto[] {
  const wgMiasta = new Map<string, PopularneMiasto>();
  for (const lokal of lokale) {
    const { slug, nazwa } = lokal.miejscowosc;
    const miasto = wgMiasta.get(slug) ?? {
      nazwa,
      adres: `${TRASY.lokale}?${PARAMETRY.miejscowosc}=${encodeURIComponent(nazwa)}`,
      ileLokali: 0,
      zdjecie: null,
    };
    miasto.ileLokali += 1;
    miasto.zdjecie ??= lokal.zdjecie ?? null;
    wgMiasta.set(slug, miasto);
  }
  return [...wgMiasta.values()]
    .filter((m) => m.ileLokali >= 2)
    .sort((a, b) => b.ileLokali - a.ileLokali || a.nazwa.localeCompare(b.nazwa, "pl"))
    .slice(0, KAFLI_MIAST);
}

/**
 * Akcent sezonowy: najczęstsza okazja wśród zapowiedzianych imprez, gdy ma
 * ich co najmniej kilka. Dziś to Sylwester, w lutym będą to walentynki,
 * bez zmiany kodu.
 */
function sezon(imprezy: readonly ImprezaPubliczna[]): Sezon | null {
  const wgOkazji = new Map<string, ImprezaPubliczna[]>();
  for (const impreza of imprezy) {
    wgOkazji.set(impreza.okazja, [...(wgOkazji.get(impreza.okazja) ?? []), impreza]);
  }
  const [okazja, lista] =
    [...wgOkazji.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (!okazja || !lista || lista.length < 5) return null;

  // Zero to wstęp wolny albo brak ceny w ogłoszeniu, nie „od 0 zł za osobę”.
  const ceny = lista.flatMap((i) =>
    i.cenaBiletuGrosze !== null && i.cenaBiletuGrosze > 0 ? [i.cenaBiletuGrosze] : [],
  );
  const rok = new Date(lista[0]?.data ?? Date.now()).getFullYear();
  const tytul = okazja === "Sylwester" ? `Sylwester ${rok}/${rok + 1}` : okazja;
  const slugOkazji = okazja
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/\s+/g, "-");

  return {
    tytul,
    adres: `${TRASY.imprezy}?${PARAMETRY_IMPREZ.okazja}=${slugOkazji}`,
    ileImprez: lista.length,
    cenaOdGrosze: ceny.length > 0 ? Math.min(...ceny) : null,
  };
}

/**
 * Sześć lokali na stronę główną: ze zdjęciem i ceną, każdy z innego miasta.
 *
 * Kolejność zmienia się raz na dobę (skrót ze sluga i daty), żeby na górze
 * nie stały zawsze te same nazwy zaczynające się od cyfry i litery A.
 * Raz na dobę, a nie przy każdym wejściu, bo strona trzyma się w pamięci
 * podręcznej, a losowanie na żądanie i tak zostałoby zamrożone.
 */
function wybraneLokale(lokale: readonly Lokal[], ile = 6): Lokal[] {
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

export default async function Strona() {
  const [lokale, imprezy] = await Promise.all([
    pobierzPubliczneLokale(),
    pobierzPubliczneImprezy(),
  ]);

  const adres = adresAplikacji();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${adres}/#website`,
      name: "Gościnnie",
      alternateName: "goscinnie.pl",
      url: adres,
      inLanguage: "pl-PL",
      potentialAction: {
        "@type": "SearchAction",
        target: `${adres}${TRASY.lokale}?${PARAMETRY.miejscowosc}={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${adres}/#organization`,
      name: "Gościnnie",
      url: adres,
      logo: new URL("/opengraph-image", adres).toString(),
      description:
        "Katalog sal, lokali i usługodawców na wesela, komunie, chrzciny, osiemnastki i przyjęcia firmowe oraz giełda zleceń bez prowizji od umów.",
      areaServed: {
        "@type": "Country",
        name: "Polska",
      },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: new URL(TRASY.kontakt, adres).toString(),
        availableLanguage: ["Polish"],
      },
    },
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <MainScreen
        lokale={wybraneLokale(lokale)}
        imprezy={imprezy.slice(0, 6)}
        miasta={popularneMiasta(lokale)}
        sezon={sezon(imprezy)}
      />
    </>
  );
}
