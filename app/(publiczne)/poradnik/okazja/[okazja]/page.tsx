import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { PoradnikScreen, type PozycjaListy } from "@/components/screens/PoradnikScreen";
import { pobierzOkazje_ } from "@/content/okazje";
import { okazjeZWezlem, wpisyOkazji } from "@/content/poradnik";
import { metadaneStrony } from "@/lib/metadane";
import { okruszkiJsonLd } from "@/lib/seo";
import { poradnikOkazji, TRASY } from "@/lib/trasy";

/**
 * Węzeł okazji w poradniku: `/poradnik/okazja/{okazja}`.
 *
 * Istnieje tylko dla okazji, które mają dość wpisów — próg trzyma
 * `content/poradnik.ts`. Węzeł z jednym odnośnikiem powtarzałby tytuł i opis
 * wpisu, do którego prowadzi, i stawał z nim w wynikach o tę samą frazę.
 * Dopóki okazja nie przejdzie progu, wejście do wpisu daje strona okazji
 * w katalogu, a ten adres oddaje 404.
 *
 * Dlatego `generateStaticParams` zwraca wyłącznie okazje z węzłem: lista
 * rośnie sama, gdy dochodzi drugi wpis, i nie wymaga pamiętania o niej.
 */
interface Props {
  params: Promise<{ okazja: string }>;
}

export function generateStaticParams() {
  return okazjeZWezlem().map((okazja) => ({ okazja }));
}

/** Okazja, która ma węzeł. `undefined` prowadzi do 404 w obu eksportach. */
function okazjaZWezlem(slug: string) {
  if (!okazjeZWezlem().includes(slug)) return undefined;
  return pobierzOkazje_(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { okazja: slug } = await params;
  const okazja = okazjaZWezlem(slug);
  if (!okazja) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: `${okazja.nazwa}: ile kosztuje i jak zorganizować`,
    opis: `Wpisy poradnika o tym, ile kosztuje ${okazja.naCo} i jak je zorganizować. Liczby policzone z obiektów w katalogu Gościnnie, z datą przeliczenia.`,
    sciezka: poradnikOkazji(okazja.slug),
  });
}

export default async function Strona({ params }: Props) {
  const { okazja: slug } = await params;
  const okazja = okazjaZWezlem(slug);
  if (!okazja) notFound();

  const pozycje: PozycjaListy[] = wpisyOkazji(okazja.slug).map((wpis) => ({
    wpis,
    nazwaOkazji: okazja.nazwa,
  }));

  return (
    <>
      <JsonLd
        dane={okruszkiJsonLd([
          { nazwa: "Gościnnie", sciezka: TRASY.glowna },
          { nazwa: "Poradnik", sciezka: TRASY.poradnik },
          { nazwa: okazja.nazwa, sciezka: poradnikOkazji(okazja.slug) },
        ])}
      />
      <PoradnikScreen
        pozycje={pozycje}
        naglowek={`${okazja.nazwa}: ile to kosztuje i jak to zorganizować`}
        wstep={`Wszystkie wpisy poradnika o tym, ile kosztuje ${okazja.naCo}. Przy każdej liczbie piszemy, z ilu obiektów ją policzyliśmy i kiedy.`}
        okruszki={[
          { nazwa: "Gościnnie", trasa: TRASY.glowna },
          { nazwa: "Poradnik", trasa: TRASY.poradnik },
          { nazwa: okazja.nazwa, trasa: null },
        ]}
      />
    </>
  );
}
