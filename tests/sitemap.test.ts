/**
 * Mapa witryny.
 *
 * Reguła biznesowa: w `sitemap.xml` stoją wyłącznie profile widoczne
 * w katalogu, czyli firmy w stanie `active` z trwającym abonamentem.
 *
 * Dlaczego to nie jest kosmetyka. Slug szkicu w mapie witryny wskazuje
 * wyszukiwarkom profil, którego właściciel jeszcze nikomu nie pokazał,
 * a strona pod tym adresem i tak oddaje 404. Wyciek jest tu podwójny:
 * nazwa firmy, która nie chciała być widoczna, i mapa obiecująca strony,
 * których nie ma.
 *
 * Wymaga działającej bazy z zasiewem.
 */
import { and, eq, exists, gt, isNotNull, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { db } from "@/lib/db";
import { pobierzImprezy } from "@/lib/db/queries/imprezy";
import {
  czyProfilDoIndeksu,
  pobierzAktywneTrasyKatalogu,
  pobierzFirmeKatalogu,
  pobierzSlugiFirmDoSitemapy,
} from "@/lib/db/queries/katalog";
import { subscriptions } from "@/lib/db/schema/abonament";
import { companies } from "@/lib/db/schema/katalog";
import { venueMenuPackages } from "@/lib/db/schema/menu";
import { venueSpaces } from "@/lib/db/schema/sale";
import { lokaleZBazy, uslugodawcyZBazy } from "@/lib/katalog";
import { NiezaimplementowanaGalazUprawnien, type Widz } from "@/lib/permissions";
import { aktywneTrasyOkazji } from "@/lib/seo";
import {
  czyIndeksowacStroneLokali,
  czyIndeksowacStroneOkazji,
  czyIndeksowacStroneUslug,
} from "@/lib/strony-lokalne";
import { lokaleWg, okazjaWg, TRASY, uslugodawcyWg } from "@/lib/trasy";

const ANONIM: Widz = { rodzaj: "anonim" };
/**
 * Widz spoza typu `Widz`, czyli taki, którego gałęzi uprawnień nie ma.
 *
 * Rolę tę pełnił moderator, dopóki jego gałąź nie istniała. Powstała razem
 * z kolejką moderacji, więc wartownik musiał się zmienić. Widz zbudowany
 * rzutowaniem nie wygasa: tak właśnie wygląda wariant dopisany do typu
 * przez kogoś, kto zapomniał o gałęzi w zapytaniu.
 */
const WIDZ_BEZ_GALEZI = {
  rodzaj: "ksiegowy",
  userId: "99999999-9999-4999-8999-999999999999",
} as unknown as Widz;

const MODERATOR: Widz = { rodzaj: "moderator", userId: "11111111-1111-4111-8111-111111111111" };

/** Firma widoczna w katalogu: instancja pozytywna dla testów negatywnych. */
async function firmaWKatalogu(): Promise<string> {
  const [wiersz] = await db
    .select({ slug: companies.slug })
    .from(companies)
    .where(
      and(
        eq(companies.status, "active"),
        // Bez ceny i pojemności profil wypada z mapy (patrz test niżej).
        isNotNull(companies.priceFrom),
        exists(
          db
            .select({ jeden: sql`1` })
            .from(subscriptions)
            .where(
              and(
                eq(subscriptions.companyId, companies.id),
                eq(subscriptions.status, "active"),
                gt(subscriptions.expiresAt, sql`now()`),
              ),
            ),
        ),
      ),
    )
    .orderBy(companies.slug)
    .limit(1);

  if (!wiersz) throw new Error("Zasiew nie ma firmy w katalogu, a na niej stoi ten plik.");
  return wiersz.slug;
}

/** Firma w podanym stanie, czyli taka, której w mapie witryny być nie może. */
async function firmaWStanie(stan: "draft" | "suspended" | "visitcard"): Promise<string> {
  const [wiersz] = await db
    .select({ slug: companies.slug })
    .from(companies)
    .where(eq(companies.status, stan))
    .limit(1);

  if (!wiersz) throw new Error(`Zasiew nie ma firmy w stanie ${stan}.`);
  return wiersz.slug;
}

describe("w mapie witryny stoją tylko profile widoczne w katalogu", () => {
  it("firma z katalogu jest, szkic, zawieszona i wizytówka nie", async () => {
    const slugi = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => w.slug);

    expect(slugi).toContain(await firmaWKatalogu());
    expect(slugi).not.toContain(await firmaWStanie("draft"));
    expect(slugi).not.toContain(await firmaWStanie("suspended"));
    expect(slugi).not.toContain(await firmaWStanie("visitcard"));
  });

  it("firma w stanie active bez trwającego abonamentu też nie wchodzi", async () => {
    /*
     * Osobny przypadek, bo warunek widoczności ma dwa człony i sam status
     * nie wystarcza. Zasiew ma firmy `active`, którym abonament wygasł.
     */
    const [bezAbonamentu] = await db
      .select({ slug: companies.slug })
      .from(companies)
      .where(
        and(
          eq(companies.status, "active"),
          sql`not exists (
            select 1 from ${subscriptions}
            where ${subscriptions.companyId} = ${companies.id}
              and ${subscriptions.status} = 'active'
              and ${subscriptions.expiresAt} > now())`,
        ),
      )
      .limit(1);

    expect(bezAbonamentu).toBeDefined();
    if (!bezAbonamentu) return;

    const slugi = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => w.slug);
    expect(slugi).not.toContain(bezAbonamentu.slug);
  });

  it("zapytanie odmawia widzowi, którego gałąź uprawnień nie istnieje", async () => {
    await expect(pobierzSlugiFirmDoSitemapy(WIDZ_BEZ_GALEZI)).rejects.toBeInstanceOf(
      NiezaimplementowanaGalazUprawnien,
    );
  });

  it("moderator dostaje mapę witryny jak każdy inny widz", () => {
    // Mapa witryny jest publiczna: rola nie zmienia tego, co w niej stoi.
    return expect(pobierzSlugiFirmDoSitemapy(MODERATOR)).resolves.toBeInstanceOf(Array);
  });

  it("każdy profil pojawia się raz, nawet przy kilku kategoriach", async () => {
    const slugi = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => w.slug);

    expect(slugi).toHaveLength(new Set(slugi).size);
  });
});

describe("profil bez ceny i pojemności", () => {
  it("wypada z mapy witryny i nie nadaje się do indeksu", async () => {
    const slug = await firmaWKatalogu();
    const [przed] = await db
      .select({
        id: companies.id,
        priceFrom: companies.priceFrom,
        capacityMin: companies.capacityMin,
        capacityMax: companies.capacityMax,
      })
      .from(companies)
      .where(eq(companies.slug, slug));
    if (!przed) throw new Error(`Brak firmy ${slug}`);
    const sale = await db
      .select({ jeden: sql`1` })
      .from(venueSpaces)
      .where(eq(venueSpaces.companyId, przed.id));
    const menu = await db
      .select({ jeden: sql`1` })
      .from(venueMenuPackages)
      .where(eq(venueMenuPackages.companyId, przed.id));
    // Test zmienia tylko kartę firmy, więc firma nie może mieć sal ani menu.
    expect([...sale, ...menu]).toEqual([]);

    // Instancja pozytywna: z danymi ten sam profil jest w indeksie.
    expect(await czyProfilDoIndeksu(ANONIM, slug)).toBe(true);

    try {
      await db
        .update(companies)
        .set({ priceFrom: null, capacityMin: null, capacityMax: null })
        .where(eq(companies.id, przed.id));

      expect(await czyProfilDoIndeksu(ANONIM, slug)).toBe(false);
      const slugi = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => w.slug);
      expect(slugi).not.toContain(slug);
    } finally {
      const { id, ...karta } = przed;
      await db.update(companies).set(karta).where(eq(companies.id, id));
    }
  });
});

describe("treść mapy witryny", () => {
  /**
   * Ten test sprawdzał wcześniej rzecz odwrotną: że rozdroże rejestracji
   * i obie jego drogi SĄ w mapie witryny, jako „strony wejściowe dla firm
   * i dla klientów”. Założenie okazało się nieprawdziwe. Wejściem z
   * wyszukiwarki nie był żaden z tych formularzy, tylko `/dla-firm`,
   * `/lokale` i `/okazje`, a same formularze przy zapytaniu o samą markę
   * wychodziły w wynikach nad stroną główną, bo mapa witryny zgłaszała je
   * do indeksu na równi z nią.
   *
   * Od tej zmiany mają w metadanych `index: false`, więc adres w mapie
   * witryny byłby dokładnie tą sprzecznością, przed którą ostrzega komentarz
   * przy logowaniu w `app/sitemap.ts`.
   */
  it("nie zgłasza do indeksu formularzy kont", async () => {
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    expect(sciezki).not.toContain(TRASY.rejestracja);
    expect(sciezki).not.toContain(TRASY.rejestracjaKlienta);
    expect(sciezki).not.toContain(TRASY.rejestracjaFirmy);
    expect(sciezki).not.toContain(TRASY.logowanie);
  });

  it("zgłasza strony, które mają przyprowadzać ludzi z wyszukiwarki", async () => {
    /*
     * Para dla testu powyżej. Bez niej „formularzy nie ma w mapie”
     * i „mapa jest pusta” dają ten sam zielony wynik, a usunięcie czegoś
     * za dużo z listy ścieżek przeszłoby niezauważone.
     *
     * `/o-nas` jest tu z osobnego powodu: to strona definiująca podmiot
     * przy nazwie, która w polszczyźnie jest przysłówkiem, więc jej brak
     * w mapie witryny kasowałby sens jej istnienia.
     */
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    expect(sciezki).toContain(TRASY.glowna);
    expect(sciezki).toContain(TRASY.dlaFirm);
    expect(sciezki).toContain(TRASY.lokale);
    expect(sciezki).toContain(TRASY.oNas);
  });

  it("nie zawiera stron wymagających sesji ani tokenu z maila", async () => {
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    // Te same ścieżki, których zabrania app/robots.ts. Dwa miejsca, jedna
    // decyzja: mapa witryny nie ma zapraszać tam, gdzie robots.txt zabrania.
    for (const zakazana of ["/moje", "/panel", "/wiadomosci", "/weryfikacja", "/nowe-haslo"]) {
      expect(sciezki.filter((s) => s.startsWith(zakazana))).toEqual([]);
    }
  });

  it("nie zawiera cennika, dopóki płatności są wyłączone", async () => {
    // Cennik oddaje 404 w trybie darmowym. Adres w mapie witryny prowadziłby
    // wyszukiwarki prosto na nieistniejącą stronę.
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    expect(sciezki).not.toContain(TRASY.cennik);
  });

  it("profile firm w mapie to te same, które zwraca zapytanie", async () => {
    const zZapytania = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => `/f/${w.slug}`);
    const zMapy = (await sitemap())
      .map((w) => new URL(w.url).pathname)
      .filter((s) => s.startsWith("/f/"));

    expect(zMapy.sort()).toEqual(zZapytania.sort());
  });

  it("strony miast w mapie to dokładnie te, które wolno zaindeksować", async () => {
    /*
     * Strona poniżej progu ma `noindex`, więc jej adres w mapie byłby
     * sprzecznością. Trasy bierzemy z zasiewu i pytamy o każdą osobno.
     */
    const [trasy, lokale, uslugodawcy, imprezy] = await Promise.all([
      pobierzAktywneTrasyKatalogu(ANONIM),
      lokaleZBazy(ANONIM),
      uslugodawcyZBazy(ANONIM),
      pobierzImprezy(ANONIM, { okazja: null, miejscowosc: null, od: null, do: null }),
    ]);
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    const katalog = trasy.map((t) => ({
      sciezka:
        t.rodzaj === "service"
          ? uslugodawcyWg(t.kategoria, t.miejscowosc)
          : lokaleWg(t.kategoria, t.miejscowosc),
      wolno:
        t.rodzaj === "service"
          ? czyIndeksowacStroneUslug(t.kategoria, t.miejscowosc, uslugodawcy)
          : czyIndeksowacStroneLokali(t.kategoria, t.miejscowosc, lokale),
    }));
    const okazje = aktywneTrasyOkazji(trasy).map((t) => ({
      sciezka: okazjaWg(t.okazja, t.miejscowosc),
      wolno: czyIndeksowacStroneOkazji(t.okazja, t.miejscowosc, lokale, imprezy),
    }));

    // Zasiew musi mieć strony poniżej progu, inaczej nic tu nie sprawdzamy.
    expect(katalog.some((t) => !t.wolno)).toBe(true);
    expect(okazje.some((t) => !t.wolno)).toBe(true);
    // I strony powyżej progu, inaczej „pusta mapa” dałaby ten sam wynik.
    expect(katalog.some((t) => t.wolno)).toBe(true);

    for (const { sciezka, wolno } of [...katalog, ...okazje]) {
      expect([sciezka, sciezki.includes(sciezka)]).toEqual([sciezka, wolno]);
    }
  });

  it("nie zawiera logowania", async () => {
    /*
     * Logowanie ma w metadanych `index: false` (lib/metadane.ts), bo ekran
     * bez treści dla niezalogowanego nie wnosi do indeksu nic. Adres w mapie
     * witryny przy znaczniku `noindex` na stronie to sprzeczność: Search
     * Console zgłasza ją jako błąd pokrycia, a nie jako podpowiedź.
     */
    const sciezki = (await sitemap()).map((w) => new URL(w.url).pathname);

    expect(sciezki).not.toContain(TRASY.logowanie);
  });

  it("każdy profil z mapy otwiera się, a nie oddaje 404", async () => {
    /*
     * TO JEST TEST NA BŁĄD, KTÓRY STAŁ NA PRODUKCJI.
     *
     * Oba profile zgłoszone w `sitemap.xml` zwracały 404. Warunek widoczności
     * w katalogu ma bowiem dwa źródła, nie jedno: jawne `where` z
     * `jestWKatalogu()` oraz **ciche złączenia wewnętrzne** w
     * `pobierzFirmeKatalogu`, które wymagają żywej kategorii. Mapa witryny
     * czytała tylko to pierwsze, więc obiecywała strony, których strona
     * profilu nie była gotowa pokazać.
     *
     * Dlatego ten test nie powtarza warunku zapisanego w zapytaniu, bo wtedy
     * powtórzyłby też pomyłkę. Pyta wprost: skoro adres jest w mapie witryny,
     * czy pod nim coś jest. Każdy kolejny cichy warunek dorzucony do strony
     * profilu wywali ten test i to jest poprawny wynik.
     */
    const slugi = (await pobierzSlugiFirmDoSitemapy(ANONIM)).map((w) => w.slug);
    expect(slugi.length).toBeGreaterThan(0);

    const puste: string[] = [];
    for (const slug of slugi) {
      if ((await pobierzFirmeKatalogu(ANONIM, slug)) === null) puste.push(slug);
    }

    expect(puste).toEqual([]);
  });

  it("każdy adres jest poprawnym adresem bezwzględnym", async () => {
    for (const wpis of await sitemap()) {
      expect(() => new URL(wpis.url)).not.toThrow();
      expect(wpis.url.startsWith("http")).toBe(true);
    }
  });
});
