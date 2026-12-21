/**
 * Metadane jednej strony: tytuł, opis, adres kanoniczny i Open Graph.
 *
 * DLACZEGO TO JEST FUNKCJA, A NIE TRZY POLA WPISANE W KAŻDEJ STRONIE
 *
 * Metadane w App Routerze dziedziczą się **całymi obiektami, nie polami**.
 * Strona, która dopisze do siebie samo `openGraph: { url }`, zastępuje tym
 * cały `openGraph` z `app/layout.tsx`, czyli gubi `siteName`, `locale`, typ
 * i opis. Efekt jest gorszy niż brak zmiany: link wklejony w komunikator
 * pokazuje goły adres, bo karta podglądu nie ma z czego powstać.
 *
 * Dlatego adres kanoniczny i Open Graph wychodzą zawsze razem, z jednego
 * miejsca, komplet za każdym razem.
 *
 * DLACZEGO ADRES KANONICZNY JEST TU WYMAGANY
 *
 * `/lokale` przyjmuje sześć parametrów wyszukiwania: `rodzaj`, `m`, `km`,
 * `goscie`, `termin` i `u`. Każda kombinacja to dla wyszukiwarki osobny adres
 * z niemal tą samą treścią, a samych znaczników udogodnień jest kilkanaście.
 * Bez adresu kanonicznego katalog zgłasza do indeksu setki wariantów jednej
 * strony i sam sobie odbiera pozycję. Ścieżka bez parametrów rozstrzyga to
 * raz na zawsze, więc typ nie pozwala jej pominąć.
 */
import type { Metadata } from "next";
import { CENA_U_ORGANIZATORA, dataDluga, WSTEP_WOLNY, zlote } from "@/content/format";

interface Opis {
  /** Tytuł bez marki. Markę dokłada szablon z `app/layout.tsx`. */
  tytul: string;
  opis: string;
  /**
   * Ścieżka kanoniczna, zawsze bez parametrów zapytania.
   *
   * Względna, nie bezwzględna: Next rozwija ją po `metadataBase`, więc ten
   * sam kod daje poprawny adres lokalnie, na podglądzie i na produkcji.
   */
  sciezka: string;
  /**
   * `false` dokłada `noindex, follow`: strona działa i linkuje, ale nie wchodzi
   * do wyników. O stronach miast decyduje `lib/strony-lokalne.ts`.
   */
  indeksuj?: boolean;
}

export function metadaneStrony({ tytul, opis, sciezka, indeksuj = true }: Opis): Metadata {
  return {
    ...(indeksuj ? {} : { robots: { index: false, follow: true } }),
    title: tytul,
    description: opis,
    alternates: { canonical: sciezka },
    openGraph: {
      type: "website",
      locale: "pl_PL",
      siteName: "Gościnnie",
      title: tytul,
      description: opis,
      url: sciezka,
    },
    twitter: {
      card: "summary_large_image",
      title: tytul,
      description: opis,
    },
  };
}

/**
 * Metadane strony, której w indeksie być nie ma: logowanie, rejestracja, panel.
 *
 * `follow: true` jest celowe. Strona nie ma się pokazywać w wynikach, ale
 * linki z niej, czyli cała stopka z katalogiem, mają dalej prowadzić roboty
 * w głąb serwisu. `nofollow` zamykałoby drogę do stron, które indeksujemy.
 *
 * Nie czyta flagi `INDEKSOWANIE`, bo tu kierunek jest stały: te strony są
 * zamknięte także po otwarciu katalogu.
 */
export function metadaneBezIndeksu(tytul: string, opis: string): Metadata {
  return {
    title: tytul,
    description: opis,
    robots: { index: false, follow: true },
  };
}

/**
 * Dane, z których składa się opis imprezy w wynikach wyszukiwania.
 *
 * Celowo płaski zestaw pól, a nie typ ekranu: ta funkcja ma być wołana
 * z `generateMetadata` i z testu, a nie ciągnąć za sobą całego
 * `ImprezaDoPokazania` ze zdjęciami i flagą przykładu.
 */
export interface DaneOpisuImprezy {
  data: string;
  godzinaOd: string;
  /** `null` znaczy wstęp wolny, chyba że `cenaUOrganizatora`. */
  cenaBiletuGrosze: number | null;
  cenaUOrganizatora: boolean;
  lokal: string;
  miejscowosc: string;
}

/** Ile znaków Google pokazuje, zanim utnie opis wielokropkiem. */
const MAKS_ZNAKOW_OPISU = 160;

const ZACHETA = "Zapytaj o miejsca bez prowizji.";

/** Bez polskich znaków i wielkości liter, do porównywania nazw. */
function doPorownania(tekst: string): string {
  return tekst
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0142/g, "l");
}

/**
 * Opis imprezy pokazywany w wynikach wyszukiwania.
 *
 * SKĄD SIĘ WZIĄŁ. Poprzedni opis brzmiał „‹nazwa› w ‹lokal›, ‹miejscowość›”,
 * czyli powtarzał tytuł i nie dokładał ani jednej informacji. Przy imprezie
 * „Sylwester 2026/2027 w Gościńcu — Włocławek” w lokalu „Gościniec Włocławek”
 * wychodziło z tego zdanie, w którym słowo Włocławek stało trzy razy, a cena
 * i godzina, czyli jedyne rzeczy, o które pyta ktoś szukający sylwestra,
 * leżały na stronie i nie trafiały do wyniku.
 *
 * To nie jest kosmetyka. W grudniu 2026 strony imprez miały 5 540 wyświetleń
 * przy 115 kliknięciach, czyli CTR 2,1%. Opis jest jedyną częścią wyniku,
 * na którą mamy wpływ bez zmiany pozycji, i działa od najbliższej wizyty
 * robota, a nie od ponownego zaindeksowania serwisu.
 *
 * KOLEJNOŚĆ JEST CZĘŚCIĄ PROJEKTU: najpierw cena, potem termin, na końcu
 * miejsce. Cena rozstrzyga, czy ktoś w ogóle kliknie, a przy sylwestrze
 * rozstrzyga najszybciej ze wszystkiego.
 *
 * MIEJSCOWOŚĆ TYLKO WTEDY, GDY NIE MA JEJ W NAZWIE LOKALU. „Gościniec
 * Włocławek, Włocławek” wygląda jak błąd generatora i zjada znaki, których
 * i tak brakuje.
 *
 * Opis jest skracany, a nie ucinany w połowie słowa: najpierw odpada
 * zachęta, potem miejscowość. Zdanie przycięte przez Google wielokropkiem
 * czyta się gorzej niż zdanie krótsze, ale całe.
 */
export function opisImprezy(dane: DaneOpisuImprezy): string {
  const cena = dane.cenaUOrganizatora
    ? `${CENA_U_ORGANIZATORA.charAt(0).toUpperCase()}${CENA_U_ORGANIZATORA.slice(1)}`
    : dane.cenaBiletuGrosze === null
      ? `${WSTEP_WOLNY.charAt(0).toUpperCase()}${WSTEP_WOLNY.slice(1)}`
      : `${zlote(dane.cenaBiletuGrosze)} od osoby`;

  const nazwaZawieraMiasto = doPorownania(dane.lokal).includes(doPorownania(dane.miejscowosc));
  const miejsce = nazwaZawieraMiasto ? dane.lokal : `${dane.lokal}, ${dane.miejscowosc}`;

  const termin = `${dataDluga(dane.data)} od ${dane.godzinaOd}`;

  const pelny = `${cena}. ${termin}, ${miejsce}. ${ZACHETA}`;
  if (pelny.length <= MAKS_ZNAKOW_OPISU) return pelny;

  const bezZachety = `${cena}. ${termin}, ${miejsce}.`;
  if (bezZachety.length <= MAKS_ZNAKOW_OPISU) return bezZachety;

  return `${cena}. ${termin}, ${dane.lokal}.`;
}
