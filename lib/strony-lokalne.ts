/**
 * Które strony miast wolno zaindeksować.
 *
 * DLACZEGO TO POWSTAŁO. 14 grudnia 2026 serwis zniknął z wyników Google
 * niemal w całości: z około 1500 wyświetleń dziennie na zero, bez działań
 * ręcznych i bez awarii. Mapa witryny zgłaszała wtedy 763 kombinacje okazji
 * i miasta, w większości z tą samą listą lokali pod różnymi tytułami, oraz
 * dziesiątki stron miejscowości z jednym obiektem. To najbardziej
 * prawdopodobna przyczyna, choć Google jej nie potwierdza.
 *
 * REGUŁA. Strona miasta wchodzi do indeksu, gdy ma co najmniej
 * `MIN_POZYCJI_W_INDEKSIE` pozycji, które należą właśnie do niej:
 *
 *   - rodzaj lokalu albo usługa: tyle firm z tej miejscowości,
 *   - okazja: tyle lokali z tej miejscowości, które same zadeklarowały tę
 *     okazję, albo tyle zapowiedzianych imprez na tę okazję.
 *
 * Sam pasujący rodzaj lokalu przy okazji nie wystarcza. Restauracja pasuje
 * do dziewięciu okazji naraz i to z tego brały się kopie tej samej strony.
 *
 * Firm z promienia nie liczymy, bo te same lokale podnosiłyby wtedy każdą
 * wieś wokół miasta. Strona poniżej progu działa dalej i linkuje dalej,
 * ma tylko `noindex` i nie stoi w mapie witryny. Gdy przybędzie firm,
 * wraca do indeksu sama.
 *
 * Mapa witryny, `llms.txt` i metadane stron pytają o to samo miejsce, bo adres
 * w mapie witryny przy `noindex` na stronie to sprzeczność.
 */
import type { Lokal, Uslugodawca } from "@/content/ogloszenia";
import type { AktywnaTrasaKatalogu, AktywnaTrasaOkazji } from "@/lib/seo";

export const MIN_POZYCJI_W_INDEKSIE = 3;

type LokalDoProgu = Pick<Lokal, "rodzaj" | "okazje"> & { miejscowosc: { slug: string } };
type UslugodawcaDoProgu = Pick<Uslugodawca, "kategoriaGlowna"> & { miejscowosc: { slug: string } };
interface ImprezaDoProgu {
  okazjaSlug: string;
  lokal: { miejscowoscSlug: string };
}

export function czyIndeksowacStroneLokali(
  rodzaj: string,
  miejscowosc: string,
  lokale: readonly LokalDoProgu[],
): boolean {
  const ile = lokale.filter((l) => l.rodzaj === rodzaj && l.miejscowosc.slug === miejscowosc);
  return ile.length >= MIN_POZYCJI_W_INDEKSIE;
}

export function czyIndeksowacStroneUslug(
  kategoria: string,
  miejscowosc: string,
  uslugodawcy: readonly UslugodawcaDoProgu[],
): boolean {
  const ile = uslugodawcy.filter(
    (u) => u.kategoriaGlowna === kategoria && u.miejscowosc.slug === miejscowosc,
  );
  return ile.length >= MIN_POZYCJI_W_INDEKSIE;
}

export function czyIndeksowacStroneOkazji(
  okazja: string,
  miejscowosc: string,
  lokale: readonly LokalDoProgu[],
  imprezy: readonly ImprezaDoProgu[],
): boolean {
  const zadeklarowane = lokale.filter(
    (l) => l.miejscowosc.slug === miejscowosc && l.okazje.includes(okazja),
  );
  const zapowiedziane = imprezy.filter(
    (i) => i.lokal.miejscowoscSlug === miejscowosc && i.okazjaSlug === okazja,
  );
  return (
    zadeklarowane.length >= MIN_POZYCJI_W_INDEKSIE || zapowiedziane.length >= MIN_POZYCJI_W_INDEKSIE
  );
}

interface DaneProgu {
  lokale: readonly LokalDoProgu[];
  uslugodawcy: readonly UslugodawcaDoProgu[];
  imprezy: readonly ImprezaDoProgu[];
}

/** Trasy kategorii w miastach, które wolno zgłosić do indeksu. */
export function trasyKataloguDoIndeksu<T extends AktywnaTrasaKatalogu>(
  trasy: readonly T[],
  { lokale, uslugodawcy }: DaneProgu,
): T[] {
  return trasy.filter((t) =>
    t.rodzaj === "service"
      ? czyIndeksowacStroneUslug(t.kategoria, t.miejscowosc, uslugodawcy)
      : czyIndeksowacStroneLokali(t.kategoria, t.miejscowosc, lokale),
  );
}

/** Trasy okazji w miastach, które wolno zgłosić do indeksu. */
export function trasyOkazjiDoIndeksu(
  trasy: readonly AktywnaTrasaOkazji[],
  { lokale, imprezy }: DaneProgu,
): AktywnaTrasaOkazji[] {
  return trasy.filter((t) => czyIndeksowacStroneOkazji(t.okazja, t.miejscowosc, lokale, imprezy));
}
