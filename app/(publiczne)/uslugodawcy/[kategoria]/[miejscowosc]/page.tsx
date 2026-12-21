import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { UslugodawcyScreen } from "@/components/screens/UslugodawcyScreen";
import { pobierzKategorie_ } from "@/content/kategorie";
import { pobierzMiejscowosc } from "@/content/miejscowosci";
import { pobierzUslugodawcow } from "@/content/ogloszenia";
import { pobierzPublicznychUslugodawcow } from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { czyIndeksowacStroneUslug } from "@/lib/strony-lokalne";
import { TRASY, firma as trasaFirmy, uslugodawcyKategoria, uslugodawcyWg } from "@/lib/trasy";
import { filtrujUslugodawcowWgMiejscowosci } from "@/lib/wyszukiwanie-serwer";

interface Props {
  params: Promise<{ kategoria: string; miejscowosc: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kategoria: slugKategorii, miejscowosc } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  const miasto = pobierzMiejscowosc(miejscowosc);
  if (!kategoria || !miasto) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: `${kategoria.nazwa}: ${miasto.nazwa}`,
    opis: `${kategoria.nazwa} w miejscowości ${miasto.nazwa} i okolicy. Ceny od, zasięg dojazdu i bezpośrednie zapytanie o termin bez prowizji.`,
    sciezka: uslugodawcyWg(kategoria.slug, miasto.slug),
    indeksuj: czyIndeksowacStroneUslug(
      kategoria.slug,
      miasto.slug,
      await pobierzPublicznychUslugodawcow(),
    ),
  });
}

export default async function Strona({ params }: Props) {
  const { kategoria: slugKategorii, miejscowosc } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  const miasto = pobierzMiejscowosc(miejscowosc);
  if (!kategoria || !miasto) notFound();

  const zBazy = await pobierzPublicznychUslugodawcow();
  const wKategorii = [...zBazy, ...pobierzUslugodawcow()].filter(
    (u) => u.kategoriaGlowna === kategoria.slug,
  );
  const pasujacy = filtrujUslugodawcowWgMiejscowosci(wKategorii, miasto);
  const nazwaListy = `${kategoria.nazwa}: ${miasto.nazwa}`;
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Usługodawcy", sciezka: TRASY.uslugodawcy },
      { nazwa: kategoria.nazwa, sciezka: uslugodawcyKategoria(kategoria.slug) },
      {
        nazwa: nazwaListy,
        sciezka: uslugodawcyWg(kategoria.slug, miasto.slug),
      },
    ]),
    ...(pasujacy.length > 0
      ? [
          listaPozycjiJsonLd(
            nazwaListy,
            pasujacy.slice(0, 50).map((u) => ({ nazwa: u.nazwa, sciezka: trasaFirmy(u.slug) })),
          ),
        ]
      : []),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <UslugodawcyScreen
        uslugodawcy={[...zBazy, ...pobierzUslugodawcow()]}
        kategoria={kategoria.slug}
        miasto={{
          slug: miasto.slug,
          nazwa: miasto.nazwa,
          pasujaceSlugi: pasujacy.map((u) => u.slug),
        }}
      />
    </>
  );
}
