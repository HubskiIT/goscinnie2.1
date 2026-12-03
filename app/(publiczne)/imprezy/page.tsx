import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ImprezyScreen, type PozycjaZapowiedzi } from "@/components/screens/ImprezyScreen";
import { CENA_U_ORGANIZATORA, dzienTygodnia, WSTEP_WOLNY, zlote } from "@/content/format";
import { type Impreza, pobierzLokal } from "@/content/ogloszenia";
import { pobierzPubliczneImprezy, pobierzPubliczneImprezyWg } from "@/lib/cache-katalog";
import { type ImprezaPubliczna, pobierzImprezy } from "@/lib/db/queries/imprezy";
import { odczytajKryteriaImprez, wyszukajImprezy } from "@/lib/filtry";
import { metadaneStrony } from "@/lib/metadane";
import { adresNastepnejPorcji, odczytajIle } from "@/lib/porcje";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, impreza as trasaImprezy } from "@/lib/trasy";
import { dopasujMiejscowosc } from "@/lib/wyszukiwanie-serwer";

export const metadata: Metadata = metadaneStrony({
  tytul: "Imprezy w okolicy",
  opis: "Wydarzenia organizowane przez lokale w Twojej okolicy, z datą, miejscem i ceną wstępu.",
  sciezka: TRASY.imprezy,
});

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const MIESIAC = new Intl.DateTimeFormat("pl-PL", { month: "short" });

/**
 * Cena biletu na napis. Brak ceny i zero to jedno: wstęp wolny. Wyjątek to
 * impreza z importu, której ogłoszenie ceny nie podało: tam ceny nie znamy.
 */
function cena(grosze: number | null, uOrganizatora = false): string {
  if (uOrganizatora) return CENA_U_ORGANIZATORA;
  return grosze === null || grosze === 0 ? WSTEP_WOLNY : zlote(grosze);
}

function godziny(od: string, doGodziny: string | null): string {
  return doGodziny === null ? `od ${od}` : `${od} do ${doGodziny}`;
}

function zBazy(impreza: ImprezaPubliczna): PozycjaZapowiedzi {
  const data = new Date(impreza.data);
  return {
    slug: impreza.slug,
    day: String(data.getDate()),
    month: MIESIAC.format(data),
    title: impreza.nazwa,
    place: `${impreza.lokal.nazwa}, ${impreza.lokal.miejscowosc}`,
    time: `${dzienTygodnia(impreza.data)}, ${godziny(impreza.godzinaOd, impreza.godzinaDo)}`,
    tags: impreza.dlaDoroslych ? ["dla dorosłych"] : [],
    price: cena(impreza.cenaBiletuGrosze, impreza.cenaUOrganizatora),
    zdjecie: impreza.zdjecia[0] ?? null,
    opis: impreza.opis,
    przykladowe: false,
  };
}

function zPrzykladow(impreza: Impreza): PozycjaZapowiedzi {
  const data = new Date(impreza.data);
  const lokal = pobierzLokal(impreza.lokalSlug);
  return {
    slug: impreza.slug,
    day: String(data.getDate()),
    month: MIESIAC.format(data),
    title: impreza.nazwa,
    place: lokal === undefined ? "" : `${lokal.nazwa}, ${lokal.miejscowosc.nazwa}`,
    time: `${dzienTygodnia(impreza.data)}, ${godziny(impreza.godzinaOd, impreza.godzinaDo)}`,
    tags: impreza.dlaDoroslych ? ["dla dorosłych"] : [],
    price: cena(impreza.cenaBiletuGrosze),
    zdjecie: null,
    opis: impreza.opis,
    przykladowe: true,
  };
}

/**
 * Zapowiedzi: najpierw prawdziwe imprezy z bazy, potem przykłady.
 *
 * Przykłady zostają, dopóki prawdziwych jest mało, i są oznaczone jako
 * przykłady. Pusta sekcja zapowiedzi wygląda jak awaria serwisu, a nie
 * jak „nikt jeszcze nic nie zapowiedział”, i odstrasza pierwszy lokal,
 * który miałby coś dodać.
 *
 * Prawdziwe idą pierwsze, bo to one są treścią, a przykład ma pokazywać,
 * jak wygląda wpis, a nie konkurować o uwagę.
 */
export default async function Strona({ searchParams }: Props) {
  const parametry = await searchParams;
  const kryteria = odczytajKryteriaImprez(parametry);
  /*
   * Pole „Miejscowość” podpowiada „np. Wrocław”, a baza porównuje slug
   * miejscowości. Wpisane „Wrocław” dawało więc zero imprez, choć we
   * Wrocławiu było ich dziesięć. Nazwę zamieniamy na slug tak samo jak
   * wyszukiwarka lokali; nierozpoznane słowo zostaje bez zmian.
   */
  const kryteriaBazy = {
    ...kryteria,
    miejscowosc: dopasujMiejscowosc(kryteria.miejscowosc)?.slug ?? kryteria.miejscowosc,
  };

  /*
   * Zapowiedzi są jednakowe dla każdego widza, więc bez filtra dat bierzemy
   * je z pamięci podręcznej. Filtr dat ma za dużo kombinacji, żeby je
   * buforować, więc wtedy pytamy bazę wprost, jako anonim.
   */
  const zBazyDane =
    kryteriaBazy.od === null && kryteriaBazy.do === null
      ? kryteriaBazy.okazja === null && kryteriaBazy.miejscowosc === null
        ? await pobierzPubliczneImprezy()
        : await pobierzPubliczneImprezyWg(kryteriaBazy.okazja, kryteriaBazy.miejscowosc)
      : await pobierzImprezy({ rodzaj: "anonim" }, kryteriaBazy);
  const ile = odczytajIle(parametry);
  const przyklady = wyszukajImprezy(kryteria);

  const imprezy = [...zBazyDane.map(zBazy), ...przyklady.map(zPrzykladow)];
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Imprezy w okolicy", sciezka: TRASY.imprezy },
    ]),
    ...(zBazyDane.length > 0
      ? [
          listaPozycjiJsonLd(
            "Imprezy organizowane przez lokale",
            zBazyDane.slice(0, 50).map((i) => ({ nazwa: i.nazwa, sciezka: trasaImprezy(i.slug) })),
          ),
        ]
      : []),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <ImprezyScreen
        imprezy={imprezy.slice(0, ile)}
        wszystkich={imprezy.length}
        adresWiecej={adresNastepnejPorcji(TRASY.imprezy, parametry, ile, imprezy.length)}
        kryteria={kryteria}
      />
    </>
  );
}
