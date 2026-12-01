/**
 * Pozyskania: wpis z cudzego ogłoszenia trafia do katalogu wyłącznie po
 * zgodzie firmy, a zgodę daje wyłącznie firma.
 *
 * Bariery pod tą regułą i test padający po zdjęciu każdej z osobna:
 *
 *   A. `opublikujPozyskanie` publikuje tylko w stanie `zgoda`
 *      → „bez zgody publikacja odmawia”
 *   B. `zapiszOdpowiedzFirmy` przyjmuje odpowiedź tylko w stanie `wyslane`
 *      → „zgoda przed wysyłką maila nie zapisuje się”
 *   C. `mozeModerowac` na wejściu funkcji panelu
 *      → „klient i firma nie widzą listy ani nie dodają”
 *   D. podgląd ukrywa odrzucone i wstrzymane
 *      → „link po odmowie nic nie pokazuje”
 *   E. unikalność adresu ogłoszenia w bazie
 *      → „to samo ogłoszenie drugi raz nie wchodzi”
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzFirmeKatalogu } from "@/lib/db/queries/katalog";
import {
  opublikujPozyskanie,
  pobierzPodgladPozyskania,
  pobierzPozyskania,
  utworzPozyskanie,
  zapiszOdpowiedzFirmy,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { users } from "@/lib/db/schema/tozsamosc";
import type { Widz } from "@/lib/permissions";
import { type DaneNowegoPozyskania, daneNowegoPozyskania } from "@/lib/validators/pozyskania";

const ANONIM: Widz = { rodzaj: "anonim" };

const TOKEN_NOWE = "zasiew-pozyskanie-nowe-000000000000000000";
const TOKEN_WYSLANE = "zasiew-pozyskanie-wyslane-0000000000000000";
const TOKEN_ZGODA = "zasiew-pozyskanie-zgoda-00000000000000000";
const TOKEN_ODMOWA = "zasiew-pozyskanie-odmowa-0000000000000000";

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
  if (!wiersz) throw new Error(`Zasiew nie ma pozyskania ${token}.`);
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

async function noweDane(
  nadpisz: Partial<Record<string, unknown>> = {},
): Promise<DaneNowegoPozyskania> {
  return daneNowegoPozyskania.parse({
    zrodloUrl: `https://przyklad.pl/test/${crypto.randomUUID()}`,
    nazwaFirmy: "Sala Testowa Pozyskań",
    kategoria: "sala-weselna",
    cityId: await idMiasta("krakow"),
    email: "Sala@Przyklad.pl",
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

describe("C. panel pozyskań jest tylko dla moderatora", () => {
  it("moderator widzi listę z zasiewu", async () => {
    const wynik = await pobierzPozyskania(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    const tokeny = wynik.dane.map((p) => p.token);
    expect(tokeny).toEqual(expect.arrayContaining([TOKEN_NOWE, TOKEN_WYSLANE, TOKEN_ZGODA]));
  });

  it.each([
    ["anonim", async () => ANONIM],
    ["klient", klient],
    ["firma", wlascicielFirmy],
  ])("%s nie widzi listy, nie dodaje i nie publikuje", async (_n, zbuduj) => {
    const widz = await zbuduj();
    const zgoda = await pozyskaniePoTokenie(TOKEN_ZGODA);

    expect((await pobierzPozyskania(widz)).ok).toBe(false);
    expect((await utworzPozyskanie(widz, await noweDane())).ok).toBe(false);
    expect(await opublikujPozyskanie(widz, zgoda.id)).toEqual({ ok: false, powod: "brak-dostepu" });
    expect((await pozyskaniePoTokenie(TOKEN_ZGODA)).status).toBe("zgoda");
  });

  it("klient nie dokończy przerwanej publikacji, choć firma już powstała", async () => {
    /*
     * Ten przypadek izoluje kontrolę na wejściu `opublikujPozyskanie`.
     * Przy pierwszej publikacji odmówiłoby też `utworzOgloszenieModeratora`
     * w środku, więc zdjęcie kontroli na wejściu nie wywaliłoby niczego.
     * Tu firma już istnieje (publikacja przerwana po firmie), impreza nie
     * jest potrzebna, a jedyne, co stoi między klientem a stanem
     * „opublikowane”, to kontrola na wejściu.
     */
    const mod = await moderator();
    const dodane = await utworzPozyskanie(
      mod,
      await noweDane({
        okazja: "",
        imprezaNazwa: "",
        imprezaData: "",
        imprezaGodzinaOd: "",
        imprezaOpis: "",
        imprezaCena: "",
      }),
    );
    if (!dodane.ok) throw new Error(dodane.powod);
    await zmienStanPozyskania(mod, dodane.dane.id, "oznacz-wyslane");
    await zapiszOdpowiedzFirmy(ANONIM, dodane.dane.token, "zgoda", null);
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
    expect((await pozyskaniePoTokenie(dodane.dane.token)).status).toBe("zgoda");
  });
});

describe("A. bez zgody nic nie trafia do katalogu", () => {
  it("publikacja wpisu czekającego na odpowiedź odmawia i nie tworzy firmy", async () => {
    const wyslane = await pozyskaniePoTokenie(TOKEN_WYSLANE);
    const wynik = await opublikujPozyskanie(await moderator(), wyslane.id);

    expect(wynik).toEqual({ ok: false, powod: "zly-stan" });
    const firmy = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.name, wyslane.nazwaFirmy));
    expect(firmy).toEqual([]);
  });

  it("publikacja wpisu ze zgodą tworzy firmę widoczną w katalogu", async () => {
    // Instancja pozytywna do testu wyżej, na rekordzie z zasiewu.
    const zgoda = await pozyskaniePoTokenie(TOKEN_ZGODA);
    const wynik = await opublikujPozyskanie(await moderator(), zgoda.id);

    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    // DJ nie jest lokalem, więc jego impreza nie wchodzi.
    expect(wynik.dane.imprezaPominieta).toBe(true);
    expect(wynik.dane.slugImprezy).toBeNull();

    const wKatalogu = await pobierzFirmeKatalogu(ANONIM, wynik.dane.slugFirmy);
    expect(wKatalogu?.nazwa).toBe("DJ Marek");

    const po = await pozyskaniePoTokenie(TOKEN_ZGODA);
    expect(po.status).toBe("opublikowane");
    expect(po.companyId).toBe(wynik.dane.companyId);
  });

  it("druga publikacja tego samego wpisu nie zakłada drugiej firmy", async () => {
    const zgoda = await pozyskaniePoTokenie(TOKEN_ZGODA);
    expect(await opublikujPozyskanie(await moderator(), zgoda.id)).toEqual({
      ok: false,
      powod: "zly-stan",
    });
    const firmy = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.name, "DJ Marek"));
    expect(firmy).toHaveLength(1);
  });
});

describe("B. zgodę daje firma, z linku, po wysłaniu maila", () => {
  it("zgoda przed wysyłką maila nie zapisuje się", async () => {
    const wynik = await zapiszOdpowiedzFirmy(ANONIM, TOKEN_NOWE, "zgoda", null);
    expect(wynik).toEqual({ ok: false, powod: "zly-stan" });

    const po = await pozyskaniePoTokenie(TOKEN_NOWE);
    expect(po.status).toBe("nowe");
    expect(po.zgodaO).toBeNull();
  });

  it("pełna droga: dodanie, wysyłka, zgoda z linku, publikacja z imprezą", async () => {
    const mod = await moderator();
    const dodane = await utworzPozyskanie(mod, await noweDane());
    expect(dodane.ok).toBe(true);
    if (!dodane.ok) return;

    // Przed wysyłką podgląd działa, ale nie przyjmuje odpowiedzi.
    expect((await pobierzPodgladPozyskania(ANONIM, dodane.dane.token))?.czekaNaOdpowiedz).toBe(
      false,
    );

    expect((await zmienStanPozyskania(mod, dodane.dane.id, "oznacz-wyslane")).ok).toBe(true);
    expect((await pobierzPodgladPozyskania(ANONIM, dodane.dane.token))?.czekaNaOdpowiedz).toBe(
      true,
    );

    const odpowiedz = await zapiszOdpowiedzFirmy(
      ANONIM,
      dodane.dane.token,
      "zgoda",
      "Dopiszcie parking.",
    );
    expect(odpowiedz).toEqual({ ok: true, dane: { status: "zgoda" } });

    // Podwójne kliknięcie nie jest błędem.
    expect((await zapiszOdpowiedzFirmy(ANONIM, dodane.dane.token, "zgoda", null)).ok).toBe(true);

    const publikacja = await opublikujPozyskanie(mod, dodane.dane.id);
    expect(publikacja.ok).toBe(true);
    if (!publikacja.ok) return;
    expect(publikacja.dane.slugImprezy).not.toBeNull();

    const [impreza] = await db
      .select({ cena: events.ticketPrice, koniec: events.endsAt })
      .from(events)
      .where(eq(events.slug, publikacja.dane.slugImprezy ?? ""));
    expect(impreza).toEqual({ cena: 12000, koniec: null });

    const zapisane = await pozyskaniePoTokenie(dodane.dane.token);
    expect(zapisane.email).toBe("sala@przyklad.pl");
    expect(zapisane.zgodaUwagi).toBe("Dopiszcie parking.");
  });
});

describe("D. podgląd pokazuje tylko to, co powinien", () => {
  it("link po odmowie nic nie pokazuje, link czekający pokazuje wpis", async () => {
    expect(await pobierzPodgladPozyskania(ANONIM, TOKEN_ODMOWA)).toBeNull();

    const podglad = await pobierzPodgladPozyskania(ANONIM, TOKEN_WYSLANE);
    expect(podglad?.nazwaFirmy).toBe("Dworek nad Stawem");
    // Adres e-mail firmy nie wychodzi na stronę podglądu.
    expect(podglad).not.toHaveProperty("email");
  });

  it("wstrzymany wpis znika z linku i wraca po przywróceniu", async () => {
    const mod = await moderator();
    const dodane = await utworzPozyskanie(
      mod,
      await noweDane({
        okazja: "",
        imprezaNazwa: "",
        imprezaData: "",
        imprezaGodzinaOd: "",
        imprezaOpis: "",
      }),
    );
    if (!dodane.ok) throw new Error(dodane.powod);

    expect((await zmienStanPozyskania(mod, dodane.dane.id, "wstrzymaj")).ok).toBe(true);
    expect(await pobierzPodgladPozyskania(ANONIM, dodane.dane.token)).toBeNull();

    expect(await zmienStanPozyskania(mod, dodane.dane.id, "przywroc")).toEqual({
      ok: true,
      dane: { status: "nowe" },
    });
    expect(await pobierzPodgladPozyskania(ANONIM, dodane.dane.token)).not.toBeNull();
  });

  it("nieznany token nie pokazuje niczego", async () => {
    expect(await pobierzPodgladPozyskania(ANONIM, "x".repeat(43))).toBeNull();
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

describe("walidacja wejścia", () => {
  it("impreza jest cała albo wcale", async () => {
    const wynik = daneNowegoPozyskania.safeParse({
      ...(await noweDane()),
      imprezaData: "",
      zdjecia: [],
      imprezaCena: "",
    });
    expect(wynik.success).toBe(false);
  });

  it("zdjęcia tylko z https", async () => {
    const wynik = daneNowegoPozyskania.safeParse({
      ...(await noweDane()),
      imprezaCena: "",
      zdjecia: "http://przyklad.pl/a.jpg",
    });
    expect(wynik.success).toBe(false);
  });
});
