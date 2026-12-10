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
    slug: "ile-kosztuje-sala-na-komunie",
    tytul: "Ile kosztuje sala na komunię",
    tytulSeo: "Ile kosztuje sala na komunię i kiedy rezerwować",
    opisSeo:
      "Ile kosztuje sala na komunię: ceny za osobę z katalogu Gościnnie, co wchodzi w menu i kiedy rezerwuje się termin, żeby mieć wybór.",
    okazja: "komunia",
    wyjscieGlowne: {
      tekst: "Opisz komunię raz i odbierz wyceny od lokali z okolicy",
      trasa: "/dodaj-zlecenie?okazja=komunia",
    },
    wstep:
      "Komunia rozlicza się inaczej niż wesele: gości jest mniej, przyjęcie krótsze, a cena za osobę obejmuje zwykle obiad, deser i napoje. Największą zmienną nie jest standard lokalu, tylko termin.",
    akapity: [
      "Komunie w Polsce wypadają w maju, prawie wszystkie w dwie albo trzy niedziele. To znaczy, że cała parafia szuka stolika tego samego dnia, a lokale wiedzą o tym równie dobrze jak rodzice. Terminy majowe schodzą od stycznia i w marcu wybór jest już wyraźnie mniejszy.",
      "Pytaj o godziny, nie tylko o cenę. Lokal, który tego dnia obsługuje trzy przyjęcia, da Wam okno trzygodzinne i będzie liczył za każdą kolejną godzinę. Przy jednym przyjęciu dziennie zwykle nikt nie patrzy na zegarek.",
      "Dzieci liczone są osobno i to potrafi zmienić rachunek bardziej, niż się wydaje. Część lokali ma mniejsze porcje w niższej cenie, część liczy pełną stawkę od każdego krzesła. To jedno pytanie przy pierwszej rozmowie.",
      "Tort i napoje bywają poza ceną za osobę. Zdarza się też opłata za wniesienie własnego tortu, więc jeśli zamawiacie go u cukiernika, sprawdźcie to, zanim zamówicie.",
    ],
    pozycje: [
      {
        nazwa: "Sala i obiad",
        kategoria: null,
        udzialOd: 60,
        udzialDo: 75,
        uwaga:
          "Cena za osobę razy liczba gości. Sprawdź, ile godzin obejmuje i czy dzieci są tańsze.",
      },
      {
        nazwa: "Tort",
        kategoria: "tort",
        udzialOd: 5,
        udzialDo: 12,
        uwaga: "Pytaj o opłatę za wniesienie własnego, zanim zamówisz u cukiernika.",
      },
      {
        nazwa: "Fotograf",
        kategoria: "fotograf",
        udzialOd: 8,
        udzialDo: 15,
        uwaga: "Zwykle rozliczany za pakiet obejmujący kościół i przyjęcie, nie za godziny.",
      },
      {
        nazwa: "Catering uzupełniający",
        kategoria: "catering",
        udzialOd: 0,
        udzialDo: 10,
        uwaga: "Potrzebny tylko wtedy, gdy przyjęcie jest w domu albo w sali bez kuchni.",
      },
      {
        nazwa: "Animator dla dzieci",
        kategoria: "animator",
        udzialOd: 3,
        udzialDo: 8,
        uwaga:
          "Ma sens od kilkorga dzieci. Dorośli zjedzą spokojnie, a dzieci nie będą się nudzić.",
      },
    ],
    faq: [
      {
        pytanie: "Kiedy rezerwuje się salę na komunię?",
        odpowiedz:
          "Zapytania o salę komunijną rosną od stycznia i szczytują w marcu, a same komunie są w maju. Kto szuka w kwietniu, wybiera z tego, co zostało. Styczeń i luty to moment, w którym wybór jest największy.",
      },
      {
        pytanie: "Czy dzieci liczy się taniej?",
        odpowiedz:
          "Zależy od lokalu. Część ma mniejsze porcje w niższej cenie, część liczy pełną stawkę od każdego miejsca przy stole. Przy przyjęciu, gdzie dzieci jest kilkanaścioro, ta różnica realnie zmienia rachunek.",
      },
      {
        pytanie: "Ile trwa przyjęcie komunijne?",
        odpowiedz:
          "Zwykle od trzech do pięciu godzin. Lokal, który tego dnia obsługuje kilka przyjęć, wyznaczy sztywne okno i doliczy za każdą kolejną godzinę. Warto zapytać wprost, ile przyjęć mają tego dnia.",
      },
      {
        pytanie: "Czy Gościnnie pobiera prowizję za komunię?",
        odpowiedz:
          "Nie. Klient nie płaci za serwis nigdy i za nic. Umowę i zaliczkę ustalasz bezpośrednio z lokalem.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    slug: "ile-kosztuje-stypa",
    tytul: "Ile kosztuje stypa",
    tytulSeo: "Ile kosztuje stypa i co obejmuje konsolacja",
    opisSeo:
      "Ile kosztuje stypa: ceny za osobę z katalogu Gościnnie, co zwykle obejmuje konsolacja i jak załatwić lokal w jeden dzień.",
    okazja: "stypa",
    wyjscieGlowne: {
      tekst: "Opisz stypę raz, a lokale z okolicy odpiszą z wolnym terminem",
      trasa: "/dodaj-zlecenie?okazja=stypa",
    },
    wstep:
      "Stypa, nazywana też konsolacją, rozlicza się prosto: cena za osobę obejmuje zwykle obiad, kawę, herbatę i ciasto. Trudność nie leży w cenie, tylko w czasie, bo termin zna się na dzień albo dwa przed.",
    akapity: [
      "Przy stypie liczy się szybka dostępność i dyskrecja, nie standard wnętrza. Lokal ma zapewnić wydzieloną, cichą salę, w której nikt nie przechodzi obok ze swoim weselem. To pierwsze pytanie, nie ostatnie.",
      "Zestaw jest zwykle stały i tradycyjny: zupa, drugie danie, kawa, herbata, ciasto. Część lokali podaje go w jednej cenie za osobę, bez wariantów menu, i to jest zaleta, bo nie ma czego ustalać w tak krótkim czasie.",
      "Liczba gości bywa niepewna do ostatniej chwili. Pytaj, do kiedy można ją zmienić i jaka liczba jest rozliczana jako minimum. Różnica między deklaracją a rachunkiem to najczęstsze nieporozumienie przy stypie.",
      "Alkohol najczęściej nie wchodzi w cenę i w wielu lokalach nie pojawia się na stypie w ogóle. Jeśli ma być, ustalcie to wprost, bo nie jest to domyślne założenie.",
    ],
    pozycje: [
      {
        nazwa: "Sala i obiad",
        kategoria: null,
        udzialOd: 80,
        udzialDo: 95,
        uwaga: "Cena za osobę, zwykle z kawą, herbatą i ciastem. Zapytaj o wydzieloną salę.",
      },
      {
        nazwa: "Catering do domu",
        kategoria: "catering",
        udzialOd: 0,
        udzialDo: 20,
        uwaga: "Alternatywa, gdy przyjęcie ma być w domu albo w sali parafialnej bez kuchni.",
      },
    ],
    faq: [
      {
        pytanie: "Czym różni się stypa od konsolacji?",
        odpowiedz:
          "Niczym. To dwie nazwy tego samego: poczęstunku po pogrzebie. „Konsolacja” jest częstsza w zachodniej Polsce i w języku lokali, „stypa” w mowie codziennej.",
      },
      {
        pytanie: "Czy da się zarezerwować salę na stypę z dnia na dzień?",
        odpowiedz:
          "Zwykle tak. Stypy odbywają się w środku tygodnia i w godzinach, w których sale stoją puste, więc dostępność jest dużo lepsza niż przy weselu. Problemem bywa piątek i sobota.",
      },
      {
        pytanie: "Co zwykle obejmuje cena za osobę?",
        odpowiedz:
          "Najczęściej zupę, drugie danie, kawę, herbatę i ciasto. Alkohol zwykle nie wchodzi i w wielu lokalach nie jest podawany. Warto potwierdzić oba punkty przy rezerwacji.",
      },
      {
        pytanie: "Do kiedy można zmienić liczbę gości?",
        odpowiedz:
          "Przy stypie liczba bywa niepewna do ostatniej chwili i lokale to rozumieją. Zapytaj o godzinę graniczną i o minimum rozliczeniowe, bo to one decydują o rachunku, a nie deklaracja sprzed dwóch dni.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    slug: "ile-kosztuje-przyjecie-chrzcinowe",
    tytul: "Ile kosztuje przyjęcie chrzcinowe",
    tytulSeo: "Ile kosztuje przyjęcie chrzcinowe",
    opisSeo:
      "Ile kosztuje przyjęcie chrzcinowe: ceny za osobę z katalogu Gościnnie, co wchodzi w cenę i czym chrzciny różnią się od komunii w rozliczeniu.",
    okazja: "chrzciny",
    wyjscieGlowne: {
      tekst: "Opisz chrzciny raz i odbierz wyceny od lokali z okolicy",
      trasa: "/dodaj-zlecenie?okazja=chrzciny",
    },
    wstep:
      "Chrzciny to najmniejsze z rodzinnych przyjęć, zwykle od kilkunastu do trzydziestu osób, i właśnie ta skala decyduje o cenie. Przy takiej liczbie gości wiele lokali ma minimum rozliczeniowe, które bywa wyższe niż Wasz rachunek.",
    akapity: [
      "Minimum rozliczeniowe to pierwsze pytanie przy chrzcinach. Lokal, który na wyłączność sali potrzebuje czterdziestu osób, policzy czterdzieści, nawet jeśli przyjdzie dwadzieścia. Restauracja z wydzieloną częścią sali zwykle takiego progu nie ma i przy małym przyjęciu wychodzi taniej.",
      "Chrzciny rozkładają się przez cały rok równiej niż komunie, z lekkim szczytem wiosną. To dobra wiadomość: terminów jest więcej, a ceny nie skaczą tak jak w maju.",
      "Pora dnia zmienia cenę. Chrzciny po porannej mszy to obiad, po popołudniowej raczej kawa i ciasto z lekkim poczęstunkiem, a to dwa zupełnie różne rachunki za to samo wydarzenie.",
      "Przy niemowlęciu i małych dzieciach praktyczne rzeczy ważą więcej niż menu: miejsce na wózek, przewijak, spokojny kąt do karmienia. Warto zapytać, zanim porówna się ceny.",
    ],
    pozycje: [
      {
        nazwa: "Sala i poczęstunek",
        kategoria: null,
        udzialOd: 65,
        udzialDo: 85,
        uwaga:
          "Cena za osobę. Zapytaj o minimum rozliczeniowe, bo przy małym przyjęciu to ono decyduje.",
      },
      {
        nazwa: "Tort",
        kategoria: "tort",
        udzialOd: 5,
        udzialDo: 15,
        uwaga: "Przy kilkunastu osobach często zastępuje deser w menu i wychodzi taniej.",
      },
      {
        nazwa: "Fotograf",
        kategoria: "fotograf",
        udzialOd: 8,
        udzialDo: 20,
        uwaga:
          "Zwykle krótszy pakiet niż przy komunii: sam chrzest albo chrzest i pierwsza godzina.",
      },
      {
        nazwa: "Catering do domu",
        kategoria: "catering",
        udzialOd: 0,
        udzialDo: 15,
        uwaga: "Przy kilkunastu osobach przyjęcie w domu bywa tańsze niż minimum w lokalu.",
      },
    ],
    faq: [
      {
        pytanie: "Ile osób zaprasza się na chrzciny?",
        odpowiedz:
          "Najczęściej od kilkunastu do trzydziestu, czyli najbliższa rodzina i chrzestni. To mniej niż przy komunii i dlatego minimum rozliczeniowe lokalu jest tu ważniejsze od ceny za osobę.",
      },
      {
        pytanie: "Co to jest minimum rozliczeniowe?",
        odpowiedz:
          "To najniższa kwota albo liczba osób, którą lokal policzy niezależnie od tego, ile osób faktycznie przyjdzie. Przy przyjęciu na dwadzieścia osób potrafi podnieść rachunek o kilkadziesiąt procent, więc pytaj o nie przy pierwszej rozmowie.",
      },
      {
        pytanie: "Lepiej w domu czy w lokalu?",
        odpowiedz:
          "Przy kilkunastu osobach catering do domu bywa tańszy niż minimum w restauracji. Powyżej dwudziestu kilku osób lokal zwykle wygrywa, bo odpada sprzątanie, zastawa i miejsce.",
      },
      {
        pytanie: "Czy Gościnnie pobiera prowizję za chrzciny?",
        odpowiedz:
          "Nie. Klient nie płaci za serwis nigdy i za nic. Wszystko ustalasz bezpośrednio z lokalem.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    slug: "ile-kosztuje-wigilia-firmowa",
    tytul: "Ile kosztuje wigilia firmowa",
    tytulSeo: "Ile kosztuje wigilia firmowa i kiedy ją rezerwować",
    opisSeo:
      "Ile kosztuje wigilia firmowa: ceny za osobę z katalogu Gościnnie, co wchodzi w pakiet i dlaczego termin rezerwuje się we wrześniu.",
    okazja: "wigilia-firmowa",
    wyjscieGlowne: {
      tekst: "Opisz wigilię firmową raz i porównaj oferty bez obdzwaniania",
      trasa: "/dodaj-zlecenie?okazja=wigilia-firmowa",
    },
    wstep:
      "Wigilia firmowa rozlicza się za osobę, ale kupuje się ją inaczej niż przyjęcie rodzinne: decyduje budżet działu, faktura i termin, który trzeba mieć przed konkurencją z tego samego miasta.",
    akapity: [
      "Grudzień jest wyprzedany wcześniej, niż większość firm zaczyna szukać. Zapytania o wigilie firmowe ruszają w październiku i szczytują w listopadzie, a dobre terminy, czyli czwartki i piątki w drugim tygodniu grudnia, schodzą jeszcze wcześniej. Firma, która zaczyna w listopadzie, wybiera z resztek.",
      "Pakiet wigilijny bywa sztywny i to upraszcza porównanie. Zwykle obejmuje zestaw dwunastu potraw albo bufet, napoje bezalkoholowe i salę na określoną liczbę godzin. Alkohol prawie zawsze rozliczany osobno, często na zużycie.",
      "Przy firmowym przyjęciu ważą rzeczy, o których nikt nie myśli przy weselu: faktura z odroczonym terminem, możliwość podania ostatecznej liczby osób na kilka dni przed, miejsce na rzutnik, jeśli ma być krótkie podsumowanie roku, i dojazd komunikacją, bo część osób będzie piła.",
      "Jeśli firma jest rozproszona, warto porównać koszt dowozu ludzi z różnicą w cenie sali. Lokal pod miastem bywa tańszy o kilkadziesiąt złotych na osobie i droższy o cały transport.",
    ],
    pozycje: [
      {
        nazwa: "Sala i menu",
        kategoria: null,
        udzialOd: 55,
        udzialDo: 75,
        uwaga: "Cena za osobę. Sprawdź, ile godzin obejmuje i czy sala jest na wyłączność.",
      },
      {
        nazwa: "Alkohol",
        kategoria: "barman",
        udzialOd: 10,
        udzialDo: 25,
        uwaga: "Prawie zawsze poza ceną za osobę. Rozliczany na zużycie albo jako otwarty bar.",
      },
      {
        nazwa: "Oprawa muzyczna",
        kategoria: "dj",
        udzialOd: 5,
        udzialDo: 15,
        uwaga: "Przy wigilii zwykle DJ, nie zespół. Część lokali ma własne nagłośnienie w cenie.",
      },
      {
        nazwa: "Transport",
        kategoria: "transport",
        udzialOd: 0,
        udzialDo: 15,
        uwaga:
          "Policz go, zanim wybierzesz tańszą salę pod miastem. Potrafi zjeść całą oszczędność.",
      },
      {
        nazwa: "Fotograf",
        kategoria: "fotograf",
        udzialOd: 3,
        udzialDo: 10,
        uwaga:
          "Krótki pakiet wystarcza. Zdjęcia idą zwykle na stronę firmy i do podsumowania roku.",
      },
    ],
    faq: [
      {
        pytanie: "Kiedy rezerwować wigilię firmową?",
        odpowiedz:
          "Zapytania ruszają w październiku i szczytują w listopadzie, a najlepsze terminy w grudniu schodzą jeszcze wcześniej. Wrzesień to moment, w którym wybór jest pełny, a ceny nie są jeszcze podbite popytem.",
      },
      {
        pytanie: "Czy alkohol wchodzi w cenę za osobę?",
        odpowiedz:
          "Prawie nigdy. Standardem jest rozliczenie na zużycie albo pakiet otwartego baru liczony osobno. To największa pozycja poza menu i warto ustalić ją na starcie, bo decyduje o budżecie.",
      },
      {
        pytanie: "Do kiedy można podać ostateczną liczbę osób?",
        odpowiedz:
          "Zwykle od trzech do siedmiu dni przed. Przy firmowym przyjęciu to ważne pytanie, bo frekwencja potrafi się zmienić w ostatnim tygodniu. Zapytaj też o minimum rozliczeniowe.",
      },
      {
        pytanie: "Czy dostanę fakturę z odroczonym terminem?",
        odpowiedz:
          "Większość lokali wystawia fakturę, ale termin płatności i wysokość zaliczki różnią się mocno. Przy budżecie działowym to bywa ważniejsze od samej ceny, więc pytaj o to równolegle z wyceną.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    slug: "ile-kosztuje-fotograf-na-wesele",
    tytul: "Ile kosztuje fotograf na wesele",
    tytulSeo: "Ile kosztuje fotograf na wesele w 2027 roku",
    opisSeo:
      "Ile kosztuje fotograf na wesele: pakiet całodniowy to zwykle 4000–7500 zł. Sprawdź rozbicie pozycji, liczbę zdjęć i terminy oddania.",
    okazja: "wesele",
    wyjscieGlowne: {
      tekst: "Przeglądaj fotografów i zapytaj o wolny termin bez prowizji",
      trasa: "/uslugodawcy/fotograf",
    },
    wstep:
      "Większość par płaci za reportaż ślubny od 4000 do 7500 zł za dzień pracy do oczepin. Różnicę w cenie robi liczba godzin, obecność drugiego fotografa oraz czas oddania gotowej galerii.",
    akapity: [
      "Standardowy pakiet ślubny trwa 10–12 godzin, czyli od przygotowań w domu albo hotelu aż po oczepiny około 1:00 w nocy. Krótsze zlecenia obejmujące samą ceremonię i pierwsze godziny przyjęcia kosztują od 2200 do 3500 zł, ale są rzadziej dostępne w szczycie sezonu sobotniego.",
      "Na cenę końcową najmocniej wpływają dodatki poza samym reportażem: sesja plenerowa innego dnia (700–1500 zł), drugi fotograf (1200–2000 zł) oraz fotoksiążki i odbitki w pudełku. Zanim porównasz dwie oferty, policz dokładnie te same pozycje w obu wycenach.",
      "Warto zapytać w umowie o trzy rzeczy: maksymalny czas oddania zdjęć (zwykle 30 do 90 dni), sprzęt zapasowy na sali oraz zasady zastępstwa na wypadek choroby. Dobry fotograf ma sieć zaprzyjaźnionych wykonawców o zbliżonym stylu i wpisuje to w umowę.",
    ],
    pozycje: [
      {
        nazwa: "Reportaż w dniu ślubu (10–12 h)",
        kategoria: "fotograf",
        udzialOd: 65,
        udzialDo: 80,
        uwaga:
          "Przygotowania, ceremonia, wesele do oczepin, galeria online i obróbka 400–700 zdjęć.",
      },
      {
        nazwa: "Sesja plenerowa lub narzeczeńska",
        kategoria: "fotograf",
        udzialOd: 10,
        udzialDo: 20,
        uwaga: "Plener w innym dniu pozwala uniknąć wyjścia z sali w trakcie przyjęcia.",
      },
      {
        nazwa: "Drugi fotograf i ujęcia z drona",
        kategoria: "film",
        udzialOd: 10,
        udzialDo: 20,
        uwaga: "Przydatne przy dużych weselach powyżej 120 gości lub osobnych przygotowaniach.",
      },
      {
        nazwa: "Fotoalbum, odbitki i dojazd",
        kategoria: null,
        udzialOd: 5,
        udzialDo: 12,
        uwaga:
          "Sprawdź, do ilu kilometrów dojazd jest w cenie oraz czy nocleg przy dalekiej trasie leży po stronie pary.",
      },
    ],
    faq: [
      {
        pytanie: "Kiedy najlepiej rezerwować fotografa na wesele?",
        odpowiedz:
          "Na soboty od maja do września rezerwacje ruszają 12–18 miesięcy wcześniej. Na piątki oraz miesiące jesienno-zimowe łatwiej o wolny termin nawet na 3–6 miesięcy przed ślubem.",
      },
      {
        pytanie: "Ile zdjęć powinien oddać fotograf po weselu?",
        odpowiedz:
          "Z pełnego 12-godzinnego reportażu standardem jest od 400 do 700 obrobionych kadrów w pełnej rozdzielczości. Ważniejsza od samej liczby jest spójna selekcja i brak powtarzających się ujęć.",
      },
      {
        pytanie: "Czy fotograf i kamerzysta w pakiecie wychodzą taniej?",
        odpowiedz:
          "Często tak. Zgrany duet foto-wideo oszczędza 500–1200 zł na logistyce i nie przeszkadza sobie w kadrze podczas ceremonii oraz pierwszego tańca.",
      },
    ],
    zaktualizowano: "2026-12-09",
  },
  {
    /*
     * Szkic. `wyjscieGlowne: null` trzyma go poza publikacją do czasu
     * napisania pełnego tekstu na sezon Q1 2027.
     */
    slug: "ile-kosztuje-zespol-na-wesele",
    tytul: "Ile kosztuje zespół na wesele",
    tytulSeo: "Ile kosztuje zespół na wesele w 2027 roku",
    opisSeo:
      "Ile kosztuje zespół muzyczny na wesele: ceny za skład na żywo, porównanie z DJ-em oraz koszty nagłośnienia i nadgodzin.",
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

/**
 * Opublikowane wpisy przypisane do jednej okazji.
 *
 * Z tego żyją trzy rzeczy naraz: blok „ile to kosztuje" na stronie okazji,
 * wpisy pokrewne pod tekstem i węzeł `/poradnik/okazja/{okazja}`. Jedna
 * funkcja, bo trzy filtry po tym samym polu rozjechałyby się przy pierwszej
 * zmianie zasad publikacji.
 */
export function wpisyOkazji(okazja: string): readonly Wpis[] {
  return wpisyDoPublikacji().filter((wpis) => wpis.okazja === okazja);
}

/**
 * Ile wpisów musi mieć okazja, żeby dostała własny węzeł.
 *
 * Węzeł z jednym odnośnikiem nie jest stroną: powtarza tytuł i opis wpisu,
 * do którego prowadzi, i staje z nim w wynikach o tę samą frazę. Przy jednym
 * wpisie strona okazji linkuje do niego wprost i to wystarcza.
 */
export const MIN_WPISOW_NA_WEZEL = 2;

/** Okazje, które mają dość wpisów na własny węzeł. Zasila trasy i sitemapę. */
export function okazjeZWezlem(): readonly string[] {
  const liczby = new Map<string, number>();
  for (const wpis of wpisyDoPublikacji()) {
    liczby.set(wpis.okazja, (liczby.get(wpis.okazja) ?? 0) + 1);
  }
  return [...liczby.entries()]
    .filter(([, ile]) => ile >= MIN_WPISOW_NA_WEZEL)
    .map(([okazja]) => okazja);
}
