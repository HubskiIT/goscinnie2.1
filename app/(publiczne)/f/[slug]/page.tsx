import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ProfilFirmyScreen } from "@/components/screens/ProfilFirmyScreen";
import { ProfilScreen } from "@/components/screens/ProfilScreen";
import { WpisBezProfiluScreen } from "@/components/screens/WpisBezProfiluScreen";
import { pobierzLokal } from "@/content/ogloszenia";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  czyPublicznyProfilDoIndeksu,
  pobierzPublicznaFirme,
  pobierzPubliczneImprezyLokalu,
  pobierzPubliczneSzczegolyFirmy,
} from "@/lib/cache-katalog";
import { pobierzProfilFirmy } from "@/lib/db/queries/firmy";
import { pobierzProfilKlienta } from "@/lib/db/queries/konto";
import { odczytajKontekstZapytania } from "@/lib/kontekst-klienta";
import { metadaneBezIndeksu, metadaneStrony } from "@/lib/metadane";
import { datyWydarzeniaJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { szczegolyNaProfil } from "@/lib/szczegoly-profil";
import {
  lokaleWg,
  TRASY,
  firma as trasaFirmy,
  impreza as trasaImprezy,
  uslugodawcyWg,
} from "@/lib/trasy";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Najpierw firma z bazy, potem przykładowe ogłoszenie z content/.
 *
 * Przykłady nie leżą w bazie, więc prawdziwa firma może dostać ten sam slug
 * co przykład. Wtedy wygrywa prawdziwa firma.
 */
async function znajdz(slug: string) {
  // Publiczna część profilu z pamięci podręcznej (lib/cache-katalog.ts).
  const zBazy = await pobierzPublicznaFirme(slug);
  if (zBazy) return { rodzaj: "baza" as const, firma: zBazy };
  const lokal = pobierzLokal(slug);
  if (lokal) return { rodzaj: "przyklad" as const, lokal };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const wynik = await znajdz(slug);
  if (!wynik) return { title: "Nie ma takiej strony" };
  if (wynik.rodzaj === "baza") {
    return metadaneStrony({
      tytul: `${wynik.firma.nazwa}, ${wynik.firma.miejscowosc.nazwa}`,
      opis: `${wynik.firma.nazwa}, ${wynik.firma.miejscowosc.nazwa}. Sprawdź ofertę i zapytaj o termin.`,
      sciezka: trasaFirmy(slug),
      indeksuj: await czyPublicznyProfilDoIndeksu(slug),
    });
  }
  /*
   * Ogłoszenie przykładowe z `content/` nie jest niczyją prawdziwą firmą,
   * więc zostaje dostępne pod linkiem i poza indeksem. Katalog pokazowy
   * w wynikach wyszukiwania to dokładnie ta cienka treść, przed którą
   * ostrzega `lib/indeksowanie.ts`.
   */
  return {
    ...metadaneBezIndeksu(
      wynik.lokal.nazwa,
      wynik.lokal.status === "visitcard"
        ? "Wpis w katalogu Gościnnie. Firma nie prowadzi jeszcze profilu."
        : "Profil lokalu w katalogu Gościnnie.",
    ),
    alternates: { canonical: trasaFirmy(slug) },
  };
}

export default async function Strona({ params, searchParams }: Props) {
  const { slug } = await params;
  const wynik = await znajdz(slug);
  if (!wynik) notFound();
  if (wynik.rodzaj === "baza") {
    /*
     * Szczegóły czytamy dopiero tutaj, gdy już wiadomo, że firma istnieje
     * i jest widoczna. Pobranie ich w `znajdz` kosztowałoby dwa zapytania
     * przy każdym wejściu na adres przykładowego ogłoszenia i przy każdym
     * trafieniu w nieistniejący slug.
     */
    const [widz, parametry] = await Promise.all([widzZZadania(await headers()), searchParams]);
    const kontekstZapytania = odczytajKontekstZapytania(parametry);
    const [szczegoly, profil, imprezy, profilKlienta] = await Promise.all([
      pobierzPubliczneSzczegolyFirmy(wynik.firma.slug),
      // Na żywo, bo zależy od widza: właściciel widzi swój profil inaczej.
      pobierzProfilFirmy(widz, wynik.firma.slug),
      pobierzPubliczneImprezyLokalu(wynik.firma.slug),
      pobierzProfilKlienta(widz),
    ]);

    const f = wynik.firma;
    const rodzajLokalu = pobierzRodzajLokalu(f.kategoria);
    const czyLokal = Boolean(rodzajLokalu);
    const zdjeciaJsonLd = [f.glowneZdjecie, ...f.galeria].filter(
      (z): z is string => typeof z === "string" && z.length > 0,
    );
    const sciezkaLokalna = czyLokal
      ? lokaleWg(f.kategoria, f.miejscowosc.slug)
      : uslugodawcyWg(f.kategoria, f.miejscowosc.slug);

    const adresBazowy = adresAplikacji();
    const adresFirmy = new URL(trasaFirmy(f.slug), adresBazowy).toString();

    const encjaJsonLd = {
      "@context": "https://schema.org",
      "@type": czyLokal ? "EventVenue" : "LocalBusiness",
      "@id": `${adresFirmy}#firma`,
      name: f.nazwa,
      description: f.opis,
      url: adresFirmy,
      ...(zdjeciaJsonLd.length === 1
        ? { image: zdjeciaJsonLd[0] }
        : zdjeciaJsonLd.length > 1
          ? { image: zdjeciaJsonLd }
          : {}),
      address: {
        "@type": "PostalAddress",
        ...(f.kontakt?.adres ? { streetAddress: f.kontakt.adres } : {}),
        addressLocality: f.miejscowosc.nazwa,
        addressRegion: f.miejscowosc.wojewodztwo,
        addressCountry: "PL",
      },
      ...(f.szerokosc !== null && f.dlugosc !== null
        ? {
            geo: {
              "@type": "GeoCoordinates",
              latitude: f.szerokosc,
              longitude: f.dlugosc,
            },
          }
        : {}),
      ...(czyLokal && f.pojemnoscMax !== null ? { maximumAttendeeCapacity: f.pojemnoscMax } : {}),
      ...(f.kontakt?.www ? { sameAs: [f.kontakt.www] } : {}),
      ...(f.cenaOd !== null
        ? {
            priceRange: `od ${Math.round(f.cenaOd / 100)} zł`,
          }
        : {}),
      ...(imprezy.length > 0
        ? {
            event: imprezy.map((imp) => {
              const adresWydarzenia = new URL(trasaImprezy(imp.slug), adresBazowy).toString();
              const daty = datyWydarzeniaJsonLd(imp.data, imp.godzinaOd, imp.godzinaDo);
              return {
                "@type": "Event",
                "@id": `${adresWydarzenia}#event`,
                name: imp.nazwa,
                startDate: daty.startDate,
                ...(daty.endDate ? { endDate: daty.endDate } : {}),
                url: adresWydarzenia,
              };
            }),
          }
        : {}),
    };

    const jsonLd = [
      encjaJsonLd,
      okruszkiJsonLd([
        { nazwa: "Gościnnie", sciezka: TRASY.glowna },
        {
          nazwa: czyLokal ? "Lokale" : "Usługodawcy",
          sciezka: czyLokal ? TRASY.lokale : TRASY.uslugodawcy,
        },
        {
          nazwa: `${rodzajLokalu ? rodzajLokalu.nazwaMnoga : f.kategoria}: ${f.miejscowosc.nazwa}`,
          sciezka: sciezkaLokalna,
        },
        { nazwa: f.nazwa, sciezka: trasaFirmy(f.slug) },
      ]),
    ];

    return (
      <>
        <JsonLd dane={jsonLd} />
        <ProfilFirmyScreen
          firma={wynik.firma}
          szczegoly={szczegolyNaProfil(szczegoly)}
          wolneTerminy={profil?.wolneTerminy ?? []}
          przyjmujeZapytania={profil?.przyjmujeZapytania ?? true}
          imprezy={imprezy}
          zalogowany={widz.rodzaj !== "anonim"}
          domyslneZapytanie={{
            imie: profilKlienta?.imie ?? "",
            telefon: profilKlienta?.telefon ?? "",
            dataWydarzenia: kontekstZapytania.termin ?? "",
            liczbaOsob: kontekstZapytania.goscie !== null ? String(kontekstZapytania.goscie) : "",
            wiadomosc: kontekstZapytania.wiadomosc ?? "",
          }}
        />
      </>
    );
  }
  // Firma, która nie przejęła jeszcze wpisu, dostaje wersję "przejmij profil".
  if (wynik.lokal.status === "visitcard") return <WpisBezProfiluScreen lokal={wynik.lokal} />;
  return <ProfilScreen lokal={wynik.lokal} />;
}
