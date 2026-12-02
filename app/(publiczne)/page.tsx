import type { Metadata } from "next";
import { headers } from "next/headers";
import { MainScreen, type TrasaLokalnaLink } from "@/components/screens/MainScreen";
import { pobierzKategorie_ } from "@/content/kategorie";
import { nazwaMiejscowosci } from "@/content/miejscowosci";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzImprezy } from "@/lib/db/queries/imprezy";
import { pobierzAktywneTrasyKatalogu } from "@/lib/db/queries/katalog";
import { lokaleZBazy } from "@/lib/katalog";
import { lokaleWg, TRASY, uslugodawcyWg } from "@/lib/trasy";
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

export default async function Strona() {
  const widz = await widzZZadania(await headers());
  const [lokale, imprezy, aktywneTrasy] = await Promise.all([
    lokaleZBazy(widz),
    pobierzImprezy(widz, { okazja: null, miejscowosc: null, od: null, do: null }),
    pobierzAktywneTrasyKatalogu(widz),
  ]);

  const trasyLokalne: TrasaLokalnaLink[] = aktywneTrasy
    .map((t) => {
      const miasto = nazwaMiejscowosci(t.miejscowosc);
      if (t.rodzaj === "service") {
        const kat = pobierzKategorie_(t.kategoria);
        if (!kat) return null;
        return {
          adres: uslugodawcyWg(kat.slug, t.miejscowosc),
          etykieta: `${kat.nazwa} ${miasto}`,
        };
      }
      const rodzaj = pobierzRodzajLokalu(t.kategoria);
      if (!rodzaj) return null;
      return {
        adres: lokaleWg(rodzaj.slug, t.miejscowosc),
        etykieta: `${rodzaj.nazwaMnoga} ${miasto}`,
      };
    })
    .filter((x): x is TrasaLokalnaLink => x !== null)
    .sort((a, b) => a.etykieta.localeCompare(b.etykieta, "pl"));

  const adres = adresAplikacji();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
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
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      <MainScreen
        lokale={lokale.slice(0, 6)}
        imprezy={imprezy.slice(0, 6)}
        trasyLokalne={trasyLokalne}
      />
    </>
  );
}
