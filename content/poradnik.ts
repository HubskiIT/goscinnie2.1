/**
 * Poradnik.
 *
 * Warstwa treści, która łapie ruch na pytania i oddaje go katalogowi oraz
 * giełdzie zleceń. Zasady i kalendarz publikacji: `docs/poradnik.md`.
 *
 * Dwie rzeczy, które ten plik egzekwuje kształtem typu, a nie dobrą wolą
 * piszącego:
 *
 *   1. `wyjscieGlowne` jest wymagane i może być `null`. Wpis z `null`
 *      nie przechodzi do publikacji (`wpisyDoPublikacji`). Tekst, który nie
 *      oddaje ruchu dalej, jest kosztem hostingu, nie treścią.
 *   2. Liczb cenowych tu nie ma i nie ma mieć. Wpis wskazuje okazję, a widełki
 *      liczy `lib/poradnik.ts` z tego samego katalogu, który widzi gość.
 *      Liczba wpisana ręcznie rozjeżdża się z katalogiem przy pierwszej
 *      nowej firmie i nikt tego nie zauważa.
 */

/**
 * Pozycja w rozbiciu kosztu. `kategoria` to slug z `content/kategorie.ts`.
 *
 * Udział trzymamy jako dwie liczby, nie jako napis „od 8 do 15 procent”.
 * Napis da się wyświetlić, ale nie da się go narysować bez wyciągania z niego
 * liczb wyrażeniem regularnym, a to psuje się przy pierwszym wpisie, który
 * sformułuje go inaczej. Z liczb powstaje i pasek, i tekst.
 */
export interface PozycjaKosztu {
  nazwa: string;
  kategoria: string | null;
  /** Dolna granica udziału w budżecie, w procentach. */
  udzialOd: number;
  udzialDo: number;
  uwaga: string;
}

export interface PytanieFaq {
  pytanie: string;
  odpowiedz: string;
}

/** Dokąd wpis oddaje ruch. Jedno na wpis, świadomie. */
export interface WyjscieGlowne {
  tekst: string;
  trasa: string;
}

export interface Wpis {
  slug: string;
  /** H1. Pytanie w formie, w jakiej pada w wyszukiwarce. */
  tytul: string;
  /** `<title>`, do 60 znaków. */
  tytulSeo: string;
  /** Meta description. Ma zawierać liczbę, nie zachętę. */
  opisSeo: string;
  /** Slug okazji z `content/okazje.ts`. Źródło danych do tabeli cen. */
  okazja: string;
  /** `null` blokuje publikację. Patrz nagłówek pliku. */
  wyjscieGlowne: WyjscieGlowne | null;
  /** Zdanie po akapicie z liczbami. */
  wstep: string;
  akapity: readonly string[];
  pozycje: readonly PozycjaKosztu[];
  faq: readonly PytanieFaq[];
  /** ISO. Zmieniane przy przeliczeniu liczb, nie przy poprawce literówki. */
  zaktualizowano: string;
}

export const WPISY: readonly Wpis[] = [
  {
    slug: "ile-kosztuje-wesele-na-100-osob",
    tytul: "Ile kosztuje wesele na 100 osób",
    tytulSeo: "Ile kosztuje wesele na 100 osób w 2027 roku",
    opisSeo:
      "Ile kosztuje wesele na 100 osób: widełki cen za osobę z katalogu Gościnnie, rozbicie na pozycje i sposób na porównanie ofert bez prowizji.",
    okazja: "wesele",
    wyjscieGlowne: {
      tekst: "Opisz wesele raz i odbierz wyceny od wolnych lokali z okolicy",
      trasa: "/dodaj-zlecenie?okazja=wesele",
    },
    wstep:
      "Największą pojedynczą pozycją jest przyjęcie, czyli sala razem z menu. Reszta budżetu rozkłada się na usługodawców i rzeczy, o których łatwo zapomnieć przy pierwszym liczeniu.",
    akapity: [
      "Cena za osobę w ofercie lokalu obejmuje zwykle menu, obsługę kelnerską i salę. Alkohol, tort i nocleg bywają liczone osobno i to jest najczęstsze źródło różnicy między wyceną a rachunkiem. Pytaj o to wprost przy pierwszej rozmowie.",
      "Termin przesuwa cenę bardziej niż standard lokalu. Sobota w lipcu i sierpniu jest najdroższa, piątek i niedziela schodzą zauważalnie niżej, a listopad i luty potrafią być tańsze o kilkadziesiąt złotych na osobie przy tym samym menu.",
      "Liczba gości działa w dwie strony. Powyżej pewnego progu lokal schodzi z ceny jednostkowej, ale poniżej minimum logistycznego dolicza opłatę za wyłączność sali. Próg warto ustalić, zanim zaczniesz skracać listę gości.",
    ],
    pozycje: [
      {
        nazwa: "Sala i menu",
        kategoria: null,
        udzialOd: 55,
        udzialDo: 70,
        uwaga: "Cena za osobę razy liczba gości. Sprawdź, czy obejmuje obsługę i wyłączność sali.",
      },
      {
        nazwa: "Oprawa muzyczna",
        kategoria: "zespol-muzyczny",
        udzialOd: 8,
        udzialDo: 15,
        uwaga: "Zespół kosztuje więcej niż DJ, ale zwykle obejmuje nagłośnienie i prowadzenie.",
      },
      {
        nazwa: "Fotograf",
        kategoria: "fotograf",
        udzialOd: 5,
        udzialDo: 10,
        uwaga: "Pytaj o liczbę godzin i termin oddania zdjęć, nie o liczbę kadrów.",
      },
      {
        nazwa: "Film",
        kategoria: "film",
        udzialOd: 4,
        udzialDo: 8,
        uwaga: "Często ten sam zespół co fotograf, taniej w pakiecie niż osobno.",
      },
      {
        nazwa: "Dekoracje",
        kategoria: "dekoracje",
        udzialOd: 3,
        udzialDo: 8,
        uwaga: "Część lokali ma własne dekoracje w cenie. Zapytaj, zanim zamówisz osobno.",
      },
      {
        nazwa: "Wodzirej",
        kategoria: "wodzirej",
        udzialOd: 2,
        udzialDo: 5,
        uwaga: "Bywa w pakiecie z zespołem. Osobno ma sens przy dużej liczbie gości.",
      },
    ],
    faq: [
      {
        pytanie: "Czy cena za osobę obejmuje alkohol?",
        odpowiedz:
          "Zwykle nie. Lokale podają cenę za menu i obsługę, a alkohol rozliczają osobno albo pozwalają przywieźć własny za opłatą korkową. To pytanie zadaj przy pierwszej rozmowie, bo przesuwa budżet najbardziej.",
      },
      {
        pytanie: "Ile wcześniej rezerwuje się salę na wesele?",
        odpowiedz:
          "Soboty w sezonie od maja do września schodzą najszybciej, często z rocznym wyprzedzeniem. Terminy poza sezonem i dni inne niż sobota bywają wolne jeszcze kilka miesięcy przed.",
      },
      {
        pytanie: "Czy Gościnnie pobiera prowizję od wesela?",
        odpowiedz:
          "Nie. Klient nie płaci za serwis nigdy i za nic. Umowę i pieniądze ustalasz bezpośrednio z lokalem i usługodawcami.",
      },
      {
        pytanie: "Co zrobić, gdy budżet nie domyka się przy 100 gościach?",
        odpowiedz:
          "Najpierw sprawdź termin, bo zmiana soboty na piątek albo wyjście poza sezon obniża cenę za osobę przy tym samym menu. Dopiero potem skracaj listę gości, pamiętając o minimum logistycznym sali.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    /*
     * Szkic. `wyjscieGlowne: null` trzyma go poza publikacją, i to nie jest
     * zaślepka na potrzeby testu, tylko prawdziwy stan tego tekstu: wpis
     * o fotografie ma oddawać ruch do `/uslugodawcy/fotograf`, a ta ścieżka
     * jeszcze nie istnieje. Kategorie usługodawców żyją dziś pod parametrem
     * `?kategoria=`, więc nie ma dokąd linkować.
     *
     * Wpis wejdzie do serwisu w dniu, w którym ścieżka powstanie: wystarczy
     * wypełnić to pole. Do tego czasu nie ma go na liście, pod własnym
     * adresem ani w mapie witryny.
     */
    slug: "ile-kosztuje-fotograf-na-wesele",
    tytul: "Ile kosztuje fotograf na wesele",
    tytulSeo: "Ile kosztuje fotograf na wesele",
    opisSeo:
      "Ile kosztuje fotograf na wesele: widełki, co wchodzi w pakiet i o co pytać przy wycenie.",
    okazja: "wesele",
    wyjscieGlowne: null,
    wstep: "",
    akapity: [],
    pozycje: [],
    faq: [],
    zaktualizowano: "2026-12-09",
  },
];

/**
 * Wpisy, które wolno opublikować.
 *
 * Filtr jest jednolinijkowy i to jest jego zaleta: ta sama lista zasila
 * stronę poradnika, stronę wpisu i mapę witryny, więc wpis bez wyjścia
 * głównego nie prześlizgnie się żadną z trzech dróg.
 */
export function wpisyDoPublikacji(): readonly Wpis[] {
  return WPISY.filter((wpis) => wpis.wyjscieGlowne !== null);
}

export function pobierzWpis(slug: string): Wpis | undefined {
  return wpisyDoPublikacji().find((wpis) => wpis.slug === slug);
}
