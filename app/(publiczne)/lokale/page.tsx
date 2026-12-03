import type { Metadata } from "next";
import { headers } from "next/headers";
import { JsonLd } from "@/components/JsonLd";
import { LokaleScreen } from "@/components/screens/LokaleScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { lokaleZBazy } from "@/lib/katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy } from "@/lib/trasy";
import { odczytajKryteria } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

export const metadata: Metadata = metadaneStrony({
  tytul: "Sale i lokale na każdą okazję",
  opis: "Sale weselne, dworki, restauracje i stodoły. Obiekty na wesela, komunie, chrzciny, osiemnastki, przyjęcia firmowe i stypy. Ceny od, bez prowizji.",
  sciezka: TRASY.lokale,
});

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Strona({ searchParams }: Props) {
  // Stan wyszukiwarki czytamy z adresu i filtrujemy po stronie serwera,
  // żeby ten sam adres w nowej karcie dał ten sam wynik.
  const kryteria = odczytajKryteria(await searchParams);
  const zBazy = await lokaleZBazy(await widzZZadania(await headers()));
  const znalezione = wyszukajLokale(kryteria, zBazy);
  const prawdziwe = znalezione.filter((l) => !l.przykladowe);
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Sale i lokale", sciezka: TRASY.lokale },
    ]),
    ...(prawdziwe.length > 0
      ? [
          listaPozycjiJsonLd(
            "Sale i lokale na każdą okazję",
            prawdziwe.slice(0, 50).map((l) => ({ nazwa: l.nazwa, sciezka: trasaFirmy(l.slug) })),
          ),
        ]
      : []),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <LokaleScreen
        lokale={znalezione}
        kryteria={kryteria}
        /*
         * Wprost z kryteriów, bez przechodzenia przez rejestr: pole wyszukiwarki
         * przyjmuje nazwę wpisaną przez człowieka, nie slug. Na stronach
         * miejskich, gdzie w adresie stoi slug, nazwę rozwija `nazwaMiejscowosci`.
         */
        okolica={kryteria.miejscowosc}
      />
    </>
  );
}
