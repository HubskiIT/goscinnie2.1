/**
 * Pozyskania: wpis z ogłoszenia trafia od razu do katalogu jako gotowa
 * oferta, a firma może go z linku usunąć w każdej chwili.
 *
 * Bariery i test padający po zdjęciu każdej z osobna:
 *
 *   A. publikacja tylko ze stanu `nowe`
 *      → „druga publikacja nie zakłada drugiej firmy”
 *   B. mail oznaczamy tylko przy wpisie opublikowanym
 *      → „mail przed publikacją się nie zapisuje”
 *   C. `mozeModerowac` na wejściu funkcji panelu
 *      → „klient i firma nie widzą listy ani nie publikują”
 *        oraz „klient nie dokończy przerwanej publikacji”
 *   D. link działa tylko dla wpisów opublikowanych i usuniętych
 *      → „link do nieopublikowanego wpisu nic nie pokazuje”
 *   E. unikalność adresu ogłoszenia w bazie
 *      → „to samo ogłoszenie drugi raz nie wchodzi”
 *   F. publikacja wymaga planu „start” dla kategorii
 *      → „kategoria bez planu odmawia i nie zakłada firmy”
 *   G. usunięcie zawiesza profil, ale tylko dopóki należy do moderatora
 *      → „prośba o usunięcie zdejmuje profil z katalogu”
 *        oraz „przejętego profilu stary link nie zawiesi”
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzFirmeKatalogu } from "@/lib/db/queries/katalog";
import {
  opublikujPozyskanie,
  pobierzPozyskania,
  pobierzWpisDlaFirmy,
  utworzPozyskanie,
  zglosUsuniecieWpisu,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { categories, companies, companyMembers } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { users } from "@/lib/db/schema/tozsamosc";
import type { Widz } from "@/lib/permissions";
import { type DaneNowegoPozyskania, daneNowegoPozyskania } from "@/lib/validators/pozyskania";

const ANONIM: Widz = { rodzaj: "anonim" };

const TOKEN_NOWE = "zasiew-pozyskanie-nowe-000000000000000000";
const TOKEN_DJ = "zasiew-pozyskanie-dj-0000000000000000000000";
const TOKEN_WSTRZYMANE = "zasiew-pozyskanie-wstrzymane-0000000000000";

async function moderator(): Promise<Widz> {
  const [konto] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "moderator"))
    .limit(1);
  if (!konto) throw new Error("Zasiew nie ma konta moderatora.");
  return { rodzaj: "moderator", userId: konto.id };
}

async function klient(): Promise<Widz> {
  const [konto] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "client"))
    .limit(1);
  if (!konto) throw new Error("Zasiew nie ma konta klienta.");
  return { rodzaj: "klient", userId: konto.id };
}

async function wlascicielFirmy(): Promise<Widz> {
  const [czlonek] = await db
    .select({ userId: companyMembers.userId, companyId: companyMembers.companyId })
    .from(companyMembers)
    .limit(1);
  if (!czlonek) throw new Error("Zasiew nie ma członka firmy.");
  return { rodzaj: "firma", userId: czlonek.userId, companyId: czlonek.companyId, abonament: true };
}

async function pozyskaniePoTokenie(token: string) {
  const [wiersz] = await db.select().from(pozyskania).where(eq(pozyskania.token, token)).limit(1);
  if (!wiersz) throw new Error(`Brak pozyskania ${token}.`);
  return wiersz;
}

async function idMiasta(slug: string): Promise<string> {
  const [m] = await db.select({ id: cities.id }).from(cities).where(eq(cities.slug, slug)).limit(1);
  if (!m) throw new Error(`Zasiew nie ma miasta ${slug}.`);
  return m.id;
}

function za(dni: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dni);
  return d.toISOString().slice(0, 10);
}

const BEZ_IMPREZY = {
  okazja: "",
  imprezaNazwa: "",
  imprezaData: "",
  imprezaGodzinaOd: "",
  imprezaOpis: "",
  imprezaCena: "",
};

async function noweDane(
  nadpisz: Partial<Record<string, unknown>> = {},
): Promise<DaneNowegoPozyskania> {
  return daneNowegoPozyskania.parse({
    zrodloUrl: `https://przyklad.pl/test/${crypto.randomUUID()}`,
    nazwaFirmy: `Sala Testowa ${crypto.randomUUID().slice(0, 8)}`,
    kategoria: "sala-weselna",
    cityId: await idMiasta("krakow"),
    adres: "ul. Testowa 5, Kraków",
    email: "Sala@Przyklad.pl",
    telefon: "600 700 800",
    opisFirmy: "Sala dla stu osób z własną kuchnią i parkingiem dla gości.",
    okazja: "urodziny",
    imprezaNazwa: "Wieczór testowy",
    imprezaData: za(40),
    imprezaGodzinaOd: "20:00",
    imprezaGodzinaDo: "",
    imprezaCena: "120",
    imprezaOpis: "Kolacja, muzyka na żywo i tort o północy dla wszystkich gości.",
    zdjecia: "",
    ...nadpisz,
  });
}

/** Dodaje i publikuje pozyskanie. Zwraca jego id, token i firmę. */
async function opublikowane(nadpisz: Partial<Record<string, unknown>> = {}) {
  const mod = await moderator();
  const dodane = await utworzPozyskanie(mod, await noweDane(nadpisz));
  if (!dodane.ok) throw new Error(dodane.powod);
  const publikacja = await opublikujPozyskanie(mod, dodane.dane.id);
  if (!publikacja.ok) throw new Error(publikacja.powod);
  return { ...dodane.dane, ...publikacja.dane };
}

describe("C. panel pozyskań jest tylko dla moderatora", () => {
  it("moderator widzi listę z zasiewu", async () => {
    const wynik = await pobierzPozyskania(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.map((p) => p.token)).toEqual(
      expect.arrayContaining([TOKEN_NOWE, TOKEN_DJ, TOKEN_WSTRZYMANE]),
    );
  });

  it.each([
    ["anonim", async () => ANONIM],
    ["klient", klient],
    ["firma", wlascicielFirmy],
  ])("%s nie widzi listy, nie dodaje i nie publikuje", async (_n, zbuduj) => {
    const widz = await zbuduj();
    const nowe = await pozyskaniePoTokenie(TOKEN_NOWE);

    expect((await pobierzPozyskania(widz)).ok).toBe(false);
    expect((await utworzPozyskanie(widz, await noweDane())).ok).toBe(false);
    expect(await opublikujPozyskanie(widz, nowe.id)).toEqual({ ok: false, powod: "brak-dostepu" });
    expect((await pozyskaniePoTokenie(TOKEN_NOWE)).status).toBe("nowe");
  });

  it("klient nie dokończy przerwanej publikacji, choć firma już powstała", async () => {
    /*
     * Izoluje kontrolę na wejściu `opublikujPozyskanie`. Przy pierwszej
     * publikacji odmówiłoby też `utworzOgloszenieModeratora` w środku.
     * Tu firma już istnieje (publikacja przerwana po firmie), impreza nie
     * jest potrzebna, więc między klientem a stanem „opublikowane” stoi
     * wyłącznie kontrola na wejściu.
     */
    const mod = await moderator();
    const dodane = await utworzPozyskanie(mod, await noweDane(BEZ_IMPREZY));
    if (!dodane.ok) throw new Error(dodane.powod);
    const [jakasFirma] = await db.select({ id: companies.id }).from(companies).limit(1);
    if (!jakasFirma) throw new Error("Zasiew nie ma firm.");
    await db
      .update(pozyskania)
      .set({ companyId: jakasFirma.id })
      .where(eq(pozyskania.id, dodane.dane.id));

    expect(await opublikujPozyskanie(await klient(), dodane.dane.id)).toEqual({
      ok: false,
      powod: "brak-dostepu",
    });
    expect((await pozyskaniePoTokenie(dodane.dane.token)).status).toBe("nowe");
  });
});

describe("publikacja daje gotową ofertę w katalogu", () => {
  it("firma jest w katalogu, impreza ma cenę, opis ma kontakt i źródło", async () => {
    const wynik = await opublikowane();

    const wKatalogu = await pobierzFirmeKatalogu(ANONIM, wynik.slugFirmy);
    expect(wKatalogu).not.toBeNull();

    const [firma] = await db
      .select({ opis: companies.description, status: companies.status })
      .from(companies)
      .where(eq(companies.id, wynik.companyId));
    expect(firma?.status).toBe("active");
    expect(firma?.opis).toContain("Adres: ul. Testowa 5, Kraków");
    expect(firma?.opis).toContain("Telefon: 600 700 800");
    expect(firma?.opis).toContain("na podstawie ogłoszenia w serwisie przyklad.pl");

    const [impreza] = await db
      .select({ cena: events.ticketPrice, koniec: events.endsAt })
      .from(events)
      .where(eq(events.slug, wynik.slugImprezy ?? ""));
    expect(impreza).toEqual({ cena: 12000, koniec: null });

    expect((await pozyskaniePoTokenie(wynik.token)).status).toBe("opublikowane");
  });

  it("usługodawca wchodzi bez imprezy, bo imprezę organizuje tylko lokal", async () => {
    const dj = await pozyskaniePoTokenie(TOKEN_DJ);
    const wynik = await opublikujPozyskanie(await moderator(), dj.id);
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.imprezaPominieta).toBe(true);
    expect(wynik.dane.slugImprezy).toBeNull();
    expect((await pobierzFirmeKatalogu(ANONIM, wynik.dane.slugFirmy))?.nazwa).toBe("DJ Marek");
  });

  it("A. druga publikacja nie zakłada drugiej firmy", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const p = await pozyskaniePoTokenie(wynik.token);

    expect(await opublikujPozyskanie(await moderator(), p.id)).toEqual({
      ok: false,
      powod: "zly-stan",
    });
    const firmy = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.name, p.nazwaFirmy));
    expect(firmy).toHaveLength(1);
  });

  it("F. kategoria bez planu „start” odmawia i nie zakłada firmy", async () => {
    const mod = await moderator();
    const [kat] = await db
      .insert(categories)
      .values({ slug: "test-bez-planu", name: "Test bez planu" })
      .returning({ id: categories.id });
    if (!kat) throw new Error("Nie udało się dodać kategorii.");

    try {
      const dodane = await utworzPozyskanie(
        mod,
        await noweDane({
          ...BEZ_IMPREZY,
          kategoria: "test-bez-planu",
          nazwaFirmy: "Firma Bez Planu",
        }),
      );
      if (!dodane.ok) throw new Error(dodane.powod);

      expect(await opublikujPozyskanie(mod, dodane.dane.id)).toEqual({
        ok: false,
        powod: "brak-planu",
      });
      const firmy = await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.name, "Firma Bez Planu"));
      expect(firmy).toEqual([]);
    } finally {
      // Kategoria bez planu łamie niezmiennik z tests/slowniki.test.ts.
      await db.delete(categories).where(eq(categories.id, kat.id));
    }
  });
});

describe("B. mail idzie dopiero o wpisie, który już jest", () => {
  it("mail przed publikacją się nie zapisuje", async () => {
    const nowe = await pozyskaniePoTokenie(TOKEN_NOWE);
    expect(await zmienStanPozyskania(await moderator(), nowe.id, "oznacz-wyslane")).toEqual({
      ok: false,
      powod: "zly-stan",
    });
    expect((await pozyskaniePoTokenie(TOKEN_NOWE)).wyslanoO).toBeNull();
  });

  it("mail po publikacji zapisuje się raz", async () => {
    const mod = await moderator();
    const wynik = await opublikowane(BEZ_IMPREZY);
    const p = await pozyskaniePoTokenie(wynik.token);

    expect((await zmienStanPozyskania(mod, p.id, "oznacz-wyslane")).ok).toBe(true);
    expect((await pozyskaniePoTokenie(wynik.token)).wyslanoO).not.toBeNull();
    expect((await zmienStanPozyskania(mod, p.id, "oznacz-wyslane")).ok).toBe(false);
  });
});

describe("D. link dla firmy", () => {
  it("link do nieopublikowanego wpisu nic nie pokazuje", async () => {
    expect(await pobierzWpisDlaFirmy(ANONIM, TOKEN_NOWE)).toBeNull();
    expect(await pobierzWpisDlaFirmy(ANONIM, TOKEN_WSTRZYMANE)).toBeNull();
    expect(await pobierzWpisDlaFirmy(ANONIM, "x".repeat(43))).toBeNull();
  });

  it("link do opublikowanego wpisu pokazuje profil i pozwala usunąć", async () => {
    const wynik = await opublikowane();
    const wpis = await pobierzWpisDlaFirmy(ANONIM, wynik.token);
    expect(wpis?.slugFirmy).toBe(wynik.slugFirmy);
    expect(wpis?.slugImprezy).toBe(wynik.slugImprezy);
    expect(wpis?.moznaUsunac).toBe(true);
    expect(wpis).not.toHaveProperty("email");
  });
});

describe("G. usunięcie na prośbę firmy", () => {
  it("prośba o usunięcie zdejmuje profil z katalogu od razu", async () => {
    const wynik = await opublikowane();
    expect(await pobierzFirmeKatalogu(ANONIM, wynik.slugFirmy)).not.toBeNull();

    const prosba = await zglosUsuniecieWpisu(ANONIM, wynik.token, "Nie chcemy wpisu.");
    expect(prosba).toEqual({ ok: true, dane: { status: "usuniete" } });

    expect(await pobierzFirmeKatalogu(ANONIM, wynik.slugFirmy)).toBeNull();
    const po = await pozyskaniePoTokenie(wynik.token);
    expect(po.uwagiFirmy).toBe("Nie chcemy wpisu.");
    expect(po.usunietoO).not.toBeNull();

    // Podwójne kliknięcie nie jest błędem.
    expect((await zglosUsuniecieWpisu(ANONIM, wynik.token, null)).ok).toBe(true);
    expect((await pobierzWpisDlaFirmy(ANONIM, wynik.token))?.moznaUsunac).toBe(false);
  });

  it("przejętego profilu stary link nie zawiesi", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const nowyWlasciciel = await wlascicielFirmy();
    await db
      .update(companies)
      .set({ ownerUserId: nowyWlasciciel.rodzaj === "firma" ? nowyWlasciciel.userId : "" })
      .where(eq(companies.id, wynik.companyId));

    await zglosUsuniecieWpisu(ANONIM, wynik.token, null);

    const [firma] = await db
      .select({ status: companies.status })
      .from(companies)
      .where(eq(companies.id, wynik.companyId));
    expect(firma?.status).toBe("active");
  });

  it("nieopublikowanego wpisu nie da się usunąć z linku", async () => {
    expect(await zglosUsuniecieWpisu(ANONIM, TOKEN_NOWE, null)).toEqual({
      ok: false,
      powod: "zly-stan",
    });
    expect((await pozyskaniePoTokenie(TOKEN_NOWE)).status).toBe("nowe");
  });
});

describe("E. jedno ogłoszenie, jedno pozyskanie", () => {
  it("to samo ogłoszenie drugi raz nie wchodzi", async () => {
    const mod = await moderator();
    const dane = await noweDane();
    expect((await utworzPozyskanie(mod, dane)).ok).toBe(true);
    expect(await utworzPozyskanie(mod, dane)).toEqual({ ok: false, powod: "duplikat" });
  });
});

describe("wstrzymanie", () => {
  it("wstrzymany wpis wraca do publikacji po przywróceniu", async () => {
    const mod = await moderator();
    const p = await pozyskaniePoTokenie(TOKEN_WSTRZYMANE);
    expect(await opublikujPozyskanie(mod, p.id)).toEqual({ ok: false, powod: "zly-stan" });
    expect(await zmienStanPozyskania(mod, p.id, "przywroc")).toEqual({
      ok: true,
      dane: { status: "nowe" },
    });
  });
});

describe("walidacja wejścia", () => {
  it("impreza jest cała albo wcale", () => {
    const wynik = daneNowegoPozyskania.safeParse({
      zrodloUrl: "https://przyklad.pl/a",
      nazwaFirmy: "Sala",
      kategoria: "sala-weselna",
      cityId: crypto.randomUUID(),
      opisFirmy: "Sala dla stu osób z własną kuchnią.",
      imprezaNazwa: "Bal",
      zdjecia: [],
    });
    expect(wynik.success).toBe(false);
  });

  it("zdjęcia tylko z https", () => {
    const wynik = daneNowegoPozyskania.safeParse({
      zrodloUrl: "https://przyklad.pl/b",
      nazwaFirmy: "Sala",
      kategoria: "sala-weselna",
      cityId: crypto.randomUUID(),
      opisFirmy: "Sala dla stu osób z własną kuchnią.",
      zdjecia: "http://przyklad.pl/a.jpg",
    });
    expect(wynik.success).toBe(false);
  });
});
