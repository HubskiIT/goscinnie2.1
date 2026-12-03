import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { UslugodawcyScreen } from "@/components/screens/UslugodawcyScreen";
import { pobierzKategorie_ } from "@/content/kategorie";
import { nazwaMiejscowosci } from "@/content/miejscowosci";
import { pobierzUslugodawcow } from "@/content/ogloszenia";
import { widzZZadania } from "@/lib/auth/widz";
import { uslugodawcyZBazy } from "@/lib/katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy, uslugodawcyWg } from "@/lib/trasy";

interface Props {
  params: Promise<{ kategoria: string; miejscowosc: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kategoria: slugKategorii, miejscowosc } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  if (!kategoria) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: `${kategoria.nazwa}: ${nazwaMiejscowosci(miejscowosc)}`,
    opis: `${kategoria.nazwa} w ${nazwaMiejscowosci(miejscowosc)} i okolicy. Ceny od, bez prowizji od umów.`,
    sciezka: uslugodawcyWg(kategoria.slug, miejscowosc),
  });
}

export default async function Strona({ params }: Props) {
  const { kategoria: slugKategorii, miejscowosc } = await params;
  const kategoria = pobierzKategorie_(slugKategorii);
  if (!kategoria) notFound();
  const zBazy = await uslugodawcyZBazy(await widzZZadania(await headers()));
  const nazwaMiejsca = nazwaMiejscowosci(miejscowosc);
  const nazwaListy = `${kategoria.nazwa}: ${nazwaMiejsca}`;
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Usługodawcy", sciezka: TRASY.uslugodawcy },
      {
        nazwa: nazwaListy,
        sciezka: uslugodawcyWg(kategoria.slug, miejscowosc),
      },
    ]),
    ...(zBazy.length > 0
      ? [
          listaPozycjiJsonLd(
            nazwaListy,
            zBazy.map((u) => ({ nazwa: u.nazwa, sciezka: trasaFirmy(u.slug) })),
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
