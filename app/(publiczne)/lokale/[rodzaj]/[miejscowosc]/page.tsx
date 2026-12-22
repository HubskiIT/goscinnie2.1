import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { LokaleScreen } from "@/components/screens/LokaleScreen";
import { nazwaMiejscowosci } from "@/content/miejscowosci";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import { pobierzPubliczneLokale } from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { czyIndeksowacStroneLokali } from "@/lib/strony-lokalne";
import { lokaleWg, TRASY, firma as trasaFirmy } from "@/lib/trasy";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { wyszukajLokaleZPoszerzeniem } from "@/lib/wyszukiwanie-serwer";

interface Props {
  params: Promise<{ rodzaj: string; miejscowosc: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { rodzaj: slugRodzaju, miejscowosc } = await params;
  const rodzaj = pobierzRodzajLokalu(slugRodzaju);
  if (!rodzaj) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: `${rodzaj.nazwaMnoga}: ${nazwaMiejscowosci(miejscowosc)}`,
    opis: `${rodzaj.nazwaMnoga} w ${nazwaMiejscowosci(miejscowosc)} i okolicy, z ceną od i bez prowizji od umów.`,
    sciezka: lokaleWg(rodzaj.slug, miejscowosc),
    indeksuj: czyIndeksowacStroneLokali(rodzaj.slug, miejscowosc, await pobierzPubliczneLokale()),
  });
}

export default async function Strona({ params }: Props) {
  const { rodzaj: slugRodzaju, miejscowosc } = await params;
  const rodzaj = pobierzRodzajLokalu(slugRodzaju);
  if (!rodzaj) notFound();

  const kryteria: KryteriaLokali = {
    rodzaj: rodzaj.slug,
    okazja: null,
    miejscowosc: nazwaMiejscowosci(miejscowosc),
    promienKm: 25,
    goscie: null,
    termin: null,
    udogodnienia: [],
    cechySal: [],
  };
  // Katalog z pamięci podręcznej, jak na /lokale: jest jednakowy dla każdego widza.
  const zBazy = await pobierzPubliczneLokale();
  const {
    lokale: znalezione,
    bezDanych,
    poszerzonyPromienKm,
    liczniki,
  } = wyszukajLokaleZPoszerzeniem(kryteria, zBazy);
  const nazwaListy = `${rodzaj.nazwaMnoga}: ${kryteria.miejscowosc}`;
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Lokale", sciezka: TRASY.lokale },
      {
        nazwa: nazwaListy,
        sciezka: lokaleWg(rodzaj.slug, miejscowosc),
      },
    ]),
    ...(znalezione.length > 0
      ? [
          listaPozycjiJsonLd(
            nazwaListy,
            znalezione.map((l) => ({ nazwa: l.nazwa, sciezka: trasaFirmy(l.slug) })),
          ),
        ]
      : []),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      {/* Lista jednej miejscowości jest krótka, więc idzie w całości, bez porcji. */}
      <LokaleScreen
        lokale={znalezione}
        wszystkich={znalezione.length}
        adresWiecej={null}
        kryteria={kryteria}
        poszerzonyPromienKm={poszerzonyPromienKm}
        bezDanych={bezDanych}
        liczniki={liczniki}
        okolica={kryteria.miejscowosc}
      />
    </>
  );
}
