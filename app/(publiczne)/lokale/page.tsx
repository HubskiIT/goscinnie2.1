import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { LokaleScreen } from "@/components/screens/LokaleScreen";
import { pobierzPubliczneLokale } from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { adresNastepnejPorcji, odczytajIle } from "@/lib/porcje";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy } from "@/lib/trasy";
import { odczytajKryteria } from "@/lib/wyszukiwanie";
import {
  dopasujMiejscowosc,
  policzCechyLokali,
  wyszukajLokaleZPoszerzeniem,
} from "@/lib/wyszukiwanie-serwer";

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
  const parametry = await searchParams;
  const kryteria = odczytajKryteria(parametry);
  /*
   * Katalog jest jednakowy dla każdego widza, więc bierzemy wersję z pamięci
   * podręcznej (lib/cache-katalog.ts), a nie pytamy bazy przy każdym wejściu.
   */
  const zBazy = await pobierzPubliczneLokale();
  const ile = odczytajIle(parametry);
  const { lokale: znalezione, poszerzonyPromienKm } = wyszukajLokaleZPoszerzeniem(kryteria, zBazy);
  const licznikiCech = policzCechyLokali(kryteria, zBazy, poszerzonyPromienKm);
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
        lokale={znalezione.slice(0, ile)}
        wszystkich={znalezione.length}
        adresWiecej={adresNastepnejPorcji(TRASY.lokale, parametry, ile, znalezione.length)}
        maUdogodnienia={zBazy.some((l) => l.udogodnienia.length > 0)}
        kryteria={kryteria}
        licznikiCech={licznikiCech}
        poszerzonyPromienKm={poszerzonyPromienKm}
        /*
         * Wprost z kryteriów, bez przechodzenia przez rejestr: pole wyszukiwarki
         * przyjmuje nazwę wpisaną przez człowieka, nie slug. Na stronach
         * miejskich, gdzie w adresie stoi slug, nazwę rozwija `nazwaMiejscowosci`.
         */
        okolica={
          kryteria.miejscowosc === null
            ? null
            : (dopasujMiejscowosc(kryteria.miejscowosc)?.nazwa ?? kryteria.miejscowosc)
        }
      />
    </>
  );
}
