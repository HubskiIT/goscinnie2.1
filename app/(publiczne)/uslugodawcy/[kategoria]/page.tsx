import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { UslugodawcyScreen } from "@/components/screens/UslugodawcyScreen";
import { pobierzKategorie, pobierzKategorie_ } from "@/content/kategorie";
import { pobierzUslugodawcow } from "@/content/ogloszenia";
import { pobierzPublicznychUslugodawcow } from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy, uslugodawcyKategoria } from "@/lib/trasy";

interface Props {
  params: Promise<{ kategoria: string }>;
}

export function generateStaticParams() {
  return pobierzKategorie().map((k) => ({ kategoria: k.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kategoria: slugKategorii } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  if (!kategoria) return { title: "Nie ma takiej strony" };

  return metadaneStrony({
    tytul:
      kategoria.slug === "inne"
        ? "Inne usługi na uroczystości"
        : `${kategoria.nazwa} na uroczystości`,
    opis: `${kategoria.nazwa} na wesele, komunię, chrzciny i imprezy firmowe. Zasięg dojazdu, ceny od i bezpośrednie zapytanie o termin bez prowizji.`,
    sciezka: uslugodawcyKategoria(kategoria.slug),
  });
}

export default async function Strona({ params }: Props) {
  const { kategoria: slugKategorii } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  if (!kategoria) notFound();

  const zBazy = await pobierzPublicznychUslugodawcow();
  const pasujacy = zBazy.filter((u) => u.kategoriaGlowna === kategoria.slug);
  const tytulListy =
    kategoria.slug === "inne"
      ? "Inne usługi na uroczystości"
      : `${kategoria.nazwa} na uroczystości`;

  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Usługodawcy", sciezka: TRASY.uslugodawcy },
      { nazwa: kategoria.nazwa, sciezka: uslugodawcyKategoria(kategoria.slug) },
    ]),
    ...(pasujacy.length > 0
      ? [
          listaPozycjiJsonLd(
            tytulListy,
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
      />
    </>
  );
}
