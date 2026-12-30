import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import type { ImprezaDoPokazania, LokalImprezy } from "@/components/screens/ImprezaScreen";
import { ImprezaScreen } from "@/components/screens/ImprezaScreen";
import { minalDzien } from "@/content/format";
import { pobierzLokal, pobierzImpreze as pobierzPrzyklad } from "@/content/ogloszenia";
import { adresAplikacji } from "@/lib/adres";
import { pobierzPublicznaImpreze } from "@/lib/cache-katalog";
import { metadaneStrony, opisImprezy } from "@/lib/metadane";
import { datyWydarzeniaJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy, impreza as trasaImprezy } from "@/lib/trasy";

interface Props {
  params: Promise<{ slug: string }>;
}

/**
 * Najpierw impreza z bazy, potem przykład z content/.
 *
 * Ta sama kolejność co przy profilu firmy w /f/[slug] i z tego samego
 * powodu: przykłady nie leżą w bazie, więc prawdziwa impreza może dostać
 * ten sam slug co przykład. Wtedy wygrywa prawdziwa.
 */
async function znajdz(
  slug: string,
): Promise<{ impreza: ImprezaDoPokazania; lokal: LokalImprezy } | null> {
  // Strona imprezy jest jednakowa dla każdego widza: z pamięci podręcznej.
  const zBazy = await pobierzPublicznaImpreze(slug);
  if (zBazy) {
    return {
      impreza: {
        nazwa: zBazy.nazwa,
        okazja: zBazy.okazja,
        data: zBazy.data,
        godzinaOd: zBazy.godzinaOd,
        godzinaDo: zBazy.godzinaDo,
        cenaBiletuGrosze: zBazy.cenaBiletuGrosze,
        cenaUOrganizatora: zBazy.cenaUOrganizatora,
        opis: zBazy.opis,
        menu: zBazy.menu,
        dlaDoroslych: zBazy.dlaDoroslych,
        zdjecia: zBazy.zdjecia,
        przykladowe: false,
      },
      lokal: {
        slug: zBazy.lokal.slug,
        nazwa: zBazy.lokal.nazwa,
        miejscowosc: zBazy.lokal.miejscowosc,
        /*
         * Powiat zamiast odległości od centrum. Odległość mają wpisaną
         * przykłady z content/, a dla firmy z bazy musielibyśmy ją liczyć
         * od czegoś, czego nikt nie wskazał: „centrum Wrocławia” jest
         * punktem odniesienia dla jednego miasta, a katalog obejmuje kraj.
         */
        dopisek: `powiat ${zBazy.lokal.powiat}`,
        maStrone: zBazy.lokal.maStrone,
      },
    };
  }

  const przyklad = pobierzPrzyklad(slug);
  if (!przyklad) return null;

  const lokal = pobierzLokal(przyklad.lokalSlug);
  if (!lokal) return null;

  return {
    impreza: {
      nazwa: przyklad.nazwa,
      okazja: przyklad.okazja,
      data: przyklad.data,
      godzinaOd: przyklad.godzinaOd,
      godzinaDo: przyklad.godzinaDo,
      cenaBiletuGrosze: przyklad.cenaBiletuGrosze,
      cenaUOrganizatora: false,
      opis: przyklad.opis,
      menu: null,
      dlaDoroslych: przyklad.dlaDoroslych,
      zdjecia: [],
      przykladowe: przyklad.przykladowe,
    },
    lokal: {
      slug: lokal.slug,
      nazwa: lokal.nazwa,
      miejscowosc: lokal.miejscowosc.nazwa,
      dopisek: `${lokal.miejscowosc.odlegloscOdCentrumKm} km od centrum Wrocławia`,
      // Przykład z content/ nie ma adresu strony i nie ma go skąd wziąć.
      maStrone: false,
    },
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const wynik = await znajdz(slug);
  if (!wynik) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: wynik.impreza.nazwa,
    opis: opisImprezy({
      data: wynik.impreza.data,
      godzinaOd: wynik.impreza.godzinaOd,
      cenaBiletuGrosze: wynik.impreza.cenaBiletuGrosze,
      cenaUOrganizatora: wynik.impreza.cenaUOrganizatora,
      lokal: wynik.lokal.nazwa,
      miejscowosc: wynik.lokal.miejscowosc,
    }),
    sciezka: trasaImprezy(slug),
    // Po swojej dacie impreza zostaje pod adresem, ale wychodzi z indeksu.
    indeksuj: !minalDzien(wynik.impreza.data),
  });
}

export default async function Strona({ params }: Props) {
  const { slug } = await params;
  const wynik = await znajdz(slug);
  if (!wynik) notFound();

  const adres = adresAplikacji();
  const adresImprezy = new URL(trasaImprezy(slug), adres).toString();
  const adresLokalu = new URL(trasaFirmy(wynik.lokal.slug), adres).toString();
  const zdjecia = wynik.impreza.zdjecia.map((z) => z.adres);
  const obrazkiJsonLd =
    zdjecia.length > 0 ? zdjecia : [new URL("/opengraph-image", adres).toString()];
  const { startDate, endDate } = datyWydarzeniaJsonLd(
    wynik.impreza.data,
    wynik.impreza.godzinaOd,
    wynik.impreza.godzinaDo,
  );

  const wydarzenieJsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    "@id": `${adresImprezy}#event`,
    name: wynik.impreza.nazwa,
    description: wynik.impreza.opis,
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: adresImprezy,
    image: obrazkiJsonLd.length === 1 ? obrazkiJsonLd[0] : obrazkiJsonLd,
    location: {
      "@type": "Place",
      name: wynik.lokal.nazwa,
      url: adresLokalu,
      address: {
        "@type": "PostalAddress",
        addressLocality: wynik.lokal.miejscowosc,
        addressCountry: "PL",
      },
    },
    organizer: {
      "@type": "Organization",
      "@id": `${adresLokalu}#organization`,
      name: wynik.lokal.nazwa,
      url: adresLokalu,
    },
    performer: {
      "@type": "Organization",
      "@id": `${adresLokalu}#organization`,
      name: wynik.lokal.nazwa,
      url: adresLokalu,
    },
    /*
     * Bez znanej ceny nie podajemy oferty wcale. Cena 0 powiedziałaby
     * Google, że wstęp jest wolny, a tego lokal nie ogłosił.
     */
    ...(wynik.impreza.cenaUOrganizatora
      ? {}
      : {
          offers: {
            "@type": "Offer",
            url: adresImprezy,
            availability: "https://schema.org/InStock",
            price:
              wynik.impreza.cenaBiletuGrosze !== null
                ? Math.round(wynik.impreza.cenaBiletuGrosze / 100)
                : 0,
            priceCurrency: "PLN",
          },
        }),
  };

  const jsonLd = [
    wydarzenieJsonLd,
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Imprezy", sciezka: TRASY.imprezy },
      { nazwa: wynik.impreza.nazwa, sciezka: trasaImprezy(slug) },
    ]),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <ImprezaScreen impreza={wynik.impreza} lokal={wynik.lokal} slug={slug} />
    </>
  );
}
