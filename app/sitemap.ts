import type { MetadataRoute } from "next";
import { KATEGORIE_USLUGODAWCOW } from "@/content/kategorie";
import { OKAZJE } from "@/content/okazje";
import { okazjeZWezlem, wpisyDoPublikacji } from "@/content/poradnik";
import { adresAplikacji } from "@/lib/adres";
import { pobierzImprezy } from "@/lib/db/queries/imprezy";
import { pobierzAktywneTrasyKatalogu, pobierzSlugiFirmDoSitemapy } from "@/lib/db/queries/katalog";
import { lokaleZBazy, uslugodawcyZBazy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import { aktywneTrasyOkazji } from "@/lib/seo";
import { PLATNOSCI_WLACZONE } from "@/lib/serwis";
import { trasyKataloguDoIndeksu, trasyOkazjiDoIndeksu } from "@/lib/strony-lokalne";
import {
  firma,
  impreza,
  okazja,
  okazjaWg,
  poradnikOkazji,
  TRASY,
  uslugodawcyKategoria,
  wpisPoradnika,
} from "@/lib/trasy";

/**
 * Mapa witryny.
 *
 * Widz jest **anonimowy i wpisany wprost**, a nie czytany z żądania. Mapa
 * witryny jest jedna dla wszystkich i ma pokazywać dokładnie to, co widzi
 * ktoś bez konta. Gdyby brała widza z sesji, treść zależałaby od tego, kto
 * akurat ją pobrał, a wyszukiwarka dostałaby adresy, do których nie ma wstępu.
 *
 * Profile firm pochodzą z bazy. Wcześniej stały tu trzy przykładowe wpisy
 * z `content/`, wskazujące na ogłoszenia pokazowe — mapa witryny obiecywała
 * wyszukiwarkom treść, która nie jest niczyją prawdziwą firmą.
 *
 * Czego tu nie ma i nie ma mieć: `/moje`, `/panel`, `/wiadomosci`,
 * `/weryfikacja` i `/nowe-haslo`. Wymagają sesji albo tokenu z maila,
 * a `app/robots.ts` zabrania ich indeksowania wprost.
 */
const ANONIM: Widz = { rodzaj: "anonim" };

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Liczone przy wywołaniu, nie przy wczytaniu modułu: stała na górze pliku
  // zamarzała na wartości z momentu budowania.
  const adres = adresAplikacji();

  const sciezki = [
    TRASY.glowna,
    TRASY.lokale,
    TRASY.uslugodawcy,
    TRASY.zlecenia,
    TRASY.dodajZlecenie,
    TRASY.imprezy,
    TRASY.zglosImpreze,
    TRASY.dlaFirm,
    ...(PLATNOSCI_WLACZONE ? [TRASY.cennik] : []),
    TRASY.kontakt,
    TRASY.regulamin,
    TRASY.politykaPrywatnosci,
    /*
     * Logowania tu nie ma i nie ma mieć. Ekran, który nie ma treści dla
     * kogoś niezalogowanego, nie wnosi do indeksu nic, a od teraz ma w
     * metadanych `index: false` (lib/metadane.ts). Adres w mapie witryny
     * przy znaczniku `noindex` na stronie to sprzeczność, którą Search
     * Console zgłasza jako błąd pokrycia.
     *
     * Rozdroża rejestracji i obu jego dróg też tu nie ma, z tego samego
     * powodu i od tej samej zmiany. Wcześniej stały w mapie jako „strony
     * wejściowe dla firm i dla klientów”, ale wejściem z wyszukiwarki nie
     * był żaden z tych formularzy, tylko `/dla-firm`, `/lokale` i `/okazje`.
     * Przy marce, której wyszukiwarka jeszcze nie rozpoznaje, te trzy adresy
     * wychodziły w wynikach nad stroną główną.
     */
    TRASY.oNas,
    TRASY.poradnik,
    /*
     * Węzły okazji w poradniku. Przez `okazjeZWezlem`, czyli przez ten sam
     * próg, który decyduje o istnieniu adresu: okazja bez węzła oddaje 404,
     * a adres z mapy witryny prowadzący w 404 to błąd pokrycia w Search
     * Console.
     */
    ...okazjeZWezlem().map((o) => poradnikOkazji(o)),
    ...KATEGORIE_USLUGODAWCOW.map((k) => uslugodawcyKategoria(k.slug)),
    ...OKAZJE.map((o) => okazja(o.slug)),
  ];

  /*
   * Awaria bazy nie może wywrócić mapy witryny.
   *
   * `sitemap.xml` bez profili jest niekompletny, ale `sitemap.xml`, które
   * oddaje 500, znika z indeksu w całości razem ze stronami statycznymi.
   * Tańszy błąd wygrywa.
   */
  let profile: { slug: string; zmieniono: Date }[] = [];
  let imprezy: Awaited<ReturnType<typeof pobierzImprezy>> = [];
  let lokale: Awaited<ReturnType<typeof lokaleZBazy>> = [];
  let uslugodawcy: Awaited<ReturnType<typeof uslugodawcyZBazy>> = [];
  let trasyKatalogu: {
    rodzaj: "venue" | "service" | null;
    kategoria: string;
    miejscowosc: string;
  }[] = [];
  try {
    [profile, imprezy, trasyKatalogu, lokale, uslugodawcy] = await Promise.all([
      pobierzSlugiFirmDoSitemapy(ANONIM),
      pobierzImprezy(ANONIM, { okazja: null, miejscowosc: null, od: null, do: null }),
      pobierzAktywneTrasyKatalogu(ANONIM),
      lokaleZBazy(ANONIM),
      uslugodawcyZBazy(ANONIM),
    ]);
  } catch (blad) {
    console.error("Mapa witryny: nie udało się pobrać danych:", blad);
  }

  // Strony miast poniżej progu mają `noindex`, więc w mapie ich nie ma.
  const daneProgu = { lokale, uslugodawcy, imprezy };
  const stronyLokalne = trasyKataloguDoIndeksu(trasyKatalogu, daneProgu).map((t) =>
    t.rodzaj === "service"
      ? `/uslugodawcy/${t.kategoria}/${t.miejscowosc}`
      : `/lokale/${t.kategoria}/${t.miejscowosc}`,
  );
  const stronyOkazjiLokalnych = trasyOkazjiDoIndeksu(
    aktywneTrasyOkazji(trasyKatalogu),
    daneProgu,
  ).map((t) => okazjaWg(t.okazja, t.miejscowosc));

  /*
   * `lastModified` podajemy wyłącznie tam, gdzie mamy prawdziwą datę zmiany
   * z bazy (`profile`). Wstawianie `new Date()` przy każdym pobraniu sitemapy
   * dla stron statycznych sprawia, że Google przestaje ufać polu `<lastmod>`.
   */
  return [
    ...sciezki.map((sciezka) => ({
      url: new URL(sciezka, adres).toString(),
    })),
    ...stronyLokalne.map((sciezka) => ({
      url: new URL(sciezka, adres).toString(),
    })),
    ...stronyOkazjiLokalnych.map((sciezka) => ({
      url: new URL(sciezka, adres).toString(),
    })),
    ...profile.map((p) => ({
      url: new URL(firma(p.slug), adres).toString(),
      lastModified: p.zmieniono,
    })),
    ...imprezy.map((i) => ({
      url: new URL(impreza(i.slug), adres).toString(),
    })),
    /*
     * Poradnik ma prawdziwy `lastmod`, bo wpis niesie własną datę
     * przeliczenia liczb. To jedyne miejsce poza profilami, gdzie mamy
     * datę, która coś znaczy.
     *
     * Przez `wpisyDoPublikacji`, nie przez `WPISY`: wpis bez wyjścia
     * głównego nie trafia do mapy witryny tą samą drogą, którą nie trafia
     * na listę i pod własny adres.
     */
    ...wpisyDoPublikacji().map((wpis) => ({
      url: new URL(wpisPoradnika(wpis.slug), adres).toString(),
      lastModified: new Date(wpis.zaktualizowano),
    })),
  ];
}
