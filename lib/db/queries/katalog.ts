/**
 * Katalog: firmy opublikowane przez kreator, czytane z bazy.
 *
 * Przykładowe ogłoszenia z `content/ogloszenia.ts` zostają obok, oznaczone
 * etykietą. Ten moduł dokłada do nich prawdziwe firmy.
 *
 * Kto jest w katalogu: firma w stanie `active` z abonamentem, który jeszcze
 * trwa. To ten sam warunek co w `maAktywnyAbonament` z lib/auth/firma.ts,
 * tylko zapisany jako warunek zapytania, żeby nie odpytywać bazy osobno
 * dla każdej firmy. W trybie darmowym (lib/serwis.ts) abonament nadaje
 * publikacja, więc warunek nie zmienia się po włączeniu płatności.
 *
 * Szkic nie trafia tu nigdy, także pod bezpośrednim adresem profilu.
 * `pobierzProfilFirmy` z firmy.ts pokazuje szkic każdemu, bo powstało pod
 * importowane wpisy z przyciskiem „Przejmij profil”. Szkic z kreatora to
 * co innego: niedokończona firma, której właściciel jeszcze nie pokazał.
 */
import { and, asc, desc, eq, exists, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { udogodnieniaLokalu } from "@/content/udogodnienia";
import { db } from "@/lib/db";
import { type PakietMenu, pobierzPakietyMenu } from "@/lib/db/queries/menu";
import type { StanWpisu } from "@/lib/db/queries/moderacja";
import { pobierzSaleLokali, pobierzSaleLokalu, type Sala } from "@/lib/db/queries/sale";
import { pobierzZdjeciaFirmy } from "@/lib/db/queries/zdjecia";
import { subscriptions } from "@/lib/db/schema/abonament";
import { cities } from "@/lib/db/schema/geografia";
import { categories, companies, companyCategories, companyMembers } from "@/lib/db/schema/katalog";
import { venueMenuPackages } from "@/lib/db/schema/menu";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import type { DanaKontaktowa } from "@/lib/db/schema/przejscia";
import { venueSpaces } from "@/lib/db/schema/sale";
import { serviceDetails, serviceIncludedItems, venueDetails } from "@/lib/db/schema/szczegoly";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";
import { domena, opisBezDopisku } from "@/lib/pozyskania/opis";
import { adresZdjecia } from "@/lib/zdjecia/skladowanie";

export type FirmaWKatalogu = {
  slug: string;
  nazwa: string;
  opis: string;
  /** W groszach. */
  cenaOd: number | null;
  pojemnoscMin: number | null;
  pojemnoscMax: number | null;
  /** Slug kategorii albo rodzaju lokalu. */
  kategoria: string;
  miejscowosc: {
    slug: string;
    nazwa: string;
    gmina: string | null;
    powiat: string;
    wojewodztwo: string;
  };
  szerokosc: number | null;
  dlugosc: number | null;
  /**
   * Zdjęcie z karty w katalogu, czyli to z pozycji zerowej. `null`, gdy firma
   * żadnego nie dodała — wtedy karta pokazuje samo tło, jak dotąd.
   */
  glowneZdjecie: string | null;
  /**
   * Pozostałe zdjęcia, od drugiego.
   *
   * Wypełnia je **tylko** `pobierzFirmeKatalogu`, czyli jeden profil. Na
   * listach katalogu zostaje pusta, i to nie jest przeoczenie: galeria dla
   * każdej firmy z listy to jedno zapytanie na firmę, a karta i tak pokazuje
   * jedno zdjęcie.
   */
  galeria: string[];
  /**
   * Kontakt do pokazania obok opisu. Wypełnia go, tak jak galerię, tylko
   * `pobierzFirmeKatalogu`. `null`, gdy nie ma żadnej danej.
   */
  kontakt: KontaktFirmy | null;
  /**
   * Najbliższa zapowiedziana impreza lokalu, która przeszła moderację.
   * Karta katalogu pokazuje ją zamiast ceny, gdy lokal nie podał ceny od.
   * `null`, gdy lokal nie ma żadnej przyszłej imprezy.
   */
  najblizszaImpreza: NajblizszaImpreza | null;
  /**
   * Slugi udogodnień ze słownika `content/udogodnienia.ts`, wyliczone
   * z wiersza `venue_details`. Pusta lista przy lokalu, który nie ma
   * żadnego z nich, i przy lokalu, który nie odpowiedział na nic.
   */
  udogodnienia: string[];
  /**
   * Czy lokal w ogóle wypełnił szczegóły, czyli czy ma wiersz `venue_details`.
   *
   * To nie to samo co pusta lista udogodnień i dlatego stoi osobno. „Nie ma
   * parkingu” i „nie wiadomo, czy ma parking” prowadzą do dwóch różnych
   * decyzji w wynikach wyszukiwania: pierwszy lokal odpada, drugi schodzi
   * pod wyniki z adnotacją. Bez tego pola filtr noclegu w dniu włączenia
   * wyciąłby wszystkie wpisy z pozyskań naraz, bo żaden nic nie wypełnił.
   */
  szczegolyZnane: boolean;
  /**
   * Sale obiektu, w kolejności ustawionej przez firmę. Pusta lista znaczy,
   * że lokal nie opisał sal, i to jest dziś stan większości wpisów.
   */
  sale: Sala[];
  /**
   * Slugi okazji, które lokal przyjmuje. Pusta lista znaczy „nie powiedział”,
   * a nie „nie przyjmuje żadnej”: rozróżnienie żyje w `okazjeZnane`.
   */
  okazje: string[];
  /** Czy lokal w ogóle zadeklarował okazje. */
  okazjeZnane: boolean;
  /** Pakiety menu. Pusta lista przy lokalu, który ich nie opisał. */
  pakietyMenu: PakietMenu[];
  /** Diety i catering: do sekcji „Jedzenie i picie” na profilu. */
  jedzenie: Jedzenie;
  szczegolyLokalu?: SzczegolyLokaluKatalogu | null;
  szczegolyUslugodawcy?: SzczegolyUslugodawcyKatalogu | null;
};

export type Jedzenie = {
  wegetarianskie: boolean | null;
  weganskie: boolean | null;
  bezglutenowe: boolean | null;
  dlaDzieci: boolean | null;
  wlasnyTort: boolean | null;
  cateringNaZewnatrz: boolean | null;
  cateringZasiegKm: number | null;
};

export type SzczegolyUslugodawcyKatalogu = {
  zasiegKm: number | null;
  dojazd: "w-cenie" | "w-cenie-do-limitu" | "platny" | null;
  godzinWPakiecie: number | null;
  materialPoTygodniach: number | null;
  zastepstwo: boolean | null;
  fakturaVat: boolean | null;
  wCenie: string[];
};

export type SzczegolyLokaluKatalogu = {
  miejscPrzyStolach: number | null;
  miejscNaStojaco: number | null;
  minimumGosci: number | null;
  wylacznosc: boolean | null;
  kuchnia: "wlasna" | "obcy-catering" | "tylko-nasz" | null;
  alkohol: "nie" | "tak-bez-oplaty" | "tak-z-korkowym" | null;
  parking: "brak" | "bezplatny" | "platny" | "uliczny" | null;
  nocleg: "brak" | "na-miejscu" | "w-poblizu" | null;
  teren: "brak" | "ogrod" | "taras" | "plener" | null;
  dlaDzieci: "brak" | "kacik" | "plac-zabaw" | null;
  klimatyzacja: boolean | null;
  wejscieBezSchodow: boolean | null;
  winda: boolean | null;
};

export type NajblizszaImpreza = {
  /** Nazwa okazji, na przykład „Sylwester”. */
  okazja: string;
  /** Data w formacie RRRR-MM-DD. */
  data: string;
  /** Cena biletu w groszach za osobę albo `null`, gdy jej nie znamy. */
  cenaGrosze: number | null;
};

export type KontaktFirmy = {
  adres: string | null;
  www: string | null;
  /**
   * Czy jest co odsłonić. Samego numeru i e-maila tu nie ma celowo: wszystko,
   * co jest w tym obiekcie, trafia do kodu strony, a licznik odsłonięć ma sens
   * tylko wtedy, gdy bez naciśnięcia przycisku nie da się ich zobaczyć.
   * Wartość oddaje `pobierzDanaKontaktowa`.
   */
  maTelefon: boolean;
  maEmail: boolean;
  /**
   * Skąd pochodzą dane, gdy firma powstała z ogłoszenia: domena serwisu.
   * `null` przy firmie, która dodała się sama.
   */
  zrodlo: string | null;
};

/**
 * Warunek „firma jest w katalogu”, wspólny dla listy i pojedynczego profilu.
 *
 * Trzy rzeczy naraz, wszystkie konieczne: firma jest aktywna, ma opłacony
 * i nieprzeterminowany abonament oraz **przeszła moderację**.
 *
 * Trzeci warunek stoi tutaj, a nie w każdym zapytaniu z osobna, bo to
 * jedyny sposób, żeby nowe zapytanie nie zapomniało go dopisać. Dopisany
 * w pięciu miejscach prędzej czy później zostanie pominięty w szóstym
 * i wtedy firma przed akceptacją pojawi się dokładnie w jednym widoku,
 * czego nikt nie zauważy do pierwszego zgłoszenia.
 */
function jestWKatalogu() {
  return and(
    eq(companies.status, "active"),
    /*
     * Liczy się istnienie zgody kiedykolwiek, nie ostatnia decyzja.
     * Firma raz przyjęta zostaje w katalogu, gdy czeka na akceptację
     * kolejnej zmiany: inaczej każda poprawka opisu wyrzucałaby ją
     * z wyników na czas rozpatrywania, czyli karałaby za aktualizowanie
     * wpisu. Zmiana, która jest nie do przyjęcia, kończy się zawieszeniem
     * firmy, a to osobna decyzja i osobny status.
     */
    exists(
      db
        .select({ jeden: sql`1` })
        .from(moderationSubmissions)
        .where(
          and(
            eq(moderationSubmissions.subjectKind, "company"),
            eq(moderationSubmissions.subjectId, companies.id),
            eq(moderationSubmissions.status, "approved"),
          ),
        ),
    ),
    exists(
      db
        .select({ jeden: sql`1` })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.companyId, companies.id),
            eq(subscriptions.status, "active"),
            // Czas liczy baza, nie Node. Tak samo jak w maAktywnyAbonament.
            gt(subscriptions.expiresAt, sql`now()`),
          ),
        ),
    ),
  );
}

const KOLUMNY = {
  slug: companies.slug,
  nazwa: companies.name,
  opis: companies.description,
  cenaOd: companies.priceFrom,
  pojemnoscMin: companies.capacityMin,
  pojemnoscMax: companies.capacityMax,
  kategoria: categories.slug,
  miastoSlug: cities.slug,
  miastoNazwa: cities.name,
  gmina: cities.gmina,
  powiat: cities.powiat,
  wojewodztwo: cities.wojewodztwo,
  szerokosc: sql<number | null>`ST_Y(${companies.point}::geometry)`,
  dlugosc: sql<number | null>`ST_X(${companies.point}::geometry)`,
  /*
   * Zdjęcie główne podzapytaniem, nie złączeniem i nie osobnym zapytaniem
   * na firmę. Złączenie zwielokrotniłoby wiersze firmy, a zapytanie na firmę
   * znaczyłoby dwudziestu zapytań na stronę wyników.
   */
  sciezkaGlownegoZdjecia: sql<string | null>`(
    select z.path
    from company_photos z
    where z.company_id = ${companies.id} and z.archived_at is null and z.event_id is null
    order by z.position asc
    limit 1
  )`,
  /*
   * Najbliższa impreza jednym podzapytaniem zwracającym obiekt JSON,
   * z tymi samymi barierami co lista imprez (zgoda moderacji na imprezę).
   * Firma jest już w katalogu, więc warunków firmy nie powtarzamy.
   */
  najblizszaImprezaJson: sql<string | null>`(
    select json_build_object(
      'okazja', coalesce(e.custom_event_name, et.name),
      'data', e.event_date::text,
      'cenaGrosze', e.ticket_price
    )::text
    from events e
    join event_types et on et.id = e.event_type_id
    where e.company_id = ${companies.id}
      and e.event_date >= current_date
      and exists (
        select 1 from moderation_submissions ms
        where ms.subject_kind = 'event' and ms.subject_id = e.id and ms.status = 'approved'
      )
    order by e.event_date asc, e.ticket_price is null, e.starts_at asc
    limit 1
  )`,
  /*
   * Okazje podzapytaniem zwracającym tablicę slugów, nie złączeniem.
   * Złączenie zwielokrotniłoby wiersz firmy o liczbę jej okazji, a karta
   * potrzebuje jednego wiersza na firmę.
   */
  slugiOkazji: sql<string[]>`coalesce((
    select array_agg(et.slug order by et.slug)
    from company_event_types cet
    join event_types et on et.id = cet.event_type_id
    where cet.company_id = ${companies.id} and cet.archived_at is null
  ), '{}')`,
  szczegolyId: venueDetails.companyId,
  nocleg: venueDetails.lodging,
  parking: venueDetails.parking,
  teren: venueDetails.outdoor,
  dlaDzieci: venueDetails.kids,
  kuchnia: venueDetails.kitchen,
  alkohol: venueDetails.alcohol,
  wylacznosc: venueDetails.exclusive,
  klimatyzacja: venueDetails.airConditioning,
  wejscieBezSchodow: venueDetails.stepFreeEntrance,
  menuDlaDzieci: venueDetails.menuDlaDzieci,
  menuWegetarianskie: venueDetails.menuWegetarianskie,
  menuWeganskie: venueDetails.menuWeganskie,
  menuBezglutenowe: venueDetails.menuBezglutenowe,
  wlasnyTort: venueDetails.wlasnyTort,
  cateringNaZewnatrz: venueDetails.cateringNaZewnatrz,
  cateringZasiegKm: venueDetails.cateringZasiegKm,
  vdMiejscPrzyStolach: venueDetails.seatsSeated,
  vdMiejscNaStojaco: venueDetails.seatsStanding,
  vdMinimumGosci: venueDetails.minGuests,
  vdWinda: venueDetails.elevator,
  sdZasiegKm: serviceDetails.travelRadiusKm,
  sdDojazd: serviceDetails.travelCost,
  sdGodzinWPakiecie: serviceDetails.baseHours,
  sdMaterialPoTygodniach: serviceDetails.deliveryWeeks,
  sdZastepstwo: serviceDetails.substitute,
  sdFakturaVat: serviceDetails.vatInvoice,
  sdWCenieJson: sql<string | null>`(
    select json_agg(sii.label order by sii.position asc)::text
    from ${serviceIncludedItems} sii
    where sii.company_id = ${companies.id}
  )`,
};

type Wiersz = {
  slug: string;
  nazwa: string;
  opis: string;
  cenaOd: number | null;
  pojemnoscMin: number | null;
  pojemnoscMax: number | null;
  kategoria: string;
  miastoSlug: string;
  miastoNazwa: string;
  gmina: string | null;
  powiat: string;
  wojewodztwo: string;
  szerokosc: number | null;
  dlugosc: number | null;
  sciezkaGlownegoZdjecia: string | null;
  najblizszaImprezaJson: string | null;
  slugiOkazji: string[];
  szczegolyId: string | null;
  nocleg: "brak" | "na-miejscu" | "w-poblizu" | null;
  parking: "brak" | "bezplatny" | "platny" | "uliczny" | null;
  teren: "brak" | "ogrod" | "taras" | "plener" | null;
  dlaDzieci: "brak" | "kacik" | "plac-zabaw" | null;
  kuchnia: "wlasna" | "obcy-catering" | "tylko-nasz" | null;
  alkohol: "nie" | "tak-bez-oplaty" | "tak-z-korkowym" | null;
  wylacznosc: boolean | null;
  klimatyzacja: boolean | null;
  wejscieBezSchodow: boolean | null;
  menuDlaDzieci: boolean | null;
  menuWegetarianskie: boolean | null;
  menuWeganskie: boolean | null;
  menuBezglutenowe: boolean | null;
  wlasnyTort: boolean | null;
  cateringNaZewnatrz: boolean | null;
  cateringZasiegKm: number | null;
  vdMiejscPrzyStolach: number | null;
  vdMiejscNaStojaco: number | null;
  vdMinimumGosci: number | null;
  vdWinda: boolean | null;
  sdZasiegKm: number | null;
  sdDojazd: "w-cenie" | "w-cenie-do-limitu" | "platny" | null;
  sdGodzinWPakiecie: number | null;
  sdMaterialPoTygodniach: number | null;
  sdZastepstwo: boolean | null;
  sdFakturaVat: boolean | null;
  sdWCenieJson: string | null;
};

const wCenieSchemat = z.array(z.string());

function wCenieZJson(json: string | null): string[] {
  if (json === null) return [];
  const wynik = wCenieSchemat.safeParse(JSON.parse(json));
  return wynik.success ? wynik.data : [];
}

const najblizszaImprezaSchemat = z.object({
  okazja: z.string(),
  data: z.string(),
  cenaGrosze: z.number().int().nullable(),
});

function najblizszaImprezaZJson(json: string | null): NajblizszaImpreza | null {
  if (json === null) return null;
  const wynik = najblizszaImprezaSchemat.safeParse(JSON.parse(json));
  return wynik.success ? wynik.data : null;
}

function doFirmy(
  w: Wiersz,
  galeria: string[] = [],
  kontakt: KontaktFirmy | null = null,
  sale: Sala[] = [],
  pakietyMenu: PakietMenu[] = [],
): FirmaWKatalogu {
  return {
    slug: w.slug,
    nazwa: w.nazwa,
    opis: w.opis,
    cenaOd: w.cenaOd,
    pojemnoscMin: w.pojemnoscMin,
    pojemnoscMax: w.pojemnoscMax,
    kategoria: w.kategoria,
    miejscowosc: {
      slug: w.miastoSlug,
      nazwa: w.miastoNazwa,
      gmina: w.gmina,
      powiat: w.powiat,
      wojewodztwo: w.wojewodztwo,
    },
    // Sterownik oddaje liczby z funkcji PostGIS jako tekst.
    szerokosc: w.szerokosc === null ? null : Number(w.szerokosc),
    dlugosc: w.dlugosc === null ? null : Number(w.dlugosc),
    // Adres składamy tutaj, bo w bazie leży sama ścieżka w koszu. Gdyby adres
    // był w bazie, przeniesienie zdjęć do innego dostawcy wymagałoby migracji
    // danych, a nie zmiany jednej zmiennej środowiskowej.
    glowneZdjecie: w.sciezkaGlownegoZdjecia ? adresZdjecia(w.sciezkaGlownegoZdjecia) : null,
    galeria,
    kontakt,
    najblizszaImpreza: najblizszaImprezaZJson(w.najblizszaImprezaJson),
    udogodnienia: udogodnieniaLokalu({
      lodging: w.nocleg,
      parking: w.parking,
      outdoor: w.teren,
      kids: w.dlaDzieci,
      kitchen: w.kuchnia,
      alcohol: w.alkohol,
      exclusive: w.wylacznosc,
      airConditioning: w.klimatyzacja,
      stepFreeEntrance: w.wejscieBezSchodow,
      menuDlaDzieci: w.menuDlaDzieci,
      menuWegetarianskie: w.menuWegetarianskie,
      wlasnyTort: w.wlasnyTort,
      cateringNaZewnatrz: w.cateringNaZewnatrz,
    }),
    szczegolyZnane: w.szczegolyId !== null,
    okazje: w.slugiOkazji,
    okazjeZnane: w.slugiOkazji.length > 0,
    pakietyMenu,
    jedzenie: {
      wegetarianskie: w.menuWegetarianskie,
      weganskie: w.menuWeganskie,
      bezglutenowe: w.menuBezglutenowe,
      dlaDzieci: w.menuDlaDzieci,
      wlasnyTort: w.wlasnyTort,
      cateringNaZewnatrz: w.cateringNaZewnatrz,
      cateringZasiegKm: w.cateringZasiegKm,
    },
    sale,
    szczegolyLokalu: {
      miejscPrzyStolach: w.vdMiejscPrzyStolach,
      miejscNaStojaco: w.vdMiejscNaStojaco,
      minimumGosci: w.vdMinimumGosci,
      wylacznosc: w.wylacznosc,
      kuchnia: w.kuchnia,
      alkohol: w.alkohol,
      parking: w.parking,
      nocleg: w.nocleg,
      teren: w.teren,
      dlaDzieci: w.dlaDzieci,
      klimatyzacja: w.klimatyzacja,
      wejscieBezSchodow: w.wejscieBezSchodow,
      winda: w.vdWinda,
    },
    szczegolyUslugodawcy: {
      zasiegKm: w.sdZasiegKm,
      dojazd: w.sdDojazd,
      godzinWPakiecie: w.sdGodzinWPakiecie,
      materialPoTygodniach: w.sdMaterialPoTygodniach,
      zastepstwo: w.sdZastepstwo,
      fakturaVat: w.sdFakturaVat,
      wCenie: wCenieZJson(w.sdWCenieJson),
    },
  };
}

/**
 * Firmy z katalogu, których kategoria główna należy do podanej listy.
 *
 * Lista rozstrzyga, czy pytamy o lokale, czy o usługodawców: obie grupy
 * leżą w jednej tabeli `categories`.
 */
export async function pobierzFirmyKatalogu(
  widz: Widz,
  slugiKategorii: readonly string[],
): Promise<FirmaWKatalogu[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzFirmyKatalogu");

  if (slugiKategorii.length === 0) return [];

  const wiersze = await db
    .select({ ...KOLUMNY, id: companies.id })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(
      companyCategories,
      and(eq(companyCategories.companyId, companies.id), isNull(companyCategories.archivedAt)),
    )
    .innerJoin(categories, eq(categories.id, companyCategories.categoryId))
    /*
     * Szczegóły lokalu i usługodawcy złączeniem lewym, bo jeden wpis jest albo
     * lokalem, albo usługodawcą, a wpis z pozyskania może nie mieć wiersza wcale.
     * Brak wiersza przy lokalu znaczy „nie wiadomo” i tym się dalej zajmuje
     * `szczegolyZnane`, nie to złączenie.
     */
    .leftJoin(venueDetails, eq(venueDetails.companyId, companies.id))
    .leftJoin(serviceDetails, eq(serviceDetails.companyId, companies.id))
    .where(and(jestWKatalogu(), inArray(categories.slug, [...slugiKategorii])))
    /*
     * Najpierw wpisy, które mają co pokazać: zdjęcie i cenę (własną albo
     * z najbliższej imprezy). Sam alfabet ustawiał na górze sieciówki
     * zaczynające się od cyfry albo litery A, niezależnie od jakości wpisu.
     */
    .orderBy(
      sql`${KOLUMNY.sciezkaGlownegoZdjecia} is null`,
      sql`(${companies.priceFrom} is null and not exists (
        select 1 from events e2
        where e2.company_id = ${companies.id}
          and e2.event_date >= current_date
          and e2.ticket_price is not null
      ))`,
      asc(companies.name),
    );

  // Firma z dwiema kategoriami z tej samej listy wychodzi z zapytania dwa razy.
  const widziane = new Set<string>();
  const unikalne = wiersze.filter((w) => !widziane.has(w.slug) && widziane.add(w.slug));

  /*
   * Sale jednym zapytaniem po wszystkie firmy z tej strony wyników, a nie
   * pytaniem na firmę. Identyfikatory zostają w tej funkcji: katalog jest
   * publiczny, a identyfikator wewnętrzny nie ma po co jechać do przeglądarki.
   */
  const sale = await pobierzSaleLokali(
    widz,
    unikalne.map((w) => w.id),
  );

  return unikalne.map(({ id, ...w }) => doFirmy(w, [], null, sale.get(id) ?? []));
}

/**
 * Adresy profili do mapy witryny.
 *
 * Ten sam warunek widoczności co w katalogu, i to nie jest kosmetyka:
 * slug szkicu albo firmy zawieszonej w `sitemap.xml` wskazuje wyszukiwarkom
 * profil, którego właściciel jeszcze nikomu nie pokazał, a strona pod tym
 * adresem i tak odda 404. Mapa witryny obiecująca strony, których nie ma,
 * jest gorsza od mapy krótkiej.
 *
 * `zmieniono` bierzemy z wiersza firmy, bo data ostatniej zmiany profilu jest
 * tym, czego oczekuje `lastModified`. Wstawianie tam „teraz” przy każdym
 * żądaniu znaczy „wszystko zmienione zawsze”, czyli nic.
 */
export async function pobierzSlugiFirmDoSitemapy(
  widz: Widz,
): Promise<{ slug: string; zmieniono: Date }[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzSlugiFirmDoSitemapy");

  return db
    .selectDistinct({ slug: companies.slug, zmieniono: companies.updatedAt })
    .from(companies)
    .where(and(jestWKatalogu(), maWidocznaKategorie(), maDaneDoIndeksu()))
    .orderBy(asc(companies.slug));
}

/** Aktywne kombinacje (kategoria + miejscowość) do lokalnych stron SEO w sitemap.xml. */
export async function pobierzAktywneTrasyKatalogu(
  widz: Widz,
): Promise<{ rodzaj: "venue" | "service" | null; kategoria: string; miejscowosc: string }[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzAktywneTrasyKatalogu");

  return db
    .selectDistinct({
      rodzaj: companies.kind,
      kategoria: categories.slug,
      miejscowosc: cities.slug,
    })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(
      companyCategories,
      and(eq(companyCategories.companyId, companies.id), isNull(companyCategories.archivedAt)),
    )
    .innerJoin(categories, eq(categories.id, companyCategories.categoryId))
    .where(jestWKatalogu());
}

/**
 * Firma ma przypisaną żywą kategorię, czyli taką, która nie jest zarchiwizowana.
 *
 * DLACZEGO TO MUSI TU BYĆ, CHOĆ `jestWKatalogu()` NIC O KATEGORIACH NIE MÓWI
 *
 * Bo `pobierzFirmeKatalogu`, czyli zapytanie stojące pod stroną profilu,
 * składa firmę przez `innerJoin` z `companyCategories` i `categories`.
 * Złączenie wewnętrzne jest **cichym warunkiem widoczności**: firma bez
 * żywej kategorii nie daje ani jednego wiersza, zapytanie zwraca `null`,
 * a strona `/f/[slug]` woła `notFound()`.
 *
 * Mapa witryny tego warunku nie miała, więc taka firma wchodziła do
 * `sitemap.xml` i oddawała 404. Tak właśnie wyglądało to na produkcji:
 * oba profile zgłoszone w mapie witryny zwracały 404, a komentarz nad
 * `pobierzSlugiFirmDoSitemapy` obiecywał „ten sam warunek widoczności
 * co w katalogu”. Obietnica była szczersza niż kod, bo warunek z katalogu
 * ma dwa źródła: jawne `where` i niejawne złączenia.
 *
 * Zapisane jako `exists`, nie jako złączenie, celowo. Złączenie zwielokrotnia
 * wiersze firmy o liczbę jej kategorii, a mapa witryny potrzebuje jednego
 * wiersza na firmę. `selectDistinct` by to posprzątał, ale po policzeniu
 * duplikatów, czyli płacąc za pracę, którą zaraz wyrzuca.
 */
function maWidocznaKategorie() {
  return exists(
    db
      .select({ jeden: sql`1` })
      .from(companyCategories)
      .innerJoin(categories, eq(categories.id, companyCategories.categoryId))
      .where(
        and(eq(companyCategories.companyId, companies.id), isNull(companyCategories.archivedAt)),
      ),
  );
}

/**
 * Czy profil ma co pokazać wyszukiwarce: cenę (od albo z pakietu menu) lub
 * pojemność (z karty albo z sal). Profil bez żadnej z tych danych działa,
 * ale ma `noindex` i nie stoi w mapie witryny. Ten sam warunek czytają obie
 * strony, żeby się nie rozjechały.
 */
function maDaneDoIndeksu() {
  return or(
    isNotNull(companies.priceFrom),
    isNotNull(companies.capacityMin),
    isNotNull(companies.capacityMax),
    exists(
      db
        .select({ jeden: sql`1` })
        .from(venueMenuPackages)
        .where(
          and(eq(venueMenuPackages.companyId, companies.id), isNull(venueMenuPackages.archivedAt)),
        ),
    ),
    exists(
      db
        .select({ jeden: sql`1` })
        .from(venueSpaces)
        .where(
          and(
            eq(venueSpaces.companyId, companies.id),
            isNull(venueSpaces.archivedAt),
            or(isNotNull(venueSpaces.miejscPrzyStolach), isNotNull(venueSpaces.miejscNaStojaco)),
          ),
        ),
    ),
  );
}

/** Czy profil firmy o tym slugu wolno zgłosić do indeksu. */
export async function czyProfilDoIndeksu(widz: Widz, slug: string): Promise<boolean> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "czyProfilDoIndeksu");

  const wiersze = await db
    .select({ slug: companies.slug })
    .from(companies)
    .where(and(jestWKatalogu(), eq(companies.slug, slug), maDaneDoIndeksu()))
    .limit(1);

  return wiersze.length > 0;
}

/** Jedna firma z katalogu po slugu. `null`, gdy jej tam nie ma. */
export async function pobierzFirmeKatalogu(
  widz: Widz,
  slug: string,
): Promise<FirmaWKatalogu | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzFirmeKatalogu");

  const [wiersz] = await db
    .select({ ...KOLUMNY, id: companies.id })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(
      companyCategories,
      and(eq(companyCategories.companyId, companies.id), isNull(companyCategories.archivedAt)),
    )
    .innerJoin(categories, eq(categories.id, companyCategories.categoryId))
    .leftJoin(venueDetails, eq(venueDetails.companyId, companies.id))
    .leftJoin(serviceDetails, eq(serviceDetails.companyId, companies.id))
    .where(and(jestWKatalogu(), eq(companies.slug, slug)))
    .limit(1);

  if (!wiersz) return null;

  /*
   * Galerię dociągamy osobnym zapytaniem, bo profil to jedna firma, więc nie
   * grozi tu zapytanie na wiersz listy. Identyfikator firmy zostaje w tej
   * funkcji: profil jest publiczny, a identyfikator wewnętrzny nie ma po co
   * jechać do przeglądarki.
   */
  const sale = await pobierzSaleLokalu(widz, wiersz.id);
  const pakietyMenu = await pobierzPakietyMenu(widz, wiersz.id);
  const wszystkie = await pobierzZdjeciaFirmy(widz, wiersz.id);
  const galeria = wszystkie.slice(1).flatMap((z) => {
    const adres = adresZdjecia(z.sciezka);
    return adres ? [adres] : [];
  });

  /*
   * Kontakt z pozyskania, z którego firma powstała. Firma nie ma własnych
   * pól na adres, telefon i stronę, a pozyskanie przechowuje je osobno,
   * zanim import skleił je z opisem. Najnowsze opublikowane, bo z jednej
   * firmy mogło wyjść kilka ogłoszeń.
   */
  const [zrodlo] = await db
    .select({
      opisFirmy: pozyskania.opisFirmy,
      adres: pozyskania.adres,
      telefon: pozyskania.telefon,
      email: pozyskania.email,
      www: pozyskania.www,
      zrodloUrl: pozyskania.zrodloUrl,
    })
    .from(pozyskania)
    .where(and(eq(pozyskania.companyId, wiersz.id), isNotNull(pozyskania.opublikowanoO)))
    .orderBy(desc(pozyskania.opublikowanoO))
    .limit(1);

  if (!zrodlo) return doFirmy(wiersz, galeria, null, sale, pakietyMenu);

  const kontakt: KontaktFirmy | null =
    zrodlo.adres || zrodlo.telefon || zrodlo.email || zrodlo.www
      ? {
          adres: zrodlo.adres,
          www: zrodlo.www,
          maTelefon: Boolean(zrodlo.telefon?.trim()),
          maEmail: Boolean(zrodlo.email?.trim()),
          zrodlo: domena(zrodlo.zrodloUrl),
        }
      : null;

  return {
    ...doFirmy(wiersz, galeria, kontakt, sale, pakietyMenu),
    // Kontakt stoi w bocznym panelu, więc z opisu znika jego kopia.
    opis: opisBezDopisku(wiersz.opis, zrodlo),
  };
}

/**
 * Numer telefonu albo e-mail firmy, w odpowiedzi na naciśnięcie przycisku.
 *
 * Ten sam warunek widoczności i to samo pozyskanie co w `pobierzFirmeKatalogu`,
 * żeby przycisk nie obiecywał czegoś, czego to zapytanie nie odda. `null`, gdy
 * firmy nie ma w katalogu albo nie podała tej danej.
 */
export async function pobierzDanaKontaktowa(
  widz: Widz,
  slug: string,
  dana: DanaKontaktowa,
): Promise<{ companyId: string; wartosc: string } | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzDanaKontaktowa");

  const [wiersz] = await db
    .select({
      companyId: companies.id,
      telefon: pozyskania.telefon,
      email: pozyskania.email,
    })
    .from(companies)
    .innerJoin(pozyskania, eq(pozyskania.companyId, companies.id))
    .where(and(jestWKatalogu(), eq(companies.slug, slug), isNotNull(pozyskania.opublikowanoO)))
    .orderBy(desc(pozyskania.opublikowanoO))
    .limit(1);

  const wartosc = wiersz?.[dana]?.trim();
  return wiersz && wartosc ? { companyId: wiersz.companyId, wartosc } : null;
}

export type MojaFirma = {
  slug: string;
  nazwa: string;
  status: "draft" | "active" | "visitcard" | "suspended";
  /** Czy firma jest teraz widoczna w katalogu. */
  wKatalogu: boolean;
  /** Lokal czy usługodawca. Rozstrzyga, czy panel pokazuje imprezy. */
  rodzaj: "venue" | "service" | null;
  /**
   * Co się dzieje z ostatnim zgłoszeniem tej firmy do moderacji.
   *
   * Osobne od `wKatalogu`, bo to dwa różne pytania i mają różne
   * odpowiedzi. „Czy jestem w katalogu” pyta o teraz. „Co się dzieje
   * z tym, co wysłałem” pyta o ostatnią decyzję, a firma widoczna
   * w katalogu może mieć odrzuconą poprawkę i musi o tym wiedzieć.
   */
  stanModeracji: StanWpisu;
};

/**
 * Firmy, do których należy zalogowany człowiek. Dla panelu firmy.
 *
 * Anonim nie ma firm. Członkostwo sprawdzamy po `company_members`, tak samo
 * jak kreator, a nie po `owner_user_id`: współpracownik dodany do firmy też
 * ma ją widzieć w swoim panelu.
 */
export async function pobierzMojeFirmy(widz: Widz): Promise<MojaFirma[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzMojeFirmy");

  if (widz.rodzaj === "anonim") return [];

  const wiersze = await db
    .select({
      id: companies.id,
      slug: companies.slug,
      nazwa: companies.name,
      status: companies.status,
      rodzaj: companies.kind,
      wKatalogu: sql<boolean>`${jestWKatalogu()}`,
    })
    .from(companies)
    .innerJoin(companyMembers, eq(companyMembers.companyId, companies.id))
    .where(eq(companyMembers.userId, widz.userId))
    .orderBy(asc(companies.createdAt));

  if (wiersze.length === 0) return [];

  /*
   * Stan moderacji dociągamy jednym zapytaniem po wszystkie firmy naraz,
   * a nie pytaniem na firmę. Człowiek ma ich zwykle jedną, ale pętla
   * z zapytaniem w środku jest wzorcem, który zaczyna boleć dokładnie
   * wtedy, gdy przestaje być widoczny.
   *
   * Bierzemy wszystkie zgłoszenia tych firm i wybieramy najnowsze
   * w pamięci. Zgłoszeń na firmę jest tyle, ile zmian w jej wpisie, czyli
   * garść; `distinct on` oszczędziłby kilku wierszy kosztem surowego SQL-a
   * w miejscu, w którym nikt go nie szuka.
   */
  const zgloszenia = await db
    .select({
      companyId: moderationSubmissions.subjectId,
      status: moderationSubmissions.status,
      powod: moderationSubmissions.reason,
      zgloszoneO: moderationSubmissions.createdAt,
      decyzjaO: moderationSubmissions.decidedAt,
    })
    .from(moderationSubmissions)
    .where(
      and(
        inArray(moderationSubmissions.subjectKind, ["company", "company_change"]),
        inArray(
          moderationSubmissions.subjectId,
          wiersze.map((w) => w.id),
        ),
      ),
    )
    .orderBy(desc(moderationSubmissions.createdAt));

  const najnowsze = new Map<string, (typeof zgloszenia)[number]>();
  for (const z of zgloszenia) {
    if (!najnowsze.has(z.companyId)) najnowsze.set(z.companyId, z);
  }

  return wiersze.map(({ id, ...firma }) => ({
    ...firma,
    stanModeracji: stanZeZgloszenia(najnowsze.get(id)),
  }));
}

/** Zamiana wiersza zgłoszenia na stan pokazywany właścicielowi. */
function stanZeZgloszenia(
  zgloszenie:
    | {
        status: "pending" | "approved" | "rejected";
        powod: string | null;
        zgloszoneO: Date;
        decyzjaO: Date | null;
      }
    | undefined,
): StanWpisu {
  if (!zgloszenie) return { rodzaj: "nigdy-nie-zgloszony" };
  if (zgloszenie.status === "pending") {
    return { rodzaj: "czeka", zgloszoneO: zgloszenie.zgloszoneO };
  }

  /*
   * Rozstrzygnięcie bez daty nie powstaje: pilnuje tego CHECK
   * `moderation_submissions_decyzja_ma_date` z migracji 0015. Gdyby
   * powstało inną drogą, data zgłoszenia jest tu uczciwszym zastępstwem
   * niż wyjątek wywalający cały panel właścicielowi, który nic nie zrobił
   * źle. Panel moderatora ma na to ostrzejszą reakcję, bo to jego praca.
   */
  const decyzjaO = zgloszenie.decyzjaO ?? zgloszenie.zgloszoneO;

  if (zgloszenie.status === "approved") return { rodzaj: "przyjety", decyzjaO };

  return {
    rodzaj: "odrzucony",
    decyzjaO,
    powod: zgloszenie.powod ?? "Bez podanego powodu. Napisz do nas, wyjaśnimy.",
  };
}
