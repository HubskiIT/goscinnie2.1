/**
 * Okazje.
 *
 * Po zmianie kierunku z punktu 3 planu okazja nie jest filtrem wejściowym.
 * Jest podpowiedzią, po co tu przyjść, i wejściem z wyszukiwarki na frazy
 * w rodzaju „sala na komunię Wrocław".
 *
 * `rodzajeLokali` i `kategorieUslugodawcow` wskazują slugi z sąsiednich
 * plików. To nie są liczby ani obietnice, tylko powiązania między słownikami.
 *
 * Teksty opisowe pisze właściciel (punkt 10.2 planu). Dopóki ich nie ma,
 * strona okazji pokazuje to, co wynika z danych, i nie udaje poradnika.
 */
export interface Okazja {
  slug: string;
  nazwa: string;
  /** Nazwa w zdaniu „sala na ...". Odmiana wpisana, bo nie da się jej wyliczyć z nazwy. */
  naCo: string;
  rodzajeLokali: readonly string[];
  kategorieUslugodawcow: readonly string[];
  /** Tekst od właściciela. Pusty oznacza: sekcji nie pokazujemy. */
  opis: string;
}

export const OKAZJE: readonly Okazja[] = [
  {
    slug: "wesele",
    nazwa: "Wesele",
    naCo: "wesele",
    rodzajeLokali: ["sala-weselna", "dwor-palac", "stodola", "dom-weselny", "hotel"],
    kategorieUslugodawcow: [
      "catering",
      "zespol-muzyczny",
      "fotograf",
      "film",
      "wodzirej",
      "dekoracje",
    ],
    opis: "Wybór miejsca na wesele decyduje o klimacie całego przyjęcia, logistyce gości i komforcie noclegu. Zwróć uwagę na układ sali, zaplecze gastronomiczne, dostępność parkingu lub ogrodu oraz możliwość rezerwacji noclegów na miejscu. W Gościnnie porównasz oferty sal, dworków i stodół bezpośrednio z właścicielami i dobierzesz sprawdzonych usługodawców na jeden termin.",
  },
  {
    slug: "komunia",
    nazwa: "Komunia",
    naCo: "komunię",
    rodzajeLokali: ["sala-bankietowa", "restauracja", "dwor-palac", "agroturystyka"],
    kategorieUslugodawcow: ["catering", "fotograf", "tort", "animator"],
    opis: "Przyjęcie komunijne to zwykle kameralny lub średniej wielkości obiad rodzinny, w którym liczy się spokojna atmosfera, osobna sala lub wydzielona strefa oraz menu dopasowane zarówno do dorosłych, jak i dzieci. Warto też sprawdzić, czy lokal ma bezpieczną przestrzeń na zewnątrz i czy współpracuje z animatorem albo cukiernią.",
  },
  {
    slug: "chrzciny",
    nazwa: "Chrzciny",
    naCo: "chrzciny",
    rodzajeLokali: ["restauracja", "sala-bankietowa", "agroturystyka"],
    kategorieUslugodawcow: ["catering", "fotograf", "tort"],
    opis: "Na chrzciny najlepiej sprawdzają się restauracje i mniejsze sale bankietowe blisko kościoła lub domu, z łatwym dojazdem i udogodnieniami dla rodzin z małymi dziećmi. Przed rezerwacją zapytaj o wyłączność sali, czas trwania przyjęcia, wariant menu obiadowego oraz możliwość dostarczenia własnego tortu.",
  },
  {
    slug: "urodziny",
    nazwa: "Urodziny",
    naCo: "urodziny",
    rodzajeLokali: ["restauracja", "klub", "sala-bankietowa", "ogrod-plener"],
    kategorieUslugodawcow: ["catering", "dj", "animator", "tort", "fotobudka"],
    opis: "Urodziny możesz zorganizować zarówno jako uroczysty obiad w restauracji, jak i swobodną imprezę w klubie, sali bankietowej czy plenerze. Kluczowe jest dopasowanie przestrzeni do liczby gości, charakteru muzyki oraz zasad dotyczących własnego alkoholu, dekoracji i godzin zakończenia zabawy.",
  },
  {
    slug: "osiemnastka",
    nazwa: "Osiemnastka",
    naCo: "osiemnastkę",
    rodzajeLokali: ["klub", "sala-bankietowa", "restauracja"],
    kategorieUslugodawcow: ["dj", "fotobudka", "barman", "tort"],
    opis: "Osiemnastka wymaga miejsca, które zapewnia dobrą akustykę, parkiet do tańca i jasne zasady organizacyjne dla imprez młodzieżowych. Zwróć uwagę na dostępność ochrony, nagłośnienia, oświetlenia oraz możliwość zamówienia DJ-a, barmana lub fotobudki bez ukrytych opłat dodatkowych.",
  },
  {
    slug: "rocznica",
    nazwa: "Rocznica",
    naCo: "rocznicę",
    rodzajeLokali: ["restauracja", "dwor-palac", "sala-bankietowa"],
    kategorieUslugodawcow: ["catering", "fotograf", "zespol-muzyczny", "tort"],
    opis: "Rocznica ślubu lub jubileusz rodzinny to okazja, przy której ważna jest elegancka oprawa, dopracowana kuchnia i spokojna przestrzeń do rozmów. Wybierając restaurację, dworek lub salę bankietową, sprawdź dostępność muzyki na żywo, menu degustacyjnego oraz możliwość przygotowania pamiątkowej sesji zdjęciowej.",
  },
  {
    slug: "stypa",
    nazwa: "Stypa",
    naCo: "stypę",
    rodzajeLokali: ["restauracja", "sala-bankietowa"],
    kategorieUslugodawcow: ["catering"],
    opis: "Organizacja stypy wymaga sprawnej, dyskretnej obsługi i lokalu położonego w dogodnym miejscu dla przyjezdnych gości. Najważniejsze są szybka dostępność terminu, wydzielona, cicha sala oraz prosty, tradycyjny zestaw obiadowy z kawą i ciastem, bez zbędnych formalności.",
  },
  {
    slug: "spotkanie-firmowe",
    nazwa: "Spotkanie firmowe",
    naCo: "spotkanie firmowe",
    rodzajeLokali: ["sala-konferencyjna", "hotel", "restauracja", "dwor-palac"],
    kategorieUslugodawcow: ["catering", "fotograf", "transport"],
    opis: "Przy spotkaniu firmowym, szkoleniu lub kolacji integracyjnej liczy się zaplecze techniczne (projektor, nagłośnienie, szybkie Wi-Fi), dogodny dojazd oraz możliwość wystawienia faktury VAT. W jednym miejscu porównasz lokale z cateringiem i dodatkowymi usługami, takimi jak transport czy obsługa fotograficzna.",
  },
  {
    slug: "wigilia-firmowa",
    nazwa: "Wigilia firmowa",
    naCo: "wigilię firmową",
    rodzajeLokali: ["restauracja", "sala-bankietowa", "hotel", "dwor-palac"],
    kategorieUslugodawcow: ["catering", "dj", "fotograf", "transport"],
    opis: "Wigilia firmowa łączy świąteczną kolację z integracją zespołu, dlatego warto szukać lokali z wyłącznością sali, tradycyjnym lub nowoczesnym menu wigilijnym i opcją oprawy muzycznej. Grudniowe terminy rozchodzą się szybko, więc wystawienie jednego zlecenia pozwala od razu zebrać oferty od wolnych obiektów.",
  },
  {
    slug: "andrzejki",
    nazwa: "Andrzejki",
    naCo: "andrzejki",
    rodzajeLokali: ["klub", "restauracja", "sala-bankietowa", "stodola"],
    kategorieUslugodawcow: ["dj", "barman", "fotobudka"],
    opis: "Andrzejki to wieczór nastawiony na zabawę taneczną i wspólną integrację, dlatego najlepiej sprawdzają się kluby, sale bankietowe, restauracje z parkietem oraz klimatyczne stodoły. Przed rezerwacją sprawdź, czy obiekt oferuje pakiet z DJ-em i cateringiem, czy pozwala na dowolną aranżację wieczoru.",
  },
  {
    slug: "sylwester",
    nazwa: "Sylwester",
    naCo: "sylwestra",
    rodzajeLokali: ["klub", "hotel", "restauracja", "sala-bankietowa", "dwor-palac"],
    kategorieUslugodawcow: ["catering", "dj", "zespol-muzyczny", "barman"],
    opis: "Na przyjęcie sylwestrowe warto szukać miejsca z pełną obsługą gastronomiczną, dobrą muzyką na żywo lub DJ-em oraz (przy większej liczbie gości spoza miasta) z bazą noclegową. W Gościnnie porównasz zarówno propozycje kameralnych kolacji, jak i dużych bali sylwestrowych bezpośrednio od organizatorów.",
  },
  {
    slug: "karnawal",
    nazwa: "Karnawał",
    naCo: "bal karnawałowy",
    rodzajeLokali: ["hotel", "sala-bankietowa", "restauracja", "klub", "dwor-palac"],
    kategorieUslugodawcow: ["catering", "dj", "zespol-muzyczny", "fotobudka"],
    opis: "Bal karnawałowy to kolacja i tańce do późna, więc sprawdź przede wszystkim parkiet, muzykę i to, czy napoje są w cenie. Przy zapisach na gotowy bal zapytaj o motyw przewodni, miejsca przy stole dla całej grupy i nocleg. Jeśli organizujesz własną zabawę, zacznij od sobót: jest ich w karnawale tylko kilka.",
  },
  {
    slug: "walentynki",
    nazwa: "Walentynki",
    naCo: "walentynki",
    rodzajeLokali: ["restauracja", "hotel", "dwor-palac", "sala-bankietowa"],
    kategorieUslugodawcow: ["zespol-muzyczny", "dj", "florysta", "fotograf"],
    opis: "Na walentynki lokale przygotowują zwykle kolację dla dwojga z ustalonym menu albo wieczór z muzyką na żywo i tańcami. Przed rezerwacją sprawdź, czy cena dotyczy osoby czy pary. Zapytaj też, o której zaczyna się kolacja i co podają osobom na diecie. Część lokali organizuje bal w najbliższą sobotę, a nie 14 lutego.",
  },
] as const;

/**
 * Slug okazji wpisywanej przez klienta własnymi słowami.
 *
 * DLACZEGO POZA `OKAZJE`, A NIE JAKO KOLEJNA POZYCJA LISTY. Ta lista
 * napędza trzy rzeczy, do których „inna” nie pasuje:
 *
 *   - sitemapę i strony lądowania `/okazje/[okazja]`, a strona „inna”
 *     nie ma czego pokazać: nie wskazuje żadnych rodzajów lokali ani
 *     kategorii usługodawców, bo z założenia nie wiadomo, czego dotyczy,
 *   - pasek filtrów katalogu, gdzie „inna” nie zawęziłaby niczego,
 *   - kafelki okazji na stronie głównej.
 *
 * W bazie jest zwykłym wierszem `event_types`, więc `requests.event_type_id`
 * dalej ma dokąd wskazywać i nie trzeba rozluźniać klucza obcego. Nazwę
 * wpisaną przez klienta trzyma osobna kolumna `requests.custom_event_name`.
 */
export const OKAZJA_INNA = {
  slug: "inna",
  nazwa: "Inna okazja",
} as const;

/** Ile znaków może mieć okazja wpisana własnymi słowami. */
export const MAKS_ZNAKOW_INNEJ_OKAZJI = 60;

/** Najkrótsza sensowna nazwa okazji. „Bal” ma trzy znaki, „Dzień dziecka” więcej. */
export const MIN_ZNAKOW_INNEJ_OKAZJI = 3;

export const OKAZJE_IMPREZ_FILTR_SLOGI = [
  "sylwester",
  "karnawal",
  "walentynki",
  "andrzejki",
  "wigilia-firmowa",
] as const;

export const OKAZJE_IMPREZ_DOZWOLONE_SLOGI = [
  ...OKAZJE_IMPREZ_FILTR_SLOGI,
  "urodziny",
  "inna",
] as const;

/**
 * Okazje pokazywane w sekcji Imprezy (wydarzenia otwarte, na które można
 * kupić miejsce lub wejściówkę). Wykluczają uroczystości prywatne, takie jak
 * stypa, wesele, komunia czy chrzciny.
 */
export const OKAZJE_IMPREZ: readonly Okazja[] = OKAZJE.filter((o) =>
  (OKAZJE_IMPREZ_FILTR_SLOGI as readonly string[]).includes(o.slug),
);

export function czyOkazjaImprezyOtwartej(slug: string): boolean {
  return (OKAZJE_IMPREZ_DOZWOLONE_SLOGI as readonly string[]).includes(slug);
}

export function pobierzOkazje(): readonly Okazja[] {
  return OKAZJE;
}

export function pobierzOkazjeImprez(): readonly Okazja[] {
  return OKAZJE_IMPREZ;
}

export function pobierzOkazje_(slug: string): Okazja | undefined {
  return OKAZJE.find((o) => o.slug === slug);
}
