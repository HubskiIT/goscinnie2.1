/**
 * Dane zasiewowe. Skala z CLAUDE.md: 300 firm, 50 zleceń, 20 użytkowników.
 *
 * Zasiew celowo zawiera warianty złośliwe, bo to na nich wykłada się interfejs:
 * apostrof w nazwie, komplet polskich znaków, puste pola opcjonalne, wartości
 * graniczne budżetu i pojemności, firma z wygasłym abonamentem.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { hash } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { cenaRocznaStartGrosze, klasaKategorii } from "@/content/cennik";
import { czyRodzajLokalu } from "@/content/rodzaje-lokali";
import { db, schema } from "./index";

/**
 * Hasło do kont zasiewowych. Wyłącznie do pracy lokalnej: dzięki niemu da się
 * wejść na dowolne konto z zasiewu i zobaczyć widok autora bez zakładania
 * konta ręcznie za każdym resetem bazy.
 */
/*
 * Hasło zasiewowe musi spełniać `REGULY_HASLA`, inaczej zasiew przestaje być
 * przykładem zgodnym z tym, czego formularz wymaga od człowieka. Logowania
 * to nie dotyczy (przy logowaniu sprawdzamy tylko, czy pole nie jest puste),
 * ale rozjazd między zasiewem a regułą zauważa się dopiero wtedy, gdy ktoś
 * próbuje założyć konto takim hasłem i dostaje odmowę.
 */
export const HASLO_ZASIEWOWE = "Goscinnie-lokalnie-2026";

type WierszMiasta = [
  simc: string,
  slug: string,
  name: string,
  rodzaj: string,
  gmina: string,
  powiat: string,
  wojewodztwo: string,
  point: [number, number] | null,
];

function pobierzDaneMiast(slugi: string[]): Map<string, WierszMiasta> {
  const sciezka = join(process.cwd(), "content", "miejscowosci.json.gz");
  const wszystkie = JSON.parse(gunzipSync(readFileSync(sciezka)).toString()) as WierszMiasta[];
  const mapa = new Map<string, WierszMiasta>();
  for (const wiersz of wszystkie) {
    if (slugi.includes(wiersz[1])) {
      mapa.set(wiersz[1], wiersz);
    }
  }
  return mapa;
}

const MIASTA = [
  {
    name: "Warszawa",
    slug: "warszawa",
    powiat: "Warszawa",
    woj: "mazowieckie",
    lon: 21.0122,
    lat: 52.2297,
  },
  {
    name: "Żyrardów",
    slug: "zyrardow",
    powiat: "żyrardowski",
    woj: "mazowieckie",
    lon: 20.4462,
    lat: 52.0489,
  },
  {
    name: "Kraków",
    slug: "krakow",
    powiat: "Kraków",
    woj: "małopolskie",
    lon: 19.945,
    lat: 50.0647,
  },
  { name: "Gdańsk", slug: "gdansk", powiat: "Gdańsk", woj: "pomorskie", lon: 18.6466, lat: 54.352 },
  { name: "Łódź", slug: "lodz", powiat: "Łódź", woj: "łódzkie", lon: 19.4559, lat: 51.7592 },
  {
    name: "Świdnica",
    slug: "swidnica",
    powiat: "świdnicki",
    woj: "dolnośląskie",
    lon: 16.4887,
    lat: 50.8449,
  },
];

const KATEGORIE = [
  /*
   * `sale` zostaje w słowniku, choć żadna firma z zasiewu już jej nie używa.
   * Korzysta z niej tests/przejecie.test.ts jako kategorii istniejącej
   * w bazie, a nieprzypisanej żadnej firmie, więc jej usunięcie wywaliłoby
   * tamten test z powodu niemającego z nim nic wspólnego.
   */
  { slug: "sale", name: "Sale i lokale" },
  { slug: "catering", name: "Catering" },
  { slug: "fotograf", name: "Fotograf" },
  { slug: "dj", name: "DJ i muzyka" },
  { slug: "dekoracje", name: "Dekoracje" },
  { slug: "tort", name: "Torty i słodki stół" },
  /*
   * Rodzaj lokalu ze content/rodzaje-lokali.ts, a nie kategoria usługodawcy.
   *
   * Kreator pozwala wybrać jedno z dwóch, a `plans.category_id` nie rozróżnia
   * lokalu od usługi, więc rodzaj lokalu musi mieć w zasiewie własną kategorię
   * i własny plan. Bez tego ścieżka „zakładam salę weselną” nie dawała się
   * przejść do końca, bo publikacja nie znajdowała cennika dla kategorii.
   */
  { slug: "sala-weselna", name: "Sala weselna" },
];

// Decyzja 001: rodzaj okazji to pierwszorzędny wymiar, nie dopisek.
// Wesela są jedną z kategorii, nie osią produktu.
const OKAZJE = [
  { slug: "urodziny", name: "Urodziny" },
  { slug: "wesele", name: "Wesele" },
  { slug: "komunia", name: "Komunia" },
  { slug: "chrzciny", name: "Chrzciny" },
  { slug: "osiemnastka", name: "Osiemnastka" },
  { slug: "stypa", name: "Stypa" },
  { slug: "event-firmowy", name: "Event firmowy" },
  { slug: "plener", name: "Plener" },
  { slug: "karnawal", name: "Karnawał" },
  { slug: "walentynki", name: "Walentynki" },
];

/**
 * Nazwy firm razem z kategorią, do której należą.
 *
 * Nazwa musi pasować do branży. Wcześniej kategoria była przydzielana
 * niezależnie od nazwy i wychodziły z tego firmy w rodzaju „Muzyka i Światło”
 * z kategorią „Catering”. Zasiew ma być złośliwy w danych, nie bezsensowny
 * w treści: taki szum niczego nie sprawdza, a każde spojrzenie na stronę
 * kończy się potknięciem o niego.
 *
 * Złośliwość zostaje tam, gdzie coś sprawdza: apostrof w nazwie, pusty opis,
 * brak ceny, firma należąca do dwóch kategorii.
 */
/*
 * KATEGORIA LOKALU TO RODZAJ LOKALU, NIE „sale”.
 *
 * Cztery pierwsze firmy miały wcześniej kategorię `sale`, czyli slug, który
 * nie występuje ani w content/rodzaje-lokali.ts, ani w content/kategorie.ts.
 * Skutek był taki, że żadna firma z zasiewu nie pojawiała się na stronie
 * „Lokale i sale”: ta strona pyta o slugi rodzajów lokali, a w bazie
 * leżało coś, czego nie ma w żadnym słowniku. Wyszło dopiero przy
 * wprowadzaniu rodzaju firmy do bazy, bo rodzaj wyprowadza się z tej samej
 * kategorii i wszystkie 300 firm wyszło usługodawcami.
 */
const NAZWY_FIRM: ReadonlyArray<{ nazwa: string; kategoria: string }> = [
  { nazwa: "Dworek pod Dębem", kategoria: "sala-weselna" },
  // Apostrof w nazwie: wariant złośliwy dla slugów i dla cytowania w SQL.
  { nazwa: "Zajazd u Grzegorza'a", kategoria: "sala-weselna" },
  { nazwa: "Willa Źródło", kategoria: "sala-weselna" },
  { nazwa: "Sala Bankietowa Łąka", kategoria: "sala-weselna" },
  { nazwa: "Kuchnia Ćwierć Miary", kategoria: "catering" },
  { nazwa: "Stół Świętokrzyski", kategoria: "catering" },
  { nazwa: "Fotografia Ćmielów", kategoria: "fotograf" },
  { nazwa: "Muzyka i Światło", kategoria: "dj" },
  { nazwa: "Dekoracje pod Klonem", kategoria: "dekoracje" },
  { nazwa: "Tort od Krystyny", kategoria: "tort" },
];

/** Prosty, powtarzalny generator: ten sam zasiew przy każdym uruchomieniu. */
function pseudolosowa(ziarno: number): () => number {
  let stan = ziarno;
  return () => {
    stan = (stan * 1664525 + 1013904223) % 4294967296;
    return stan / 4294967296;
  };
}

/**
 * Zasiew tworzy świat pokazowy: firmy, konta i zlecenia, których nikt nie
 * zakładał. Na produkcji byłyby to dane udające prawdziwe, więc skrypt tam
 * nie rusza. Słowniki, czyli to, czego serwis naprawdę potrzebuje, wypełnia
 * osobny `scripts/slowniki.ts`.
 */
function odmowNaProdukcji(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Zasiew pokazowy nie działa na produkcji. Słowniki wypełnia pnpm db:slowniki.");
  }
}

export async function zasiej(): Promise<void> {
  odmowNaProdukcji();
  const losuj = pseudolosowa(20260923);

  const daneMiast = pobierzDaneMiast(MIASTA.map((m) => m.slug));

  const wierszeMiast = await db
    .insert(schema.cities)
    .values(
      MIASTA.map((m) => {
        const dane = daneMiast.get(m.slug);
        if (!dane) throw new Error(`Zasiew: brak ${m.slug} w content/miejscowosci.json.gz`);
        return {
          name: m.name,
          slug: m.slug,
          simc: dane[0],
          gmina: dane[4],
          rodzaj: dane[3],
          powiat: m.powiat,
          wojewodztwo: m.woj,
          point: { lon: m.lon, lat: m.lat },
        };
      }),
    )
    .returning();

  // Baza zwraca `point` jako wartość sterownika, więc współrzędne do losowania
  // bierzemy ze stałej MIASTA, nie z odpowiedzi.
  const miasta = wierszeMiast.map((wiersz, i) => {
    const zrodlo = MIASTA[i];
    if (!zrodlo) throw new Error("Zasiew: rozjazd między MIASTA a wstawionymi wierszami.");
    return { id: wiersz.id, lon: zrodlo.lon, lat: zrodlo.lat };
  });

  const kategorie = await db.insert(schema.categories).values(KATEGORIE).returning();
  const okazje = await db.insert(schema.eventTypes).values(OKAZJE).returning();

  // 20 użytkowników: 14 klientów, 5 właścicieli firm, 1 moderator.
  const uzytkownicy = await db
    .insert(schema.users)
    .values(
      Array.from({ length: 20 }, (_, i) => ({
        email: `uzytkownik${i + 1}@przyklad.pl`,
        name: i === 19 ? "Łucja Żmuda-Ćwiek" : `Osoba ${i + 1}`,
        // Konta z zasiewu są potwierdzone, bo udają konta istniejące od dawna.
        // Logowanie wymaga potwierdzonego adresu (emailAndPassword
        // .requireEmailVerification), a zasiew nie ma jak odebrać poczty, więc
        // bez tej kolumny żadne konto pokazowe nie wpuszczałoby ani człowieka
        // przy pracy ręcznej, ani testu integracyjnego.
        emailVerified: true,
        phone: i % 3 === 0 ? null : `+4860000${String(i).padStart(4, "0")}`,
        role:
          i === 19
            ? ("moderator" as const)
            : i < 5
              ? ("company_owner" as const)
              : ("client" as const),
      })),
    )
    .returning();

  // Poświadczenia do logowania. Bez wiersza w `accounts` konto z zasiewu
  // istnieje, ale nie da się na nie wejść, więc widok autora byłby nie do
  // sprawdzenia ręcznie.
  const skrot = await hash(HASLO_ZASIEWOWE, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  await db.insert(schema.accounts).values(
    uzytkownicy.map((u) => ({
      userId: u.id,
      // better-auth trzyma tu identyfikator użytkownika, nie adres e-mail.
      // Wpisanie tu maila daje konto, na które nie da się zalogować.
      accountId: u.id,
      providerId: "credential",
      password: skrot,
    })),
  );

  /*
   * Konto firmowe w trakcie zakładania: rola `company_owner`, ale żadnego
   * członkostwa w firmie, bo kreator stanął na pierwszym kroku.
   *
   * Osobny `insert`, celowo poza tablicą `uzytkownicy`: gdyby wpadło do niej,
   * trafiłoby do `wlasciciele` i poprzestawiało przypisanie firm do ludzi.
   *
   * Bez takiego konta w zasiewie gałąź „firma jeszcze bez firmy” nie ma na
   * czym być sprawdzona, a to właśnie ona decyduje, czy człowiek po wpisaniu
   * kodu z maila wraca do kreatora, czy ląduje na ekranie klienta.
   */
  const [firmaBezProfilu] = await db
    .insert(schema.users)
    .values({
      email: "firma-bez-profilu@przyklad.pl",
      name: "Firma w trakcie zakładania",
      emailVerified: true,
      role: "company_owner",
    })
    .returning();

  if (!firmaBezProfilu) throw new Error("Zasiew: nie powstało konto firmy bez profilu.");

  await db.insert(schema.accounts).values({
    userId: firmaBezProfilu.id,
    accountId: firmaBezProfilu.id,
    providerId: "credential",
    password: skrot,
  });

  /*
   * Konto, które zatrzymało się na potwierdzaniu adresu.
   *
   * Wszystkie dwadzieścia kont wyżej ma `emailVerified: true`, bo udają konta
   * istniejące od dawna. Przez to ścieżka „poproś o kod ponownie" nie miała
   * na czym być sprawdzona na rekordzie z zasiewu, a sprawdzanie jej wyłącznie
   * na koncie zakładanym przez sam test jest ślepe na błędy zasiewu.
   *
   * Osobny `insert`, poza tablicą `uzytkownicy`, żeby nie poprzestawiać
   * przypisania firm i zleceń do ludzi.
   */
  const [niepotwierdzony] = await db
    .insert(schema.users)
    .values({
      email: "niepotwierdzony@przyklad.pl",
      name: "Konto bez potwierdzenia",
      emailVerified: false,
      role: "client",
    })
    .returning();

  if (!niepotwierdzony) throw new Error("Zasiew: nie powstało konto niepotwierdzone.");

  await db.insert(schema.accounts).values({
    userId: niepotwierdzony.id,
    accountId: niepotwierdzony.id,
    providerId: "credential",
    password: skrot,
  });

  const wlasciciele = uzytkownicy.filter((u) => u.role === "company_owner");
  const klienci = uzytkownicy.filter((u) => u.role === "client");

  /*
   * Ceny planów zależą od kategorii i biorą się z content/cennik.ts, tak samo
   * jak na produkcji (scripts/slowniki.ts).
   *
   * Wcześniej stało tu 99900 dla każdej kategorii, mimo komentarza mówiącego,
   * że ceny zależą od kategorii. Lokalna baza pokazywała więc firmie inną
   * kwotę niż ta, którą zobaczy po wdrożeniu.
   *
   * Kategoria „sale” jest zasiewowa i nie ma jej w słownikach treści, więc nie
   * ma własnej klasy cenowej. Dostaje klasę B, czyli środkową: to dane
   * pokazowe, a nie oferta.
   */
  const wstawionePlany = await db
    .insert(schema.plans)
    .values(
      kategorie.flatMap((k) => {
        const klasa = klasaKategorii(k.slug) ?? "B";
        return [
          {
            categoryId: k.id,
            code: "start" as const,
            priceAnnual: cenaRocznaStartGrosze(klasa),
            bidsLimit: 15,
          },
          { categoryId: k.id, code: "pro" as const, priceAnnual: 249900, bidsLimit: null },
        ];
      }),
    )
    .returning();

  const planyWgKategorii = new Map(
    wstawionePlany.filter((p) => p.code === "start").map((p) => [p.categoryId, p.id]),
  );

  // 300 firm. Co dziesiąta zostaje wizytówką (wygasły abonament), co dwudziesta
  // jest szkicem bez ceny — oba stany muszą mieć na czym się pokazać.
  const firmy = await db
    .insert(schema.companies)
    .values(
      Array.from({ length: 300 }, (_, i) => {
        const miasto = miasta[i % miasta.length];
        const wlasciciel = wlasciciele[i % wlasciciele.length];
        if (!miasto || !wlasciciel) throw new Error("Zasiew: brak miasta albo właściciela.");
        /*
         * Pierwsza dziesiątka to firmy wykorzystywane przez testy i przez pracę
         * ręczną, więc ich stan jest ustawiony jawnie, a nie losowo:
         *
         *   0..6   aktywne, z ceną i opisem (warianty abonamentu i limitów)
         *   7      profil importowany: draft, bez opisu i bez ceny
         *   8      zawieszony, ma zwracać 404
         *   9      wizytówka po wygasłym abonamencie
         *
         * Reszta zachowuje losowy rozrzut.
         */
        const wyrozniona = i < 10;
        const importowany = i === 7;
        const zawieszony = i === 8;
        const wizytowka = i === 9;
        const szkic = importowany || (!wyrozniona && i % 20 === 0);
        return {
          ownerUserId: wlasciciel.id,
          name: `${NAZWY_FIRM[i % NAZWY_FIRM.length]?.nazwa ?? ""} ${i + 1}`,
          slug: `firma-${i + 1}`,
          cityId: miasto.id,
          point: {
            lon: miasto.lon + (losuj() - 0.5) * 0.2,
            lat: miasto.lat + (losuj() - 0.5) * 0.2,
          },
          description: importowany
            ? // Profil z importu: znamy nazwę i miasto, nic więcej. To jest
              // stan domyślny sześciuset profili, nie przypadek brzegowy.
              ""
            : i === 0
              ? "Dworek z 1908 roku, sala na sto dwadzieścia osób, ogród z zadaszeniem " +
                "i własna kuchnia. Prowadzimy go rodzinnie od trzech pokoleń."
              : i % 7 === 0
                ? ""
                : "Miejsce na każdą okazję. Ćwierć wieku doświadczenia.",
          // Szkic bez ceny: karta bez ceny nie przechodzi moderacji (docs/tokeny.md).
          priceFrom: szkic ? null : 5000 + Math.floor(losuj() * 50) * 1000,
          capacityMin: i % 5 === 0 ? null : 20,
          capacityMax: i % 5 === 0 ? null : 60 + i,
          status: zawieszony
            ? ("suspended" as const)
            : wizytowka
              ? ("visitcard" as const)
              : szkic
                ? ("draft" as const)
                : !wyrozniona && i % 10 === 0
                  ? ("visitcard" as const)
                  : ("active" as const),
          /*
           * Profil importowany zostaje nieprzejęty, cała reszta jest przejęta.
           *
           * To nie jest ozdoba zasiewu. `lib/db/odbiorcy-firm.ts` rozstrzyga
           * po tej kolumnie, czy zapytanie klienta idzie na adres firmy
           * z pozyskania razem z zaproszeniem do przejęcia profilu, czy
           * do właściciela konta. Gdyby wszystkie wiersze zasiewu były
           * przejęte albo wszystkie nieprzejęte, połowa tej reguły nie
           * miałaby w bazie ani jednego przypadku do sprawdzenia.
           */
          przejetyO: importowany ? null : new Date(),
        };
      }),
    )
    .returning();

  /*
   * Kalendarz dostępności dla firmy-1, czyli profilu kompletnego. Bez tego
   * publiczny profil nie miałby czego pokazać w sekcji terminów, a to jest
   * jedna z dwóch rzeczy, dla których ktoś w ogóle otwiera profil.
   *
   * Terminy są przyszłe i policzone od dzisiaj, nie wpisane na sztywno:
   * data wpisana w zasiewie zestarzałaby się po kilku miesiącach i kalendarz
   * wyglądałby na zepsuty.
   */
  const dzisiaj = new Date();
  await db.insert(schema.availability).values(
    Array.from({ length: 30 }, (_, i) => {
      const dzien = new Date(dzisiaj);
      dzien.setDate(dzien.getDate() + i + 3);
      const iso = dzien.toISOString().slice(0, 10);
      return {
        companyId: firmy[0]?.id ?? "",
        date: iso,
        // Co czwarty dzień zajęty, żeby kalendarz nie wyglądał na wygenerowany.
        status: i % 4 === 0 ? ("booked" as const) : ("free" as const),
      };
    }),
  );

  /** Kategoria firmy wynika z jej nazwy, nie z niezależnego licznika. */
  const kategorieWgSluga = new Map(kategorie.map((k) => [k.slug, k]));

  function kategoriaFirmy(indeksFirmy: number) {
    const slug = NAZWY_FIRM[indeksFirmy % NAZWY_FIRM.length]?.kategoria;
    const kategoria = slug ? kategorieWgSluga.get(slug) : undefined;
    if (!kategoria) throw new Error(`Zasiew: brak kategorii dla firmy ${indeksFirmy}.`);
    return kategoria;
  }

  await db
    .insert(schema.companyCategories)
    .values(firmy.map((f, i) => ({ companyId: f.id, categoryId: kategoriaFirmy(i).id })));

  /*
   * Rodzaj firmy: lokal czy usługodawca.
   *
   * Ustawiany tu, a nie przy wstawianiu firm, bo wynika z kategorii,
   * a tę przypisujemy dopiero teraz. Wyprowadzony ze slugu przez
   * `czyRodzajLokalu`, czyli tą samą funkcją, której używa kreator:
   * drugi sposób liczenia tego samego rozjechałby się przy pierwszym
   * dopisaniu rodzaju lokalu do słownika.
   *
   * KONIECZNE, nie ozdobne. Migracja 0016 uzupełnia rodzaj z kategorii,
   * ale migracje idą przed zasiewem, więc firmy zakładane tutaj nie mają
   * jak się na to uzupełnienie załapać. Bez tej pętli każda firma
   * z zasiewu ma pusty rodzaj i nie jest ani lokalem, ani usługodawcą:
   * nie da się do niej dodać imprezy ani pokazać jej pytań szczegółowych.
   */
  for (const [i, firma] of firmy.entries()) {
    await db
      .update(schema.companies)
      .set({ kind: czyRodzajLokalu(kategoriaFirmy(i).slug) ? "venue" : "service" })
      .where(eq(schema.companies.id, firma.id));
  }

  // Członkostwa i abonamenty. Cztery warianty firm, bo na nich stoi cała
  // reguła „co kto widzi” po stronie firmowej:
  //
  //   firma-1  abonament aktywny
  //   firma-2  abonament wygasły: status active, ale data w przeszłości
  //   firma-3  abonament odwołany: status cancelled, data jeszcze w przyszłości
  //   firma-4  brak jakiegokolwiek abonamentu
  //
  // Wariant trzeci istnieje po to, żeby dało się sprawdzić każdy z dwóch
  // warunków aktywności osobno. Przy samym wygasłym nie da się odróżnić kodu,
  // który sprawdza datę, od kodu, który sprawdza jedno i drugie.
  const [
    firmaAktywna,
    firmaWygasla,
    firmaOdwolana,
    firmaBezAbonamentu,
    firmaPrzyLimicie,
    firmaNaLimicie,
    firmaTylkoBez,
  ] = firmy;
  if (
    !firmaAktywna ||
    !firmaWygasla ||
    !firmaOdwolana ||
    !firmaBezAbonamentu ||
    !firmaPrzyLimicie ||
    !firmaNaLimicie ||
    !firmaTylkoBez
  ) {
    throw new Error("Zasiew: za mało firm na warianty abonamentu.");
  }

  const [pracownikA, pracownikB, pracownikC, pracownikD, pracownikE] = wlasciciele;
  if (!pracownikA || !pracownikB || !pracownikC || !pracownikD || !pracownikE) {
    throw new Error("Zasiew: za mało właścicieli.");
  }

  // Daty członkostw ustawiamy jawnie, bo od ich kolejności zależy wybór firmy
  // przy braku przełącznika w panelu. Bez tego wszystkie wiersze miałyby ten sam
  // created_at, kolejność rozstrzygałby losowy identyfikator, a scenariusz
  // „właściciel firmy z abonamentem należy też do firmy bez” raz by działał,
  // raz nie. Test przechodzący przez przypadek jest gorszy niż brak testu.
  const dawno = new Date();
  dawno.setDate(dawno.getDate() - 30);
  const niedawno = new Date();
  niedawno.setDate(niedawno.getDate() - 7);

  await db.insert(schema.companyMembers).values([
    // pracownikA należy do dwóch firm i przypadek jest ustawiony tak, żeby
    // o wyborze rozstrzygał WYŁĄCZNIE abonament:
    //
    //   firma-4  właściciel, członkostwo starsze, bez abonamentu
    //   firma-1  zwykły członek, członkostwo młodsze, abonament aktywny
    //
    // Każde inne kryterium (rola, wiek członkostwa) wskazuje tu firmę bez
    // abonamentu. Gdyby pierwszeństwo firmy z abonamentem zniknęło, ten człowiek
    // dostałby zajawkę mimo opłaconego dostępu w drugiej firmie, i właśnie to
    // ma wyłapać test.
    {
      companyId: firmaBezAbonamentu.id,
      userId: pracownikA.id,
      role: "owner" as const,
      createdAt: dawno,
    },
    {
      companyId: firmaAktywna.id,
      userId: pracownikA.id,
      role: "member" as const,
      createdAt: niedawno,
    },
    {
      companyId: firmaWygasla.id,
      userId: pracownikB.id,
      role: "owner" as const,
      createdAt: dawno,
    },
    {
      companyId: firmaOdwolana.id,
      userId: pracownikB.id,
      role: "member" as const,
      createdAt: niedawno,
    },
    // Dwie firmy pod limit ofert w planie Start (piętnaście w okresie).
    { companyId: firmaPrzyLimicie.id, userId: pracownikC.id, role: "owner" as const },
    { companyId: firmaNaLimicie.id, userId: pracownikD.id, role: "owner" as const },
    // Firma bez abonamentu z człowiekiem, który NIE należy do żadnej innej.
    // firma-4 ma właściciela z dwiema firmami, więc nie nadaje się do testu
    // „firma bez abonamentu dostaje 402”: kontekst rozwiązałby się na tę drugą,
    // z abonamentem. Ten wariant istnieje po to, żeby scenariusz był czysty.
    { companyId: firmaTylkoBez.id, userId: pracownikE.id, role: "owner" as const },
  ]);

  /*
   * Zdjęcia firmy.
   *
   * Dotąd zasiew nie tworzył żadnego, więc każdy test zdjęć budował stan
   * własną ścieżką i był ślepy na to, co widać przy pracy ręcznej.
   *
   * Scenariusz jest ustawiony pod kolumnę `upload_key` i pod indeks, który
   * liczy tylko nieusunięte:
   *
   *   pozycja 0  żywe, z kluczem próby — tak wygląda zdjęcie wysłane z kreatora
   *   pozycja 1  żywe, bez klucza — tak wyglądają wiersze sprzed migracji 0012
   *   (archiwum)  zarchiwizowane, z kluczem TYM SAMYM co pozycja 0
   *
   * Trzeci wiersz jest tu celowo: gdyby indeks przestał zawężać się do
   * `archived_at is null`, zasiew przestałby wchodzić, bo klucz powtarza się
   * między wierszem żywym i zarchiwizowanym. Zasiew jest więc sam w sobie
   * sprawdzeniem tego warunku i wywali się głośno, przy pierwszym `db:seed`.
   *
   * Adresy składa `adresZdjecia` ze zmiennej SUPABASE_URL, której lokalnie
   * nie ma, więc tych zdjęć nie widać w przeglądarce. W bazie są prawdziwe
   * i to one są tu potrzebne.
   */
  const kluczZasiewowy = "3f6b1c84-0f1a-4f2e-9c7d-55a0b2e41d08";
  const zdjecieZastapione = new Date();
  zdjecieZastapione.setDate(zdjecieZastapione.getDate() - 2);

  await db.insert(schema.companyPhotos).values([
    {
      companyId: firmaAktywna.id,
      path: `${firmaAktywna.id}/0-zasiew-glowne.webp`,
      position: 0,
      width: 1600,
      height: 1200,
      uploadKey: kluczZasiewowy,
    },
    {
      companyId: firmaAktywna.id,
      path: `${firmaAktywna.id}/1-zasiew-galeria.webp`,
      position: 1,
      width: 1600,
      height: 1067,
      uploadKey: null,
    },
    {
      companyId: firmaAktywna.id,
      path: `${firmaAktywna.id}/0-zasiew-zastapione.webp`,
      position: 0,
      width: 1600,
      height: 1200,
      uploadKey: kluczZasiewowy,
      archivedAt: zdjecieZastapione,
    },
  ]);

  /** Plan Start z kategorii tej firmy. Cennik zależy od kategorii. */
  function planStartDlaFirmy(indeksFirmy: number): string {
    // Plan musi pochodzić z kategorii, którą firma naprawdę ma, bo cennik
    // zależy od kategorii. Wcześniej oba liczniki chodziły osobno i firma
    // dostawała plan z branży, w której jej nie było.
    const plan = planyWgKategorii.get(kategoriaFirmy(indeksFirmy).id);
    if (!plan) throw new Error("Zasiew: brak planu Start dla kategorii tej firmy.");
    return plan;
  }

  const zaRok = new Date();
  zaRok.setFullYear(zaRok.getFullYear() + 1);
  const wczoraj = new Date();
  wczoraj.setDate(wczoraj.getDate() - 1);

  await db.insert(schema.subscriptions).values([
    {
      companyId: firmaAktywna.id,
      planId: planStartDlaFirmy(0),
      status: "active" as const,
      expiresAt: zaRok,
    },
    // Wygasły: status nadal active, minęła data. Tak to wygląda naprawdę,
    // bo statusu nikt nie przestawia w momencie wygaśnięcia.
    {
      companyId: firmaWygasla.id,
      planId: planStartDlaFirmy(1),
      status: "active" as const,
      expiresAt: wczoraj,
    },
    // Odwołany: data jeszcze nie minęła, ale status mówi nie.
    {
      companyId: firmaOdwolana.id,
      planId: planStartDlaFirmy(2),
      status: "cancelled" as const,
      expiresAt: zaRok,
    },
    {
      companyId: firmaPrzyLimicie.id,
      planId: planStartDlaFirmy(4),
      status: "active" as const,
      expiresAt: zaRok,
    },
    {
      companyId: firmaNaLimicie.id,
      planId: planStartDlaFirmy(5),
      status: "active" as const,
      expiresAt: zaRok,
    },
  ]);

  /*
   * Wnioski o przejęcie profilu. Cztery warianty, bo na nich stoi cała reguła:
   *
   *   firma-8   wniosek oczekujący (profil importowany, do przejęcia)
   *   firma-11  wniosek zatwierdzony
   *   firma-12  wniosek odrzucony
   *   firma-13  DWA oczekujące wnioski od różnych osób
   *
   * Ostatni wariant jest tu najważniejszy: dwa zgłoszenia do jednej firmy mają
   * się zapisać, bo to sygnał do sprawdzenia, a nie błąd. Gdyby zapisywało się
   * tylko pierwsze, konkurencja zza rogu blokowałaby prawdziwego właściciela
   * samym kliknięciem.
   */
  const [wnioskodawcaA, wnioskodawcaB] = klienci;
  if (!wnioskodawcaA || !wnioskodawcaB) throw new Error("Zasiew: za mało klientów na wnioski.");

  const firmaDoPrzejecia = firmy[7];
  const firmaPrzejeta = firmy[10];
  const firmaOdrzucona = firmy[11];
  const firmaSporna = firmy[12];
  if (!firmaDoPrzejecia || !firmaPrzejeta || !firmaOdrzucona || !firmaSporna) {
    throw new Error("Zasiew: za mało firm na warianty wniosków.");
  }

  const rozpatrzonoWczoraj = new Date();
  rozpatrzonoWczoraj.setDate(rozpatrzonoWczoraj.getDate() - 1);

  /*
   * Zgody moderacji dla wszystkich firm z zasiewu.
   *
   * KONIECZNE, nie ozdobne. Od migracji 0015 widoczność w katalogu wymaga
   * przyjętego zgłoszenia, a migracje idą przed zasiewem, więc firmy
   * zakładane tutaj nie mają jak załapać się na uzupełnienie historii
   * z migracji. Bez tej wstawki `pnpm db:reset` daje pusty katalog
   * i sypie się połowa testów, w miejscach niemających nic wspólnego
   * z moderacją.
   *
   * Moderator jest pusty, tak samo jak w uzupełnieniu historii z migracji:
   * tych wpisów nikt nie przeglądał, bo powstały razem z bazą.
   */
  const moderator = uzytkownicy[19];
  if (!moderator) throw new Error("Zasiew: brak konta moderatora.");

  await db.insert(schema.moderationSubmissions).values(
    firmy.map((firma) => ({
      subjectKind: "company" as const,
      subjectId: firma.id,
      status: "approved" as const,
      decidedAt: new Date(),
    })),
  );

  /*
   * Trzy lokale pod filtr udogodnień, każdy w innym stanie wiedzy.
   *
   * PO CO OSOBNE FIRMY, SKORO W ZASIEWIE JEST ICH TRZYSTA. Bo filtr
   * udogodnień ma trzy wyniki, nie dwa, i tylko zasiew ustawiony pod to
   * rozróżnienie potrafi go sprawdzić:
   *
   *   lokal-z-noclegiem   wypełnił szczegóły i ma nocleg na miejscu
   *   lokal-bez-noclegu   wypełnił szczegóły i **nie ma** noclegu
   *   lokal-bez-szczegolow  nie wypełnił nic, więc nie wiadomo
   *
   * Bez drugiego z nich test „lokal bez noclegu wypada z wyników” przechodzi
   * także wtedy, gdy zapytanie wycina wszystko, co nie jest pierwszym
   * lokalem. Bez trzeciego nie da się odróżnić „nie ma” od „nie wiadomo”,
   * czyli dokładnie tej reguły, dla której te pola powstały: wpisy
   * z pozyskań mają `venue_details` puste i nie wolno ich po cichu usuwać
   * z wyników.
   *
   * Wszystkie trzy stoją w jednym mieście i mają tę samą pojemność, żeby
   * o wyniku filtru nie mogło rozstrzygnąć żadne inne kryterium.
   */
  const miastoFiltrow = miasta[0];
  /*
   * Osobne konto właściciela dla lokali filtrów, a nie któreś z pięciu
   * istniejących.
   *
   * Wszystkich pięciu (pracownikA do pracownikE) obsługuje scenariusze
   * abonamentu i limitów ofert, każdy ustawiony tak, żeby o wyniku
   * rozstrzygało dokładnie jedno kryterium. Dopisanie któremukolwiek
   * szóstej firmy z aktywnym abonamentem psuje te scenariusze po cichu:
   * pracownikE jest właścicielem jedynej firmy bez abonamentu i na tym stoi
   * test „402 za brak abonamentu”, bo kontekst rozwiązałby się na firmę
   * z abonamentem. Tak właśnie ten test padł przy pierwszej próbie.
   *
   * Osobne konto nie ma żadnego innego członkostwa, więc lokale filtrów są
   * jego jedynymi firmami. To jest też warunek sprawdzalności liczb
   * w panelu: gdyby był członkiem firmy-1, test „widzi swoje, nie cudze”
   * nie dowodziłby niczego, bo obie firmy byłyby jego.
   */
  const [wlascicielFiltrow] = await db
    .insert(schema.users)
    .values({
      email: "wlasciciel-filtrow@przyklad.pl",
      name: "Właściciel lokali filtrów",
      emailVerified: true,
      role: "company_owner" as const,
    })
    .returning();
  if (wlascicielFiltrow) {
    await db.insert(schema.accounts).values({
      userId: wlascicielFiltrow.id,
      accountId: wlascicielFiltrow.id,
      providerId: "credential",
      password: skrot,
    });
  }
  const kategoriaSal = kategorieWgSluga.get("sala-weselna");
  if (!miastoFiltrow || !wlascicielFiltrow || !kategoriaSal) {
    throw new Error("Zasiew: brak miasta, właściciela albo kategorii sal na lokale filtrów.");
  }
  const planSal = planyWgKategorii.get(kategoriaSal.id);
  if (!planSal) throw new Error("Zasiew: brak planu Start dla sal weselnych.");

  const lokaleFiltrow = await db
    .insert(schema.companies)
    .values(
      ["lokal-z-noclegiem", "lokal-bez-noclegu", "lokal-bez-szczegolow"].map((slug, i) => ({
        ownerUserId: wlascicielFiltrow.id,
        name:
          slug === "lokal-z-noclegiem"
            ? "Dwór z Pokojami"
            : slug === "lokal-bez-noclegu"
              ? "Sala bez Pokoi"
              : "Sala Milcząca",
        slug,
        cityId: miastoFiltrow.id,
        point: { lon: miastoFiltrow.lon + i * 0.001, lat: miastoFiltrow.lat },
        description: "Sala na sto osób pod uroczystości rodzinne.",
        priceFrom: 20000,
        capacityMin: 20,
        capacityMax: 100,
        status: "active" as const,
        kind: "venue" as const,
        /*
         * Lokale filtrów zostają NIEPRZEJĘTE, bo dwa z nich mają niżej
         * opublikowane pozyskanie, czyli odwzorowują wpis założony przez
         * moderację z ogłoszenia. `owner_user_id` wskazuje właściciela
         * technicznego, dokładnie jak na produkcji, gdzie do chwili przejęcia
         * jest tam konto moderatora.
         */
        przejetyO: null,
      })),
    )
    .returning();

  await db
    .insert(schema.companyCategories)
    .values(lokaleFiltrow.map((f) => ({ companyId: f.id, categoryId: kategoriaSal.id })));

  await db.insert(schema.moderationSubmissions).values(
    lokaleFiltrow.map((f) => ({
      subjectKind: "company" as const,
      subjectId: f.id,
      status: "approved" as const,
      decidedAt: new Date(),
    })),
  );

  await db.insert(schema.subscriptions).values(
    lokaleFiltrow.map((f) => ({
      companyId: f.id,
      planId: planSal,
      status: "active" as const,
      expiresAt: zaRok,
    })),
  );

  /*
   * Właściciel jest też członkiem, tak jak w kreatorze. Bez tego wiersza
   * lokal nie pojawia się w panelu swojego właściciela i nie da się
   * sprawdzić liczb, które ten panel pokazuje: o dostępie do nich
   * rozstrzyga członkostwo, nie kolumna `owner_user_id`.
   */
  await db.insert(schema.companyMembers).values(
    lokaleFiltrow.map((f) => ({
      companyId: f.id,
      userId: wlascicielFiltrow.id,
      role: "owner" as const,
    })),
  );

  const [lokalZNoclegiem, lokalBezNoclegu] = lokaleFiltrow;
  if (!lokalZNoclegiem || !lokalBezNoclegu) {
    throw new Error("Zasiew: nie powstały lokale pod filtr udogodnień.");
  }

  /*
   * Trzeci lokal celowo **nie dostaje wiersza** w `venue_details`. To jest
   * jego cały udział w zasiewie i nie wolno go „uzupełnić dla porządku”:
   * brak wiersza jest tu danymi, nie brakiem danych.
   */
  await db.insert(schema.venueDetails).values([
    {
      companyId: lokalZNoclegiem.id,
      seatsSeated: 100,
      lodging: "na-miejscu" as const,
      lodgingRooms: 14,
      parking: "bezplatny" as const,
      parkingSpots: 40,
      outdoor: "ogrod" as const,
      kitchen: "wlasna" as const,
      alcohol: "tak-z-korkowym" as const,
      corkage: 3000,
      exclusive: true,
      kids: "plac-zabaw" as const,
      airConditioning: true,
      stepFreeEntrance: true,
      menuWegetarianskie: true,
      menuWeganskie: true,
      menuBezglutenowe: true,
      menuDlaDzieci: true,
      wlasnyTort: true,
      // Obsługuje też imprezy u klienta: jedyny taki wpis w zasiewie.
      cateringNaZewnatrz: true,
      cateringZasiegKm: 60,
    },
    {
      companyId: lokalBezNoclegu.id,
      seatsSeated: 100,
      // Jawne „nie ma”, nie puste pole. Na tym stoi cały sens tego wariantu.
      lodging: "brak" as const,
      parking: "bezplatny" as const,
      parkingSpots: 20,
      outdoor: "brak" as const,
      kitchen: "tylko-nasz" as const,
      alcohol: "nie" as const,
      exclusive: false,
      kids: "brak" as const,
      airConditioning: false,
      stepFreeEntrance: false,
      // Jawne „nie”, nie puste pole: to jest instancja negatywna dla filtrów
      // jedzenia, bez której „nie ma” nie da się odróżnić od „nie wiadomo”.
      menuWegetarianskie: false,
      menuWeganskie: false,
      menuBezglutenowe: false,
      menuDlaDzieci: false,
      wlasnyTort: false,
      cateringNaZewnatrz: false,
    },
  ]);

  /*
   * Okazje przyjmowane przez lokale filtrów, w trzech stanach.
   *
   *   lokal-z-noclegiem    przyjmuje wesela (i podaje cenę od osoby)
   *   lokal-bez-noclegu    zadeklarował okazje, ale wesela NIE przyjmuje
   *   lokal-bez-szczegolow nie zadeklarował nic, więc nie wiadomo
   *
   * Środkowy wariant jest tu najważniejszy i nie da się go podrobić pustą
   * listą: „nie przyjmujemy wesel” to zdanie, które lokal wypowiedział,
   * a nie brak odpowiedzi. Bez niego test „obiekt bez wesel nie wychodzi
   * w wynikach na wesele” przechodziłby także wtedy, gdyby filtr wycinał
   * wszystko, co nie jest pierwszym lokalem.
   */
  const okazjaWesele = okazje.find((o) => o.slug === "wesele");
  const okazjaStypa = okazje.find((o) => o.slug === "stypa");
  const okazjaFirmowe = okazje.find((o) => o.slug === "event-firmowy");
  if (!okazjaWesele || !okazjaStypa || !okazjaFirmowe) {
    throw new Error("Zasiew: brak okazji wesele, stypa albo event firmowy.");
  }

  await db.insert(schema.companyEventTypes).values([
    { companyId: lokalZNoclegiem.id, eventTypeId: okazjaWesele.id, cenaOd: 42000 },
    { companyId: lokalZNoclegiem.id, eventTypeId: okazjaStypa.id, cenaOd: 9000 },
    // Zadeklarował stypy i spotkania firmowe, wesel nie. To jest odpowiedź
    // przecząca, nie brak odpowiedzi.
    { companyId: lokalBezNoclegu.id, eventTypeId: okazjaStypa.id, cenaOd: 8000 },
    { companyId: lokalBezNoclegu.id, eventTypeId: okazjaFirmowe.id },
  ]);

  /*
   * Pakiety menu przy lokalu z noclegiem.
   *
   * Dwa, bo jeden nie pokazuje tego, po co ta tabela powstała: pakiet weselny
   * i obiad stypowy to dwie różne oferty tej samej kuchni i różnią się ceną
   * kilkukrotnie. Jedna liczba `companies.price_from` kłamie przy obu.
   */
  await db.insert(schema.venueMenuPackages).values([
    {
      companyId: lokalZNoclegiem.id,
      pozycja: 0,
      nazwa: "Pakiet weselny Złoty",
      cenaOdOsoby: 42000,
      minOsob: 60,
      sklad: "Obiad, dwa ciepłe dania, bufet zimny, tort, napoje bez limitu.",
      eventTypeId: okazjaWesele.id,
    },
    {
      companyId: lokalZNoclegiem.id,
      pozycja: 1,
      nazwa: "Obiad stypowy",
      cenaOdOsoby: 9000,
      minOsob: 20,
      sklad: "Zupa, danie główne, kawa i herbata bez limitu.",
      eventTypeId: okazjaStypa.id,
    },
    {
      companyId: lokalZNoclegiem.id,
      pozycja: 2,
      // Bez okazji: pakiet na każdą. Trzeci wariant, żeby lewe złączenie
      // z okazjami miało co nie dopasować.
      nazwa: "Przerwa kawowa",
      cenaOdOsoby: 3500,
      sklad: "Kawa, herbata, woda, ciastka.",
    },
    {
      companyId: lokalZNoclegiem.id,
      pozycja: 3,
      /*
       * Pakiet zdjęty z oferty. Zostaje w bazie (zasada 5), bo bywa
       * wymieniony w wysłanych już zapytaniach klientów, ale na profilu
       * nie ma prawa się pokazać.
       *
       * Bez tego wiersza bariera „archived_at” jest niesprawdzalna: zdjęcie
       * jej z zapytania niczego nie zmienia, gdy w bazie nie ma ani jednego
       * zarchiwizowanego pakietu, więc test przechodzi tak samo z nią i bez
       * niej.
       */
      nazwa: "Pakiet zeszłoroczny",
      cenaOdOsoby: 28000,
      sklad: "Oferta wycofana, zostaje w historii zapytań.",
      archivedAt: new Date(),
    },
  ]);

  /*
   * Hotel z trzema salami, czyli przypadek, dla którego powstała tabela
   * `venue_spaces`.
   *
   * Dotąd taki obiekt miał w katalogu jedną liczbę: pojemność największej
   * sali. Organizator konferencji na czterdzieści osób go nie znajdował,
   * bo filtr celował w tę jedną liczbę. Tutaj sala duża, średnia i mała
   * stoją obok siebie, więc filtr „sala na 40 osób” ma co znaleźć,
   * a „sala na 400 osób” ma czego nie znaleźć w dwóch z trzech.
   *
   * Sala konferencyjna celowo NIE MA miejsc przy stołach, za to ma
   * ustawienie teatralne i szkolne. Bez tego wariantu test „pojemność liczy
   * się po wszystkich ustawieniach, nie tylko przy stołach” przechodziłby
   * także wtedy, gdyby kod patrzył wyłącznie na stoły.
   */
  const [hotelZSalami] = await db
    .insert(schema.companies)
    .values({
      ownerUserId: wlascicielFiltrow.id,
      name: "Hotel Trzy Sale",
      slug: "hotel-trzy-sale",
      cityId: miastoFiltrow.id,
      point: { lon: miastoFiltrow.lon + 0.004, lat: miastoFiltrow.lat },
      description: "Hotel z salą bankietową, salą konferencyjną i kameralnym salonem.",
      priceFrom: 30000,
      /*
       * Minimum sto osób, i to jest prawdziwy wpis, nie przypadek brzegowy:
       * właściciel wpisał tu minimum dla wesela, bo o wesela był pytany.
       * Przez to filtr liczony po obiekcie wycinał ten hotel ze wszystkich
       * zapytań o konferencję na trzydzieści osób, choć sala konferencyjna
       * stoi pusta i czeka. Filtr liczony po salach go znajduje.
       */
      capacityMin: 100,
      // Pojemność obiektu to największa sala. Zostaje dla kart i dla wpisów
      // bez opisanych sal, ale od teraz nie rozstrzyga o filtrze.
      capacityMax: 450,
      status: "active" as const,
      kind: "venue" as const,
      // Hotel ma prawdziwego właściciela z członkostwem niżej, więc profil
      // jest przejęty i zapytania mają iść na jego konto, nie na adres
      // z pozyskania.
      przejetyO: new Date(),
    })
    .returning();
  if (!hotelZSalami) throw new Error("Zasiew: nie powstał hotel z salami.");

  await db
    .insert(schema.companyCategories)
    .values({ companyId: hotelZSalami.id, categoryId: kategoriaSal.id });
  await db.insert(schema.moderationSubmissions).values({
    subjectKind: "company" as const,
    subjectId: hotelZSalami.id,
    status: "approved" as const,
    decidedAt: new Date(),
  });
  await db.insert(schema.subscriptions).values({
    companyId: hotelZSalami.id,
    planId: planSal,
    status: "active" as const,
    expiresAt: zaRok,
  });
  await db.insert(schema.companyMembers).values({
    companyId: hotelZSalami.id,
    userId: wlascicielFiltrow.id,
    role: "owner" as const,
  });

  await db.insert(schema.venueSpaces).values([
    {
      companyId: hotelZSalami.id,
      pozycja: 0,
      nazwa: "Sala Wielka",
      metraz: 490,
      miejscPrzyStolach: 450,
      miejscNaStojaco: 600,
      miejscTeatralnie: 500,
      dzieliSieNa: 3,
      swiatloDzienne: true,
      klimatyzacja: true,
      parkiet: true,
      scena: true,
      osobneWejscie: true,
      wysokoscCm: 520,
      /*
       * Sala balowa ma nagłośnienie i oświetlenie sceniczne, ale NIE MA
       * rzutnika. To jest odpowiedź przecząca, nie brak odpowiedzi, i na niej
       * stoi test „obiekt z rzutnikiem w jednej sali i nagłośnieniem w drugiej
       * nie spełnia warunku rzutnik plus nagłośnienie”: wynajmuje się jedną
       * salę, a nie obiekt.
       */
      rzutnik: false,
      ekran: false,
      naglosnienie: true,
      mikrofonBezprzewodowy: true,
      flipchart: false,
      wifi: true,
      zaciemnienie: false,
      oswietlenieSceniczne: true,
    },
    {
      companyId: hotelZSalami.id,
      pozycja: 1,
      nazwa: "Sala Konferencyjna",
      metraz: 70,
      // Bez stołów bankietowych: to jest sala do pracy, nie do jedzenia.
      miejscTeatralnie: 60,
      miejscSzkolnie: 30,
      miejscPodkowa: 24,
      swiatloDzienne: true,
      klimatyzacja: true,
      parkiet: false,
      scena: false,
      osobneWejscie: false,
      wysokoscCm: 280,
      // Komplet konferencyjny. To jedyna sala w zasiewie, która go ma.
      rzutnik: true,
      ekran: true,
      naglosnienie: true,
      mikrofonBezprzewodowy: true,
      flipchart: true,
      wifi: true,
      zaciemnienie: true,
      oswietlenieSceniczne: false,
    },
    {
      companyId: hotelZSalami.id,
      pozycja: 2,
      nazwa: "Salon Kameralny",
      metraz: 45,
      miejscPrzyStolach: 24,
      miejscNaStojaco: 40,
      swiatloDzienne: false,
      klimatyzacja: true,
      parkiet: false,
      scena: false,
      osobneWejscie: false,
      /*
       * O wyposażeniu tej sali nie wiadomo nic: wszystkie kolumny puste.
       * To jest trzeci stan i nie wolno go „uzupełnić dla porządku”.
       */
    },
  ]);

  /*
   * Dwa zgłoszenia zmian, żeby kolejka moderacji miała na czym stanąć.
   *
   * Oba dotyczą firm **już przyjętych i widocznych w katalogu**, i to jest
   * sedno tego zasiewu: pokazuje regułę, że oczekująca albo odrzucona
   * poprawka nie wyrzuca firmy z katalogu. Zgłoszenie na firmie niewidocznej
   * nie dowiodłoby niczego, bo nie dałoby się odróżnić „wypadła przez
   * moderację” od „nigdy jej tam nie było”.
   *
   * firma-5  zmiana czeka na decyzję
   * firma-6  zmiana odrzucona, z komentarzem dla właściciela
   */
  const [, , , , firmaZeZmianaWKolejce, firmaZOdrzuconaZmiana] = firmy;
  if (!firmaZeZmianaWKolejce || !firmaZOdrzuconaZmiana) {
    throw new Error("Zasiew: za mało firm na warianty moderacji.");
  }

  await db.insert(schema.moderationSubmissions).values([
    {
      subjectKind: "company_change" as const,
      subjectId: firmaZeZmianaWKolejce.id,
      status: "pending" as const,
    },
    {
      subjectKind: "company_change" as const,
      subjectId: firmaZOdrzuconaZmiana.id,
      status: "rejected" as const,
      decidedAt: new Date(),
      decidedByUserId: moderator.id,
      reason:
        "Opis obiecuje nocleg, a w danych nie ma pokoi. Dopisz liczbę miejsc albo usuń tę obietnicę.",
    },
  ]);

  /*
   * Imprezy. Trzy warianty, bo na nich stoją trzy różne reguły:
   *
   *   zaakceptowana  widoczna w zapowiedziach i pod swoim adresem
   *   oczekująca     istnieje, widzi ją tylko jej lokal
   *   po dacie       zaakceptowana, ale wypadła z zapowiedzi
   *
   * Trzeci wariant jest tu najważniejszy i najłatwiejszy do przeoczenia:
   * bez niego nie da się odróżnić zapytania, które filtruje po dacie,
   * od takiego, które po prostu pokazuje wszystko zaakceptowane.
   *
   * Wszystkie przy firmie-1, bo ona jest aktywna, ma abonament i zgodę
   * moderacji, czyli jedyna w zasiewie spełnia warunek widoczności lokalu.
   */
  const okazjaSylwester = okazje.find((o) => o.slug === "urodziny") ?? okazje[0];
  if (!okazjaSylwester) throw new Error("Zasiew: brak okazji dla imprez.");

  const zaMiesiac = new Date();
  zaMiesiac.setMonth(zaMiesiac.getMonth() + 1);
  const wTygodniu = new Date();
  wTygodniu.setDate(wTygodniu.getDate() + 7);
  const wZeszlymMiesiacu = new Date();
  wZeszlymMiesiacu.setMonth(wZeszlymMiesiacu.getMonth() - 1);

  const dzien = (data: Date) => data.toISOString().slice(0, 10);

  const wstawioneImprezy = await db
    .insert(schema.events)
    .values([
      {
        companyId: firmaAktywna.id,
        slug: "zasiew-impreza-widoczna",
        name: "Wieczór z muzyką na żywo",
        eventTypeId: okazjaSylwester.id,
        eventDate: dzien(zaMiesiac),
        startsAt: "20:00",
        endsAt: "23:00",
        ticketPrice: 8000,
        description:
          "Koncert zespołu i kolacja w cenie biletu. Sala na sto osób, parking przy obiekcie.",
        menu: "Dania główne\nPieczony dorsz\n\nDesery\nSernik",
        adultsOnly: false,
      },
      {
        companyId: firmaAktywna.id,
        slug: "zasiew-impreza-oczekujaca",
        name: "Potańcówka w stodole",
        eventTypeId: okazjaSylwester.id,
        eventDate: dzien(wTygodniu),
        startsAt: "19:00",
        // Koniec pusty: gramy do ostatniego gościa. To poprawny stan,
        // a nie brak danych, i zasiew ma go pokrywać.
        endsAt: null,
        ticketPrice: null,
        description:
          "Wstęp wolny, gramy do ostatniego gościa. Bufet i bar czynne przez cały wieczór.",
        adultsOnly: true,
      },
      {
        companyId: firmaAktywna.id,
        slug: "zasiew-impreza-po-dacie",
        name: "Andrzejki zeszłoroczne",
        eventTypeId: okazjaSylwester.id,
        eventDate: dzien(wZeszlymMiesiacu),
        startsAt: "20:00",
        endsAt: "23:30",
        ticketPrice: 12000,
        description:
          "Impreza, która już się odbyła. Zostaje pod swoim adresem, znika z zapowiedzi.",
        adultsOnly: false,
      },
      /*
       * Impreza przy lokalu, który ma adres strony. Potrzebna pod licznik
       * przejść: przejście z karty imprezy i przejście z profilu to dwa
       * różne wiersze, a bez imprezy przy takim lokalu nie da się tego
       * rozróżnienia sprawdzić.
       */
      {
        companyId: lokalZNoclegiem.id,
        slug: "zasiew-impreza-z-przejsciem",
        name: "Sylwester we Dworze",
        eventTypeId: okazjaSylwester.id,
        eventDate: dzien(zaMiesiac),
        startsAt: "19:00",
        endsAt: "23:59",
        ticketPrice: 45000,
        description: "Kolacja, muzyka na żywo i pokoje na miejscu dla gości z daleka.",
        adultsOnly: true,
      },
    ])
    .returning();

  const [imprezaWidoczna, imprezaOczekujaca, imprezaPoDacie, imprezaZPrzejsciem] = wstawioneImprezy;
  if (!imprezaWidoczna || !imprezaOczekujaca || !imprezaPoDacie || !imprezaZPrzejsciem) {
    throw new Error("Zasiew: nie wstawiono kompletu imprez.");
  }

  await db.insert(schema.moderationSubmissions).values([
    {
      subjectKind: "event" as const,
      subjectId: imprezaWidoczna.id,
      status: "approved" as const,
      decidedAt: new Date(),
      decidedByUserId: moderator.id,
    },
    {
      subjectKind: "event" as const,
      subjectId: imprezaPoDacie.id,
      status: "approved" as const,
      decidedAt: new Date(),
      decidedByUserId: moderator.id,
    },
    {
      subjectKind: "event" as const,
      subjectId: imprezaZPrzejsciem.id,
      status: "approved" as const,
      decidedAt: new Date(),
      decidedByUserId: moderator.id,
    },
    {
      subjectKind: "event" as const,
      subjectId: imprezaOczekujaca.id,
      status: "pending" as const,
    },
  ]);

  /*
   * Opublikowane pozyskanie przy lokalu z noclegiem.
   *
   * PO CO. Dane kontaktowe, w tym adres strony, leżą dziś wyłącznie przy
   * pozyskaniu: `companies` nie ma kolumn na adres, telefon i stronę. Bez
   * tego wiersza żaden lokal z zasiewu nie miałby dokąd przejść i licznik
   * przejść nie miałby na czym stanąć. To jest też wierny obraz produkcji,
   * gdzie adres strony mają wyłącznie wpisy z ogłoszeń.
   */
  /*
   * Drugie opublikowane pozyskanie, przy lokalu BEZ wypełnionych szczegółów.
   *
   * Po co osobne: skrypt `pozyskania:uzupelnij` ma na czym działać.
   * Pierwsze pozyskanie opisuje liczby słowami („czternastoma pokojami”),
   * więc nic z niego nie wyciągniemy i to jest realistyczne. Tutaj liczby
   * są cyframi, a `venue_details` tego lokalu nie istnieje, czyli dokładnie
   * stan dwustu trzydziestu wpisów z pierwszej fali.
   */
  const lokalBezSzczegolow = lokaleFiltrow[2];
  if (!lokalBezSzczegolow) throw new Error("Zasiew: brak lokalu bez szczegółów.");

  await db.insert(schema.pozyskania).values({
    status: "opublikowane" as const,
    zrodloUrl: "https://przyklad.pl/ogloszenie/sala-milczaca",
    nazwaFirmy: "Sala Milcząca",
    kategoria: "sale",
    cityId: miastoFiltrow.id,
    adres: "ul. Cicha 3, 00-002 Przykładowo",
    telefon: "71 100 20 40",
    www: "https://sala-milczaca.przyklad.pl",
    /*
     * Prawdziwy adres lokalu z ogłoszenia, i to jedyny taki w zasiewie.
     *
     * Na nim stoi cała ścieżka dla nieprzejętego profilu: zapytanie klienta
     * idzie tutaj, a nie na konto właściciela technicznego, odpowiedź wraca
     * zwykłym mailem do czatu, a do listu dołącza zaproszenie do przejęcia
     * profilu. Drugie pozyskanie (Dwór z Pokojami) adresu nie ma celowo:
     * dwieście czterdzieści jeden wpisów z produkcji adres ma, dziewięć nie
     * ma, i oba stany muszą mieć na czym się pokazać.
     */
    email: "biuro@sala-milczaca.przyklad.pl",
    opisFirmy:
      "Sala na 180 osób, bezpłatny parking na 50 miejsc postojowych. Bez noclegu na miejscu.",
    dodalUserId: moderator.id,
    companyId: lokalBezSzczegolow.id,
    opublikowanoO: new Date(),
  });

  await db.insert(schema.pozyskania).values({
    status: "opublikowane" as const,
    zrodloUrl: "https://przyklad.pl/ogloszenie/dwor-z-pokojami",
    nazwaFirmy: "Dwór z Pokojami",
    kategoria: "sale",
    cityId: miastoFiltrow.id,
    adres: "ul. Długa 1, 00-001 Przykładowo",
    telefon: "71 100 20 30",
    www: "https://dwor-z-pokojami.przyklad.pl",
    opisFirmy: "Dwór z czternastoma pokojami, salą na sto osób i ogrodem.",
    dodalUserId: moderator.id,
    companyId: lokalZNoclegiem.id,
    opublikowanoO: new Date(),
  });

  /*
   * Cztery wpisy pod panel zaproszeń do przejęcia (/moderacja/zaproszenia).
   *
   * Każdy stoi w innym stanie wysyłki, bo panel rozstrzyga o przycisku po
   * trzech rzeczach naraz: czy trwa rezerwacja, czy minął odstęp i czy nie
   * wyczerpał się limit. Jeden wpis pokazałby jedną z nich i reguła dla
   * pozostałych nie miałaby w bazie przypadku do sprawdzenia.
   *
   * WSZYSTKIE SĄ WŁASNOŚCIĄ MODERATORA I MAJĄ GO W `company_members`,
   * dokładnie tak jak wpisy z `utworzOgloszenieModeratora` na produkcji.
   * To nie ozdoba: gdyby zaproszenie szło na adres właściciela konta, poszłoby
   * do nas samych, a przy tym zasiewie taki błąd od razu widać, bo adres
   * lokalu i adres właściciela to dwie różne skrzynki.
   */
  const terazZaproszenia = new Date();
  const czterdziesciDniTemu = new Date(terazZaproszenia.getTime() - 40 * 24 * 60 * 60 * 1000);

  const lokaleZaproszen = await db
    .insert(schema.companies)
    .values(
      [
        // Nazwa ze znakami, które trzeba uciec w HTML i w temacie maila:
        // ampersand, cudzysłowy drukarskie i polskie znaki diakrytyczne.
        { slug: "zaproszenie-swieze", nazwa: 'Dwór Żółć & Spółka „Pod Dębem"' },
        { slug: "zaproszenie-niedawne", nazwa: "Sala Zaproszona Niedawno" },
        { slug: "zaproszenie-limit", nazwa: "Sala Po Trzech Listach" },
        { slug: "zaproszenie-nieudane", nazwa: "Sala Z Nieudaną Wysyłką" },
      ].map((w, i) => ({
        ownerUserId: moderator.id,
        name: w.nazwa,
        slug: w.slug,
        cityId: miastoFiltrow.id,
        point: { lon: miastoFiltrow.lon + 0.01 + i * 0.001, lat: miastoFiltrow.lat + 0.01 },
        description: "Sala na sto osób, wpis z publicznego ogłoszenia.",
        priceFrom: 18000,
        capacityMin: 20,
        capacityMax: 100,
        status: "active" as const,
        kind: "venue" as const,
        // Nieprzejęty, więc panel ma po co o nim pytać.
        przejetyO: null,
      })),
    )
    .returning();

  await db
    .insert(schema.companyCategories)
    .values(lokaleZaproszen.map((f) => ({ companyId: f.id, categoryId: kategoriaSal.id })));

  await db.insert(schema.moderationSubmissions).values(
    lokaleZaproszen.map((f) => ({
      subjectKind: "company" as const,
      subjectId: f.id,
      status: "approved" as const,
      decidedAt: terazZaproszenia,
      decidedByUserId: moderator.id,
    })),
  );

  await db.insert(schema.subscriptions).values(
    lokaleZaproszen.map((f) => ({
      companyId: f.id,
      planId: planSal,
      status: "active" as const,
      expiresAt: zaRok,
    })),
  );

  await db.insert(schema.companyMembers).values(
    lokaleZaproszen.map((f) => ({
      companyId: f.id,
      userId: moderator.id,
      role: "owner" as const,
    })),
  );

  await db.insert(schema.pozyskania).values(
    lokaleZaproszen.map((f, i) => ({
      status: "opublikowane" as const,
      zrodloUrl: `https://przyklad.pl/ogloszenie/${f.slug}`,
      nazwaFirmy: f.name,
      kategoria: "sale",
      cityId: miastoFiltrow.id,
      // Adres lokalu, inny niż konto moderatora. Na tym stoi cały panel.
      email: `kontakt@${f.slug}.przyklad.pl`,
      telefon: `71 200 30 ${10 + i}`,
      opisFirmy: "Sala na sto osób, wpis z publicznego ogłoszenia.",
      dodalUserId: moderator.id,
      companyId: f.id,
      opublikowanoO: terazZaproszenia,
    })),
  );

  const [swieze, niedawne, poLimicie, nieudane] = lokaleZaproszen;
  if (!swieze || !niedawne || !poLimicie || !nieudane) {
    throw new Error("Zasiew: nie powstały lokale pod panel zaproszeń.");
  }

  /*
   * Ruch pod statystyki w panelu i w mailu. Lokal świeży jest ponad progiem
   * dobrego wyniku, lokal z nieudaną wysyłką tuż pod nim. Kliknięcia
   * odnośnika (`telefon`) i odsłonięcia sprzed dwóch miesięcy stoją tu po to,
   * żeby było widać, gdy ktoś przez pomyłkę doliczy je do wyniku.
   */
  const dwaMiesiaceTemu = new Date(terazZaproszenia.getTime() - 60 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  await db.insert(schema.przejscia).values([
    { companyId: swieze.id, cel: "pokaz_telefon" as const, ile: 9 },
    { companyId: swieze.id, cel: "pokaz_email" as const, ile: 3 },
    { companyId: swieze.id, cel: "telefon" as const, ile: 200 },
    { companyId: swieze.id, cel: "pokaz_telefon" as const, dzien: dwaMiesiaceTemu, ile: 70 },
    { companyId: nieudane.id, cel: "pokaz_telefon" as const, ile: 4 },
  ]);

  await db.insert(schema.zaproszeniaDoPrzejecia).values([
    // Wysłane dzisiaj: przycisk ma być wstrzymany odstępem.
    {
      companyId: niedawne.id,
      email: "kontakt@zaproszenie-niedawne.przyklad.pl",
      temat: "Profil „Sala Zaproszona Niedawno” w Gościnnie czeka na odbiór",
      wyslalUserId: moderator.id,
      wyslanoO: terazZaproszenia,
    },
    /*
     * Trzy wysyłki, czyli wyczerpany `MAKS_ZAPROSZEN_NA_FIRME`. Daty cofnięte,
     * żeby o blokadzie rozstrzygał limit, a nie odstęp: inaczej ten wiersz
     * sprawdzałby to samo co wiersz wyżej.
     */
    ...[0, 1, 2].map((n) => ({
      companyId: poLimicie.id,
      email: "kontakt@zaproszenie-limit.przyklad.pl",
      temat: "Profil „Sala Po Trzech Listach” w Gościnnie czeka na odbiór",
      przypomnienie: n > 0,
      wyslalUserId: moderator.id,
      wyslanoO: new Date(czterdziesciDniTemu.getTime() - n * 30 * 24 * 60 * 60 * 1000),
    })),
    /*
     * Próba nieudana: wiersz zostaje razem z powodem (zasada 5), ale nie liczy
     * się do limitu i nie blokuje rezerwacji. Bez tego wiersza nie dałoby się
     * sprawdzić, że nieudana wysyłka wolno ponowić.
     */
    {
      companyId: nieudane.id,
      email: "kontakt@zaproszenie-nieudane.przyklad.pl",
      temat: "Profil „Sala Z Nieudaną Wysyłką” w Gościnnie czeka na odbiór",
      wyslalUserId: moderator.id,
      blad: "Resend: 422, adres odrzucony przez serwer odbiorcy.",
    },
  ]);

  await db.insert(schema.companyClaims).values([
    {
      companyId: firmaDoPrzejecia.id,
      userId: wnioskodawcaA.id,
      status: "pending" as const,
      uzasadnienie: "Prowadzę tę salę od 2011 roku, mam ją wpisaną w CEIDG.",
    },
    {
      companyId: firmaPrzejeta.id,
      userId: wnioskodawcaA.id,
      status: "approved" as const,
      uzasadnienie: "Właściciel, faktura za prąd na ten adres.",
      rozpatrzonoO: rozpatrzonoWczoraj,
    },
    {
      companyId: firmaOdrzucona.id,
      userId: wnioskodawcaB.id,
      status: "rejected" as const,
      uzasadnienie: "Bez uzasadnienia, zgłoszenie z przypadkowego konta.",
      rozpatrzonoO: rozpatrzonoWczoraj,
    },
    // Dwa wnioski do jednej firmy, od różnych osób. Oba oczekują.
    {
      companyId: firmaSporna.id,
      userId: wnioskodawcaA.id,
      status: "pending" as const,
      uzasadnienie: "To moja firma, prowadzę ją z bratem.",
    },
    {
      companyId: firmaSporna.id,
      userId: wnioskodawcaB.id,
      status: "pending" as const,
      uzasadnienie: "To moja firma, brat nie ma z nią nic wspólnego.",
    },
  ]);

  // Zatwierdzony wniosek ma odpowiadające mu członkostwo: tak wygląda profil
  // faktycznie przejęty, a nie tylko odhaczony w tabeli wniosków.
  await db.insert(schema.companyMembers).values({
    companyId: firmaPrzejeta.id,
    userId: wnioskodawcaA.id,
    role: "owner" as const,
  });

  /*
   * PRZECIĘCIA RÓL. Właściciel sali organizuje komunię córki, więc jest
   * jednocześnie firmą i klientem. Dopóki te zbiory się w zasiewie nie
   * przecinały, cała klasa błędów w rozpoznawaniu widza była niewidoczna:
   * autorstwo własnego zlecenia znikało w chwili dopisania kogoś do firmy
   * i nikt tego nie zauważył przez cztery plastry.
   *
   * Autorami zleceń są więc także ludzie z firm, nie tylko czyści klienci.
   */
  const autorzy = [...klienci, pracownikA, pracownikC];

  // 50 zleceń. Cztery pierwsze to przypadki wyróżnione, reszta to tło.
  //
  //   0 — otwarte, bez żadnej oferty
  //   1 — otwarte, z dziesięcioma ofertami
  //   2 — wygasłe, nie może pojawić się na liście publicznej
  //   3 — apostrof w opisie, wariant złośliwy dla cytowania
  //
  // Wariant graniczny w tle: zlecenie bez budżetu i z opisem krótszym niż
  // 120 znaków, żeby zajawka dla firmy bez abonamentu nie miała czego wyciąć.
  const zlecenia = await db
    .insert(schema.requests)
    .values(
      Array.from({ length: 50 }, (_, i) => {
        const miasto = miasta[i % miasta.length];
        // Co siódme zlecenie wystawia człowiek z firmy, reszta czyści klienci.
        const klient =
          i % 7 === 5 ? autorzy[autorzy.length - (i % 2) - 1] : klienci[i % klienci.length];
        const okazja = okazje[i % okazje.length];
        if (!miasto || !klient || !okazja) throw new Error("Zasiew: brak danych zlecenia.");
        const krotkiOpis = i % 6 === 0;
        const wygasle = i === 2;
        return {
          authorUserId: klient.id,
          eventTypeId: okazja.id,
          eventDate: `2027-0${(i % 9) + 1}-1${i % 9}`,
          guests: 10 + i * 3,
          cityId: miasto.id,
          point: { lon: miasto.lon, lat: miasto.lat },
          description:
            i === 3
              ? "Chcemy zrobić to u dziadków' w ogrodzie, bez sztywnej sali."
              : krotkiOpis
                ? "Kameralnie, w ogrodzie."
                : "Szukamy miejsca na przyjęcie. Zależy nam na ogrodzie, kuchni bez półproduktów " +
                  "i możliwości zostania do późna. Gości będzie sporo, w tym dzieci i osoby starsze.",
          budgetMin: i % 4 === 0 ? null : 500000,
          budgetMax: i % 4 === 0 ? null : 1500000 + i * 10000,
          status: wygasle ? ("expired" as const) : ("open" as const),
          // Wygasłe zlecenie ma termin w przeszłości, żeby odsiew po dacie
          // dało się sprawdzić niezależnie od kolumny status.
          expiresAt: wygasle ? new Date("2026-01-01T00:00:00Z") : new Date("2027-01-01T00:00:00Z"),
        };
      }),
    )
    .returning();

  /*
   * Zgody moderacji dla zleceń z zasiewu.
   *
   * Konieczne z tego samego powodu co przy firmach: od chwili, w której
   * widoczność na giełdzie zależy od przyjętego zgłoszenia, zlecenie bez
   * wiersza w tej tabeli jest niewidoczne. Bez tej wstawki `pnpm db:reset`
   * daje pustą giełdę i sypie się komplet testów uprawnień, w miejscach
   * niemających nic wspólnego z moderacją.
   *
   * Jedno zlecenie zostaje oczekujące, żeby reguła „niezaakceptowane nie
   * trafia na giełdę” miała na czym się pokazać. Bierzemy ostatnie z listy,
   * a nie pierwsze z brzegu: zlecenia o niskich numerach mają przypisane
   * scenariusze ofert i limitu planu, więc zabranie któregoś z nich
   * z giełdy wywróciłoby tamte testy z powodu niemającego z nimi związku.
   */
  const zlecenieOczekujace = zlecenia[zlecenia.length - 1];
  if (!zlecenieOczekujace) throw new Error("Zasiew: brak zleceń do moderacji.");

  await db.insert(schema.moderationSubmissions).values(
    zlecenia.map((zlecenie) =>
      zlecenie.id === zlecenieOczekujace.id
        ? { subjectKind: "request" as const, subjectId: zlecenie.id, status: "pending" as const }
        : {
            subjectKind: "request" as const,
            subjectId: zlecenie.id,
            status: "approved" as const,
            decidedAt: new Date(),
          },
    ),
  );

  /*
   * Oferty. Cztery scenariusze, każdy pod inną regułę:
   *
   *   zlecenie 0   bez żadnej oferty
   *   zlecenie 1   dziewięć ofert, czyli jedno miejsce wolne
   *   zlecenie 4   dziesięć ofert, czyli pełne
   *   firma-5      czternaście ofert w okresie, jedna poniżej limitu planu Start
   *   firma-6      piętnaście ofert w okresie, dokładnie na limicie
   *
   * Oferty wypełniające zlecenia składają firmy o wysokich numerach, żeby
   * nie zaburzyć licznika okresowego firm 5 i 6. Gdyby te same firmy trafiły
   * do obu grup, scenariusz limitu przestałby być rozstrzygający.
   */
  function zlecenieNr(nr: number) {
    const zlecenie = zlecenia[nr];
    if (!zlecenie) throw new Error(`Zasiew: brak zlecenia numer ${nr}.`);
    return zlecenie;
  }

  function firmaNr(nr: number) {
    const firma = firmy[nr];
    if (!firma) throw new Error(`Zasiew: brak firmy numer ${nr}.`);
    return firma;
  }

  const oferty: Array<{
    requestId: string;
    companyId: string;
    price: number;
    message: string;
  }> = [];

  // Zlecenie 1: dziewięć ofert. Zostaje jedno miejsce.
  for (let i = 0; i < 9; i += 1) {
    oferty.push({
      requestId: zlecenieNr(1).id,
      companyId: firmaNr(20 + i).id,
      price: 800000 + i * 50000,
      message: `Mamy wolny termin i obsługę na miejscu. Oferta numer ${i + 1}.`,
    });
  }

  // Zlecenie 4: dziesięć ofert, czyli komplet. Jedenasta ma dostać odmowę
  // nieodróżnialną od odmowy dla zlecenia zamkniętego.
  for (let i = 0; i < 10; i += 1) {
    oferty.push({
      requestId: zlecenieNr(4).id,
      companyId: firmaNr(30 + i).id,
      price: 900000 + i * 40000,
      message: `Zrobimy to u nas. Oferta numer ${i + 1}.`,
    });
  }

  // firma-5: czternaście ofert w okresie, każda na innym zleceniu, bo jedna
  // firma może mieć tylko jedną ofertę na zlecenie.
  for (let i = 0; i < 14; i += 1) {
    oferty.push({
      requestId: zlecenieNr(10 + i).id,
      companyId: firmaPrzyLimicie.id,
      price: 700000,
      message: "Oferta firmy tuż pod limitem planu Start.",
    });
  }

  /*
   * Firma składająca ofertę na zlecenie spoza swojej kategorii.
   *
   * W rzeczywistości zdarza się to stale: sala bierze zlecenie opisane jako
   * catering, bo ma własną kuchnię. Reguła uprawnień nie patrzy dziś na
   * kategorię i dobrze, ale zasiew ma ten przypadek zawierać, żeby przyszłe
   * dopasowanie po kategorii nie zostało napisane na danych, w których
   * kategoria zawsze się zgadza.
   */
  const firmaZInnejKategorii = firmy[20];
  if (firmaZInnejKategorii) {
    oferty.push({
      requestId: zlecenieNr(40).id,
      companyId: firmaZInnejKategorii.id,
      price: 640000,
      message: "Nie jesteśmy w tej kategorii, ale robimy to od lat. Zapraszamy.",
    });
  }

  // firma-6: piętnaście ofert, czyli dokładnie limit planu Start.
  for (let i = 0; i < 15; i += 1) {
    oferty.push({
      requestId: zlecenieNr(24 + i).id,
      companyId: firmaNaLimicie.id,
      price: 750000,
      message: "Oferta firmy na wyczerpanym limicie planu Start.",
    });
  }

  await db.insert(schema.bids).values(oferty);

  /*
   * Pozyskania: wpisy zebrane z ogłoszeń, jeszcze przed publikacją.
   * Opublikowane i usunięte powstają w testach przez prawdziwe funkcje,
   * bo wymagają firmy w katalogu.
   *
   * Testy rozpoznają je po adresie ogłoszenia, który jest unikalny.
   *
   * Wariant złośliwy w pierwszym: cudzysłów drukarski, apostrof i polskie
   * znaki w nazwie, impreza po północy (koniec pusty), cena zero.
   * Drugi to usługodawca z imprezą: przy publikacji impreza zostanie
   * pominięta, bo imprezę organizuje tylko lokal.
   *
   * Zasiew nie ma okazji „sylwester” ani kategorii „restauracja”, które
   * produkcja dostaje ze słowników, więc używamy tych, które ma.
   */
  const swidnica = wierszeMiast.find((m) => m.slug === "swidnica");
  const gdansk = wierszeMiast.find((m) => m.slug === "gdansk");
  if (!swidnica || !gdansk) throw new Error("Zasiew: brak Świdnicy albo Gdańska.");

  const rokPozyskan = new Date();
  rokPozyskan.setFullYear(rokPozyskan.getFullYear() + 1);
  const dataImprezy = `${rokPozyskan.getFullYear()}-01-31`;

  await db.insert(schema.pozyskania).values([
    {
      status: "nowe",
      zrodloUrl: "https://przyklad.pl/ogloszenie/karczma-pod-zolwiem",
      nazwaFirmy: "Karczma „Pod Żółwiem” O'Brien",
      kategoria: "sala-weselna",
      cityId: swidnica.id,
      adres: "ul. Długa 1, Świdnica",
      email: "kontakt@karczma-przyklad.pl",
      telefon: "600 100 200",
      opisFirmy: "Sala na sto dwadzieścia osób, własna kuchnia, parking przy wejściu.",
      okazja: "event-firmowy",
      imprezaNazwa: "Bal przebierańców do białego rana",
      imprezaData: dataImprezy,
      imprezaGodzinaOd: "20:00",
      imprezaGodzinaDo: null,
      imprezaCena: 0,
      imprezaOpis: "Muzyka na żywo, kolacja serwowana i zabawa do białego rana.",
      zdjecia: [],
      dodalUserId: moderator.id,
    },
    {
      status: "nowe",
      zrodloUrl: "https://przyklad.pl/ogloszenie/dj-marek",
      nazwaFirmy: "DJ Marek",
      kategoria: "dj",
      cityId: gdansk.id,
      email: "dj-marek@przyklad.pl",
      opisFirmy: "Prowadzę wesela i imprezy firmowe od dziesięciu lat, własne nagłośnienie.",
      okazja: "event-firmowy",
      imprezaNazwa: "Wieczór z muzyką lat 90",
      imprezaData: dataImprezy,
      imprezaGodzinaOd: "19:00",
      imprezaOpis: "Cztery godziny przebojów z lat dziewięćdziesiątych, na życzenie gości.",
      dodalUserId: moderator.id,
    },
    {
      status: "wstrzymane",
      zrodloUrl: "https://przyklad.pl/ogloszenie/sala-pod-lipami",
      nazwaFirmy: "Sala pod Lipami",
      kategoria: "sale",
      cityId: swidnica.id,
      opisFirmy: "Sala na osiemdziesiąt osób w centrum miasta, z zapleczem kuchennym.",
      dodalUserId: moderator.id,
    },
  ]);

  console.log(
    `Zasiane: ${wierszeMiast.length} miast, ${kategorie.length} kategorii, ${okazje.length} okazji, ` +
      `${uzytkownicy.length} użytkowników, ${firmy.length} firm, ${zlecenia.length} zleceń, ` +
      `${oferty.length} ofert.`,
  );
  console.log(
    "Abonamenty: firma-1 aktywny, firma-2 wygasły, firma-3 odwołany, firma-4 bez abonamentu, " +
      "firma-5 aktywny z 14 ofertami w okresie, firma-6 aktywny z 15 (na limicie), " +
      "firma-7 bez abonamentu i bez drugiej firmy.",
  );
  console.log(
    "Przecięcia ról: pracownikA i pracownikC są jednocześnie firmami i autorami zleceń, " +
      "pracownikA należy do dwóch firm, firma-21 złożyła ofertę spoza swojej kategorii.",
  );
  console.log(
    "Wnioski o przejęcie: firma-8 oczekujący, firma-11 zatwierdzony, " +
      "firma-12 odrzucony, firma-13 dwa oczekujące od różnych osób.",
  );
  console.log(
    "Uzupełnianie: /f/lokal-bez-szczegolow ma pozyskanie z liczbami w opisie i puste " +
      "venue_details, więc pozyskania:uzupelnij ma na czym działać.",
  );
  console.log(
    "Jedzenie: /f/lokal-z-noclegiem ma trzy pakiety menu (weselny, stypowy, kawowy), " +
      "komplet diet i catering u klienta do 60 km; /f/lokal-bez-noclegu jawnie nie ma nic z tego.",
  );
  console.log(
    "Wyposażenie sal: Sala Konferencyjna ma komplet (rzutnik, wi-fi, zaciemnienie), " +
      "Sala Wielka jawnie nie ma rzutnika, Salon Kameralny nie odpowiedział.",
  );
  console.log(
    "Okazje: /f/lokal-z-noclegiem przyjmuje wesela, /f/lokal-bez-noclegu jawnie nie " +
      "(ma stypy i spotkania firmowe), /f/lokal-bez-szczegolow nie zadeklarował nic.",
  );
  console.log(
    "Sale: /f/hotel-trzy-sale ma trzy przestrzenie (450, 60 teatralnie, 24), " +
      "więc filtr liczby gości ma co znaleźć w każdym przedziale.",
  );
  console.log(
    "Przejścia: /f/lokal-z-noclegiem ma adres strony z pozyskania i imprezę " +
      "zasiew-impreza-z-przejsciem, więc /wyjscie ma dokąd prowadzić.",
  );
  console.log(
    "Filtr udogodnień: /f/lokal-z-noclegiem ma nocleg, /f/lokal-bez-noclegu jawnie go nie ma, " +
      "/f/lokal-bez-szczegolow nie wypełnił szczegółów (stan „nie wiadomo”).",
  );
  // Zgłoszenie bez konta: lokal z katalogu, którego profil czeka na właściciela.
  await db.insert(schema.zgloszeniaImprez).values({
    nazwaLokalu: "Zasiewowy lokal ze zgłoszenia",
    cityId: firmaAktywna.cityId,
    email: "organizator@przyklad.pl",
    nazwa: "Zasiew: impreza zgłoszona bez konta",
    okazja: "karnawal",
    data: dzien(zaMiesiac),
    godzinaOd: "20:00",
    cenaBiletu: 15000,
    opis: "Impreza przysłana formularzem bez konta, czeka na decyzję moderatora.",
    menu: "Desery\nSernik",
  });
  console.log("Zgłoszenia imprez: jedno nowe w /moderacja/zgloszenia-imprez.");

  console.log(
    "Pozyskania: dwa do publikacji w /moderacja/pozyskania (karczma z imprezą, DJ) i jedno wstrzymane.",
    "Zaproszenia: /moderacja/zaproszenia ma cztery wpisy, po jednym na każdy stan wysyłki (świeży, po wysłaniu, po limicie, po nieudanej próbie). Świeży ma 12 odsłonięć kontaktu, czyli dobry wynik.",
  );
  console.log("Zlecenia: numer 0 bez ofert, numer 1 z dziewięcioma, numer 4 pełne (dziesięć).");
  console.log(
    "Profile publiczne: /f/firma-1 kompletny, /f/firma-8 importowany (pusty), " +
      "/f/firma-9 zawieszony (404), /f/firma-10 wizytówka.",
  );
  console.log(
    "Zdjęcia: firma-1 ma dwa żywe (pozycja 0 z kluczem próby, pozycja 1 bez) " +
      "i jedno zarchiwizowane z tym samym kluczem co pozycja 0.",
  );
  console.log(
    `Logowanie lokalne: dowolny adres uzytkownikN@przyklad.pl, hasło ${HASLO_ZASIEWOWE}. ` +
      "Autorem zlecenia numer 1 jest uzytkownik6@przyklad.pl.",
  );
}

/*
 * Uruchomienie z wiersza poleceń, ale **nie przy imporcie w teście**.
 *
 * Bez tego warunku samo `import("@/lib/db/seed")` zasiewało bazę i wywoływało
 * `process.exit(0)`, czyli potrafiło ubić proces testów w środku przebiegu.
 * Test sprawdzający, że zasiew odmawia działania na produkcji, dostawał wyjątek
 * już przy wczytywaniu modułu, zamiast móc wywołać `zasiej()` i sprawdzić
 * odmowę. Ten sam wzorzec ma scripts/slowniki.ts.
 */
if (process.argv[1]?.endsWith("seed.ts")) {
  await zasiej();
  process.exit(0);
}
