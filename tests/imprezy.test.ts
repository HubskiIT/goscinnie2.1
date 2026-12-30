/**
 * Imprezy: kto je dodaje i kto je widzi.
 *
 * Reguły biznesowe tego pliku:
 *
 *   1. Imprezę dodaje wyłącznie lokal. Usługodawca nie ma gdzie jej
 *      zorganizować, a klucz obcy tego nie pilnuje, bo wskazuje na
 *      `companies`, gdzie leżą jedni i drudzy.
 *   2. Impreza jest widoczna dopiero po akceptacji moderacji.
 *   3. Impreza znika z zapowiedzi po swojej dacie, ale zostaje pod
 *      swoim adresem.
 *
 * Trzy bariery, trzy osobne przypadki padające po zdjęciu wyłącznie
 * jednej z nich. Zasiew jest ustawiony tak, żeby każda dała się sprawdzić
 * osobno: wszystkie imprezy stoją przy tej samej firmie, która jest
 * aktywna, ma abonament i zgodę moderacji, więc o wyniku nie może
 * rozstrzygnąć nic poza badaną regułą.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:up && pnpm db:reset.
 */
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  pobierzImpreze,
  pobierzImprezy,
  pobierzImprezyLokalu,
  utworzImpreze,
} from "@/lib/db/queries/imprezy";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const BEZ_FILTROW = { okazja: null, miejscowosc: null, od: null, do: null };

/** Imprezy założone przez ten plik. Po nich sprzątamy. */
const UTWORZONE: string[] = [];

afterAll(async () => {
  if (UTWORZONE.length > 0) {
    await db
      .delete(moderationSubmissions)
      .where(
        and(
          eq(moderationSubmissions.subjectKind, "event"),
          inArray(moderationSubmissions.subjectId, UTWORZONE),
        ),
      );
    await db.delete(events).where(inArray(events.id, UTWORZONE));
  }
});

/** Widz działający w imieniu firmy o podanym slugu. */
async function widzFirmy(slug: string): Promise<Widz & { rodzaj: "firma" }> {
  const [wiersz] = await db
    .select({ companyId: companies.id, userId: companyMembers.userId })
    .from(companies)
    .innerJoin(companyMembers, eq(companyMembers.companyId, companies.id))
    .where(eq(companies.slug, slug))
    .limit(1);

  if (!wiersz) throw new Error(`Zasiew nie ma firmy ${slug} z członkiem.`);

  return {
    rodzaj: "firma",
    userId: wiersz.userId,
    companyId: wiersz.companyId,
    abonament: true,
  };
}

async function firmaORodzaju(rodzaj: "venue" | "service"): Promise<string> {
  const [wiersz] = await db
    .select({ slug: companies.slug })
    .from(companies)
    .innerJoin(companyMembers, eq(companyMembers.companyId, companies.id))
    .where(eq(companies.kind, rodzaj))
    .limit(1);

  if (!wiersz) throw new Error(`Zasiew nie ma firmy rodzaju ${rodzaj} z członkiem.`);
  return wiersz.slug;
}

function nowaImpreza(nazwa: string) {
  const data = new Date();
  data.setDate(data.getDate() + 45);

  return {
    nazwa,
    okazja: "urodziny",
    innaOkazja: null,
    data: data.toISOString().slice(0, 10),
    godzinaOd: "20:00",
    godzinaDo: "23:00",
    cenaBiletu: 9000,
    opis: "Opis imprezy założonej przez test integracyjny, wystarczająco długi.",
    dlaDoroslych: false,
  };
}

describe("tylko lokal dodaje imprezę", () => {
  it("lokal dodaje i dostaje adres", async () => {
    /*
     * Instancja pozytywna przed negatywną. Bez niej funkcja odmawiająca
     * wszystkim przeszłaby przypadek usługodawcy niżej.
     */
    const widz = await widzFirmy(await firmaORodzaju("venue"));
    const wynik = await utworzImpreze(widz, widz.companyId, nowaImpreza("Test: lokal dodaje"));

    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    UTWORZONE.push(wynik.dane.id);
    expect(wynik.dane.slug.length).toBeGreaterThan(0);
  });

  it("lokal zapisuje menu razem z imprezą", async () => {
    const widz = await widzFirmy(await firmaORodzaju("venue"));
    const wynik = await utworzImpreze(widz, widz.companyId, {
      ...nowaImpreza("Test: impreza z menu"),
      menu: "Desery\nPanna cotta",
    });

    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    UTWORZONE.push(wynik.dane.id);
    const [zapisana] = await db
      .select({ menu: events.menu })
      .from(events)
      .where(eq(events.id, wynik.dane.id));
    expect(zapisana?.menu).toBe("Desery\nPanna cotta");
  });

  it("usługodawca dostaje odmowę i nie powstaje żaden wiersz", async () => {
    const widz = await widzFirmy(await firmaORodzaju("service"));
    const przed = await db.select({ id: events.id }).from(events);

    const wynik = await utworzImpreze(
      widz,
      widz.companyId,
      nowaImpreza("Test: usługodawca nie dodaje"),
    );

    expect(wynik.ok).toBe(false);
    if (wynik.ok) return;
    expect(wynik.powod).toBe("nie-lokal");

    const po = await db.select({ id: events.id }).from(events);
    expect(po).toHaveLength(przed.length);
  });

  it("obcy nie dopisze imprezy do cudzego lokalu", async () => {
    // Odmowa ta sama co dla nieistniejącej firmy: inaczej sama treść
    // odpowiedzi zdradzałaby, czym jest firma pod tym identyfikatorem.
    const obcy = await widzFirmy(await firmaORodzaju("service"));
    const cudzyLokal = await widzFirmy(await firmaORodzaju("venue"));

    const wynik = await utworzImpreze(obcy, cudzyLokal.companyId, nowaImpreza("Test: cudza sala"));

    expect(wynik.ok).toBe(false);
    if (wynik.ok) return;
    expect(wynik.powod).toBe("brak-dostepu");
  });

  it("anonim niczego nie dodaje", async () => {
    const lokal = await widzFirmy(await firmaORodzaju("venue"));
    const wynik = await utworzImpreze(ANONIM, lokal.companyId, nowaImpreza("Test: anonim"));

    expect(wynik.ok).toBe(false);
  });

  it("odrzuca okazje prywatne takie jak stypa lub wesele w sekcji imprez", async () => {
    const widz = await widzFirmy(await firmaORodzaju("venue"));
    const przed = await db.select({ id: events.id }).from(events);

    for (const zakazana of ["stypa", "wesele", "komunia", "chrzciny"]) {
      const wynik = await utworzImpreze(widz, widz.companyId, {
        ...nowaImpreza(`Test: ${zakazana}`),
        okazja: zakazana,
      });
      expect(wynik).toEqual({ ok: false, powod: "nieznana-okazja" });
    }

    const po = await db.select({ id: events.id }).from(events);
    expect(po).toHaveLength(przed.length);
  });
});

describe("widoczność zapowiedzi", () => {
  it("zaakceptowana impreza jest w zapowiedziach", async () => {
    const zapowiedzi = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    const slugi = zapowiedzi.map((i) => i.slug);

    expect(slugi).toContain("zasiew-impreza-widoczna");
  });

  it("oczekująca na akceptację nie jest w zapowiedziach ani pod adresem", async () => {
    const zapowiedzi = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    expect(zapowiedzi.map((i) => i.slug)).not.toContain("zasiew-impreza-oczekujaca");

    expect(await pobierzImpreze(ANONIM, "zasiew-impreza-oczekujaca")).toBeNull();
  });

  it("nowo dodana impreza jest niewidoczna, dopóki nikt jej nie przyjmie", async () => {
    /*
     * Najważniejszy przypadek tego bloku: stan domyślny ma być
     * niewidoczny. Gdyby widoczność była domyślna, luka pokazałaby się
     * dopiero przy pierwszym wpisie, którego nikt nie chciał publikować.
     */
    const widz = await widzFirmy(await firmaORodzaju("venue"));
    const wynik = await utworzImpreze(widz, widz.companyId, nowaImpreza("Test: świeża"));

    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    UTWORZONE.push(wynik.dane.id);

    expect(await pobierzImpreze(ANONIM, wynik.dane.slug)).toBeNull();
  });

  it("impreza po dacie znika z zapowiedzi, ale zostaje pod swoim adresem", async () => {
    /*
     * Dwie rzeczy naraz i obie trzeba sprawdzić. Zapowiedź dotyczy
     * przyszłości, więc wczorajsza impreza nie ma czego zapowiadać.
     * Adres zostaje, bo link z zaproszenia albo z mediów ma prowadzić
     * do opisu, a nie do 404.
     */
    const zapowiedzi = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    expect(zapowiedzi.map((i) => i.slug)).not.toContain("zasiew-impreza-po-dacie");

    const pojedyncza = await pobierzImpreze(ANONIM, "zasiew-impreza-po-dacie");
    expect(pojedyncza).not.toBeNull();
  });
});

describe("dane zapowiedzi", () => {
  it("impreza niesie nazwę i miejscowość swojego lokalu", async () => {
    // Impreza nie ma własnej miejscowości: dziedziczy ją z lokalu.
    // Druga kopia rozjechałaby się przy pierwszej przeprowadzce sali.
    const impreza = await pobierzImpreze(ANONIM, "zasiew-impreza-widoczna");

    expect(impreza).not.toBeNull();
    if (!impreza) return;
    expect(impreza.lokal.nazwa.length).toBeGreaterThan(0);
    expect(impreza.lokal.miejscowosc.length).toBeGreaterThan(0);
  });

  it("pusty koniec i pusta cena dojeżdżają jako brak, nie jako zero", async () => {
    /*
     * Zasiew ma imprezę bez godziny końca i bez ceny. Oba stany są
     * poprawnymi odpowiedziami: „do ostatniego gościa” i „wstęp wolny”.
     * Zwinięte do zera dałyby „do 00:00” i „0 zł”.
     */
    const [wiersz] = await db
      .select({ koniec: events.endsAt, cena: events.ticketPrice })
      .from(events)
      .where(eq(events.slug, "zasiew-impreza-oczekujaca"))
      .limit(1);

    expect(wiersz?.koniec).toBeNull();
    expect(wiersz?.cena).toBeNull();
  });

  it("filtr po okazji zawęża, a nie czyści listy", async () => {
    const wszystkie = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    const zawezone = await pobierzImprezy(ANONIM, { ...BEZ_FILTROW, okazja: "urodziny" });

    expect(wszystkie.length).toBeGreaterThan(0);
    expect(zawezone.length).toBeGreaterThan(0);
    expect(zawezone.length).toBeLessThanOrEqual(wszystkie.length);

    const nieistniejaca = await pobierzImprezy(ANONIM, { ...BEZ_FILTROW, okazja: "nie-ma" });
    expect(nieistniejaca).toHaveLength(0);
  });
});

describe("imprezy na profilu lokalu", () => {
  /** Slug lokalu, przy którym zasiew trzyma wszystkie imprezy. */
  async function slugLokaluZasiewu(): Promise<string> {
    const impreza = await pobierzImpreze(ANONIM, "zasiew-impreza-widoczna");
    if (!impreza) throw new Error("Zasiew nie ma widocznej imprezy.");
    return impreza.lokal.slug;
  }

  it("profil pokazuje zaakceptowaną, przyszłą imprezę swojego lokalu", async () => {
    // Instancja pozytywna dla trzech przypadków negatywnych niżej.
    const imprezy = await pobierzImprezyLokalu(ANONIM, await slugLokaluZasiewu());

    expect(imprezy.map((i) => i.slug)).toContain("zasiew-impreza-widoczna");
  });

  it("impreza czekająca na moderację nie wychodzi na profil tylnymi drzwiami", async () => {
    // Ten sam lokal, ta sama przyszła data co widoczna: rozstrzyga tylko moderacja.
    const imprezy = await pobierzImprezyLokalu(ANONIM, await slugLokaluZasiewu());

    expect(imprezy.map((i) => i.slug)).not.toContain("zasiew-impreza-oczekujaca");
  });

  it("impreza po dacie nie wisi na profilu jako nadchodząca", async () => {
    // Zaakceptowana i przy tym samym lokalu: rozstrzyga tylko data.
    const imprezy = await pobierzImprezyLokalu(ANONIM, await slugLokaluZasiewu());

    expect(imprezy.map((i) => i.slug)).not.toContain("zasiew-impreza-po-dacie");
  });

  it("profil innej firmy nie dostaje cudzych imprez", async () => {
    /*
     * Pilnuje powiązania z lokalem. Zapytanie, które zgubiłoby warunek
     * na slug, oddałoby każdemu profilowi wszystkie zaakceptowane imprezy
     * w katalogu, a pierwsze trzy przypadki dalej by przechodziły.
     */
    const slugLokalu = await slugLokaluZasiewu();
    const [inna] = await db
      .select({ slug: companies.slug })
      .from(companies)
      .where(eq(companies.kind, "venue"))
      .limit(50)
      .then((wiersze) => wiersze.filter((w) => w.slug !== slugLokalu));
    if (!inna) throw new Error("Zasiew nie ma drugiego lokalu.");

    const imprezy = await pobierzImprezyLokalu(ANONIM, inna.slug);

    expect(imprezy.map((i) => i.slug)).not.toContain("zasiew-impreza-widoczna");
  });
});

describe("menu imprezy", () => {
  it("strona imprezy dostaje menu z bazy, osobno od opisu", async () => {
    const impreza = await pobierzImpreze(ANONIM, "zasiew-impreza-widoczna");

    expect(impreza?.menu).toBe("Dania główne\nPieczony dorsz\n\nDesery\nSernik");
    expect(impreza?.opis).not.toContain("Pieczony dorsz");
  });
});

describe("zdjęcia lokalu przy imprezie", () => {
  /*
   * Adres zdjęcia składa się z SUPABASE_URL, którego w testach nie ma.
   * Bez niego lista byłaby pusta niezależnie od zapytania, więc test
   * niczego by nie sprawdzał.
   */
  const poprzedni = process.env.SUPABASE_URL;
  afterAll(() => {
    if (poprzedni === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = poprzedni;
  });

  it("impreza niesie żywe zdjęcia lokalu od głównego, bez zarchiwizowanych", async () => {
    process.env.SUPABASE_URL = "https://przyklad.supabase.co";

    const impreza = await pobierzImpreze(ANONIM, "zasiew-impreza-widoczna");
    expect(impreza).not.toBeNull();
    if (!impreza) return;

    // Zasiew: główne (pozycja 0), galeria (1) i zarchiwizowane z pozycją 0.
    expect(impreza.zdjecia).toHaveLength(2);
    expect(impreza.zdjecia[0]?.adres).toContain("0-zasiew-glowne.webp");
    // Różne wymiary w zasiewie, więc zamiana zdjęć albo osi wyjdzie na jaw.
    expect(impreza.zdjecia.map((z) => [z.szerokosc, z.wysokosc])).toEqual([
      [1600, 1200],
      [1600, 1067],
    ]);
    expect(impreza.zdjecia[1]?.adres).toContain("1-zasiew-galeria.webp");
    expect(impreza.zdjecia.map((z) => z.adres).join(" ")).not.toContain("zastapione");
  });

  it("kafelek zapowiedzi dostaje te same zdjęcia co strona imprezy", async () => {
    process.env.SUPABASE_URL = "https://przyklad.supabase.co";

    const zapowiedzi = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    const kafelek = zapowiedzi.find((i) => i.slug === "zasiew-impreza-widoczna");

    expect(kafelek?.zdjecia[0]?.adres).toContain("0-zasiew-glowne.webp");
  });
});

describe("cena u organizatora", () => {
  /*
   * Pusta cena znaczy dwie różne rzeczy. Od właściciela: wstęp wolny.
   * Z importu ogłoszenia, które ceny nie podało: nie wiemy. Pokazanie
   * „wstęp wolny” przy imprezie za 500 zł to nieprawda na stronie.
   *
   * Badamy zasiewową imprezę widoczną: zdejmujemy jej cenę i raz jest
   * imprezą właściciela, raz imprezą z pozyskania. Nic innego się nie zmienia.
   */
  const SLUG = "zasiew-impreza-widoczna";
  const ZRODLO = "https://przyklad.pl/test-cena-u-organizatora";
  let poprzedniaCena: number | null = null;

  afterAll(async () => {
    await db.delete(pozyskania).where(eq(pozyskania.zrodloUrl, ZRODLO));
    await db.update(events).set({ ticketPrice: poprzedniaCena }).where(eq(events.slug, SLUG));
  });

  async function bezCeny() {
    const [wiersz] = await db
      .select({ id: events.id, cena: events.ticketPrice, companyId: events.companyId })
      .from(events)
      .where(eq(events.slug, SLUG));
    if (!wiersz) throw new Error(`Brak imprezy ${SLUG} w zasiewie`);
    poprzedniaCena = wiersz.cena;
    await db.update(events).set({ ticketPrice: null }).where(eq(events.id, wiersz.id));
    return wiersz;
  }

  it("impreza właściciela bez ceny to wstęp wolny", async () => {
    await bezCeny();
    const impreza = await pobierzImpreze(ANONIM, SLUG);
    expect(impreza?.cenaBiletuGrosze).toBeNull();
    expect(impreza?.cenaUOrganizatora).toBe(false);
  });

  it("impreza z importu bez ceny ma cenę u organizatora, na każdej liście", async () => {
    const wiersz = await bezCeny();
    const [firma] = await db
      .select({ cityId: companies.cityId, owner: companies.ownerUserId })
      .from(companies)
      .where(eq(companies.id, wiersz.companyId));
    if (!firma) throw new Error("Brak firmy imprezy");

    await db.insert(pozyskania).values({
      zrodloUrl: ZRODLO,
      nazwaFirmy: "Test",
      kategoria: "restauracja",
      cityId: firma.cityId,
      dodalUserId: firma.owner,
      eventId: wiersz.id,
    });

    const impreza = await pobierzImpreze(ANONIM, SLUG);
    expect(impreza?.cenaUOrganizatora).toBe(true);

    const zapowiedzi = await pobierzImprezy(ANONIM, BEZ_FILTROW);
    expect(zapowiedzi.find((i) => i.slug === SLUG)?.cenaUOrganizatora).toBe(true);
  });

  it("impreza z importu z ceną pokazuje cenę", async () => {
    await db.update(events).set({ ticketPrice: 50000 }).where(eq(events.slug, SLUG));
    const impreza = await pobierzImpreze(ANONIM, SLUG);
    expect(impreza?.cenaBiletuGrosze).toBe(50000);
    expect(impreza?.cenaUOrganizatora).toBe(false);
  });
});
