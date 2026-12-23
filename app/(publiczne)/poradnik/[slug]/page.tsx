import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import {
  type KontekstOkazji,
  type MiastoWpisu,
  type PozycjaZeSciezka,
  WpisScreen,
} from "@/components/screens/WpisScreen";
import { pobierzKategorie } from "@/content/kategorie";
import { nazwaMiejscowosci } from "@/content/miejscowosci";
import type { Lokal } from "@/content/ogloszenia";
import { pobierzOkazje_ } from "@/content/okazje";
import { okazjeZWezlem, pobierzWpis, wpisyDoPublikacji, wpisyOkazji } from "@/content/poradnik";
import {
  pobierzPubliczneAktywneTrasy,
  pobierzPubliczneImprezy,
  pobierzPubliczneLokale,
} from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { statystykiCen } from "@/lib/poradnik";
import { aktywneTrasyOkazji, artykulJsonLd, faqJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { trasyOkazjiDoIndeksu } from "@/lib/strony-lokalne";
import {
  okazjaWg,
  poradnikOkazji,
  TRASY,
  okazja as trasaOkazji,
  uslugodawcyKategoria,
  wpisPoradnika,
} from "@/lib/trasy";

/** Ilu gości dotyczy akapit z odpowiedzią. Z tytułu pierwszego wpisu. */
const GOSCI = 100;
const MIAST_W_BLOKU = 5;

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return wpisyDoPublikacji().map((wpis) => ({ slug: wpis.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const wpis = pobierzWpis(slug);
  if (!wpis) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: wpis.tytulSeo,
    opis: wpis.opisSeo,
    sciezka: wpisPoradnika(wpis.slug),
  });
}

export default async function Strona({ params }: Props) {
  const { slug } = await params;
  const wpis = pobierzWpis(slug);
  if (!wpis) notFound();

  /*
   * Katalog czytany tak jak na stronach okazji: w `try`, bo strona treściowa
   * ma się wyświetlić także wtedy, gdy baza nie odpowiada. Brak cen i awaria
   * odczytu to dwa różne stany i ekran pokazuje je inaczej.
   */
  let lokale: Lokal[] = [];
  let miasta: MiastoWpisu[] = [];
  let blad = false;
  try {
    const [wszystkieLokale, trasy, imprezy] = await Promise.all([
      pobierzPubliczneLokale(),
      pobierzPubliczneAktywneTrasy(),
      pobierzPubliczneImprezy(),
    ]);
    lokale = wszystkieLokale;
    miasta = trasyOkazjiDoIndeksu(aktywneTrasyOkazji(trasy), {
      lokale: wszystkieLokale,
      uslugodawcy: [],
      imprezy,
    })
      .filter((trasa) => trasa.okazja === wpis.okazja)
      .slice(0, MIAST_W_BLOKU)
      .map((trasa) => ({
        nazwa: nazwaMiejscowosci(trasa.miejscowosc),
        trasa: okazjaWg(wpis.okazja, trasa.miejscowosc),
      }));
  } catch {
    blad = true;
  }

  /*
   * Rodzaje lokali bierzemy ze słownika okazji, nie z pola `okazje` lokalu:
   * to pole jest puste dla każdej firmy z bazy. Patrz komentarz
   * w `lib/poradnik.ts`.
   */
  const okazjaWpisu = pobierzOkazje_(wpis.okazja);
  const statystyki =
    blad || okazjaWpisu === undefined ? null : statystykiCen(lokale, okazjaWpisu.rodzajeLokali);

  /*
   * Kontekst okazji i wpisy pokrewne. Oba z `content/`, więc stoją poza
   * `try` wyżej: awaria bazy zabiera ceny, nie odnośniki.
   */
  const kontekstOkazji: KontekstOkazji | null =
    okazjaWpisu === undefined
      ? null
      : {
          nazwa: okazjaWpisu.nazwa,
          naCo: okazjaWpisu.naCo,
          trasaKatalogu: trasaOkazji(okazjaWpisu.slug),
          trasaWezla: okazjeZWezlem().includes(okazjaWpisu.slug)
            ? poradnikOkazji(okazjaWpisu.slug)
            : null,
        };
  const pokrewne = wpisyOkazji(wpis.okazja)
    .filter((inny) => inny.slug !== wpis.slug)
    .map((inny) => ({ tytul: inny.tytul, trasa: wpisPoradnika(inny.slug) }));

  const kategorie = pobierzKategorie();
  const pozycje: PozycjaZeSciezka[] = wpis.pozycje.map((pozycja) => {
    const kategoria =
      pozycja.kategoria === null ? undefined : kategorie.find((k) => k.slug === pozycja.kategoria);
    return {
      nazwa: pozycja.nazwa,
      udzialOd: pozycja.udzialOd,
      udzialDo: pozycja.udzialDo,
      uwaga: pozycja.uwaga,
      trasa: kategoria === undefined ? null : uslugodawcyKategoria(kategoria.slug),
    };
  });

  return (
    <>
      <JsonLd
        dane={okruszkiJsonLd([
          { nazwa: "Gościnnie", sciezka: TRASY.glowna },
          { nazwa: "Poradnik", sciezka: TRASY.poradnik },
          { nazwa: wpis.tytul, sciezka: wpisPoradnika(wpis.slug) },
        ])}
      />
      <JsonLd
        dane={artykulJsonLd({
          tytul: wpis.tytul,
          opis: wpis.opisSeo,
          sciezka: wpisPoradnika(wpis.slug),
          zaktualizowano: wpis.zaktualizowano,
        })}
      />
      <JsonLd dane={faqJsonLd(wpis.faq)} />
      <WpisScreen
        wpis={wpis}
        statystyki={statystyki}
        blad={blad}
        pozycje={pozycje}
        miasta={miasta}
        gosci={GOSCI}
        okazja={kontekstOkazji}
        pokrewne={pokrewne}
      />
    </>
  );
}
