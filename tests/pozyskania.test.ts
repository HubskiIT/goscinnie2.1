/**
 * Pozyskania: lokal z ogłoszenia trafia od razu do katalogu jako gotowa
 * oferta, razem ze zdjęciami z jego strony.
 *
 * Bariery i test padający po zdjęciu każdej z osobna:
 *
 *   A. publikacja tylko ze stanu `nowe`
 *      → „druga publikacja nie zakłada drugiej firmy”
 *   C. `mozeModerowac` na wejściu funkcji panelu
 *      → „klient i firma nie widzą listy ani nie publikują”
 *        oraz „klient nie dokończy przerwanej publikacji”
 *   E. unikalność adresu ogłoszenia w bazie
 *      → „to samo ogłoszenie drugi raz nie wchodzi”
 *   F. publikacja wymaga planu „start” dla kategorii
 *      → „kategoria bez planu odmawia i nie zakłada firmy”
 *   Z. zdjęcia przechodzą obróbkę i trafiają na profil, złe są pomijane
 *      → „zdjęcia ze strony lokalu trafiają na profil, złe adresy nie”
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzImpreze } from "@/lib/db/queries/imprezy";
import { pobierzFirmeKatalogu } from "@/lib/db/queries/katalog";
import { utworzImprezeModeratora } from "@/lib/db/queries/moderacja";
import {
  opublikujPozyskanie,
  pobierzPozyskania,
  utworzPozyskanie,
  zmienStanPozyskania,
} from "@/lib/db/queries/pozyskania";
import { dodajZdjecieModeratora, pobierzZdjeciaFirmy } from "@/lib/db/queries/zdjecia";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { categories, companies, companyMembers, companyPhotos } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { serviceDetails, serviceIncludedItems } from "@/lib/db/schema/szczegoly";
import { users } from "@/lib/db/schema/tozsamosc";
import type { Widz } from "@/lib/permissions";
import { skopiujZdjeciaPozyskania, skopiujZdjeciaZeZrodla } from "@/lib/pozyskania/zdjecia";
import { type DaneNowegoPozyskania, daneNowegoPozyskania } from "@/lib/validators/pozyskania";

const ANONIM: Widz = { rodzaj: "anonim" };

const ZRODLO_NOWE = "https://przyklad.pl/ogloszenie/karczma-pod-zolwiem";
const ZRODLO_DJ = "https://przyklad.pl/ogloszenie/dj-marek";
const ZRODLO_WSTRZYMANE = "https://przyklad.pl/ogloszenie/sala-pod-lipami";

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

async function pozyskanie(zrodlo: string) {
  const [wiersz] = await db
    .select()
    .from(pozyskania)
    .where(eq(pozyskania.zrodloUrl, zrodlo))
    .limit(1);
  if (!wiersz) throw new Error(`Brak pozyskania ${zrodlo}.`);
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

/** Dodaje i publikuje pozyskanie. Zwraca jego id, źródło i firmę. */
async function opublikowane(nadpisz: Partial<Record<string, unknown>> = {}) {
  const mod = await moderator();
  const dane = await noweDane(nadpisz);
  const dodane = await utworzPozyskanie(mod, dane);
  if (!dodane.ok) throw new Error(dodane.powod);
  const publikacja = await opublikujPozyskanie(mod, dodane.dane.id);
  if (!publikacja.ok) throw new Error(publikacja.powod);
  return { ...dodane.dane, zrodlo: dane.zrodloUrl, ...publikacja.dane };
}

describe("C. panel pozyskań jest tylko dla moderatora", () => {
  it("moderator widzi listę z zasiewu", async () => {
    const wynik = await pobierzPozyskania(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.map((p) => p.zrodloUrl)).toEqual(
      expect.arrayContaining([ZRODLO_NOWE, ZRODLO_DJ, ZRODLO_WSTRZYMANE]),
    );
  });

  it.each([
    ["anonim", async () => ANONIM],
    ["klient", klient],
    ["firma", wlascicielFirmy],
  ])("%s nie widzi listy, nie dodaje i nie publikuje", async (_n, zbuduj) => {
    const widz = await zbuduj();
    const nowe = await pozyskanie(ZRODLO_NOWE);

    expect((await pobierzPozyskania(widz)).ok).toBe(false);
    expect((await utworzPozyskanie(widz, await noweDane())).ok).toBe(false);
    expect(await opublikujPozyskanie(widz, nowe.id)).toEqual({ ok: false, powod: "brak-dostepu" });
    expect((await pozyskanie(ZRODLO_NOWE)).status).toBe("nowe");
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
    const dane = await noweDane(BEZ_IMPREZY);
    const dodane = await utworzPozyskanie(mod, dane);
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
    expect((await pozyskanie(dane.zrodloUrl)).status).toBe("nowe");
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

    expect((await pozyskanie(wynik.zrodlo)).status).toBe("opublikowane");
  });

  it("usługodawca wchodzi bez imprezy, bo imprezę organizuje tylko lokal", async () => {
    const dj = await pozyskanie(ZRODLO_DJ);
    const wynik = await opublikujPozyskanie(await moderator(), dj.id);
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.imprezaPominieta).toBe(true);
    expect(wynik.dane.slugImprezy).toBeNull();
    expect((await pobierzFirmeKatalogu(ANONIM, wynik.dane.slugFirmy))?.nazwa).toBe("DJ Marek");
  });

  it("A. druga publikacja nie zakłada drugiej firmy", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const p = await pozyskanie(wynik.zrodlo);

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
    const p = await pozyskanie(ZRODLO_WSTRZYMANE);
    expect(await opublikujPozyskanie(mod, p.id)).toEqual({ ok: false, powod: "zly-stan" });
    expect(await zmienStanPozyskania(mod, p.id, "przywroc")).toEqual({
      ok: true,
      dane: { status: "nowe" },
    });
  });
});

describe("Z. zdjęcia ze strony lokalu", () => {
  it("zdjęcia ze strony lokalu trafiają na profil, złe adresy nie", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const jpeg = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: "#c08040" },
    })
      .jpeg()
      .toBuffer();

    // Udawany internet: jedno dobre zdjęcie, jeden 404 i jeden plik, który nie jest zdjęciem.
    const pobierz = (async (adres: string | URL | Request) => {
      const a = String(adres);
      if (a.endsWith("/dobre.jpg")) {
        return new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg" } });
      }
      if (a.endsWith("/tekst.jpg")) {
        return new Response("to nie jest zdjęcie", { headers: { "content-type": "text/html" } });
      }
      return new Response("brak", { status: 404 });
    }) as typeof fetch;
    const wysylane: string[] = [];
    const wyslij = async (sciezka: string) => {
      wysylane.push(sciezka);
      return { ok: true as const, sciezka };
    };

    const kopia = await skopiujZdjeciaZeZrodla(
      await moderator(),
      wynik.companyId,
      [
        "https://lokal.example/dobre.jpg",
        "https://lokal.example/brak.jpg",
        "https://lokal.example/tekst.jpg",
        "http://lokal.example/dobre.jpg",
      ],
      { pobierz, wyslij },
    );

    expect(kopia.skopiowane).toBe(1);
    expect(kopia.nieudane.map((n) => n.adres)).toEqual([
      "https://lokal.example/brak.jpg",
      "https://lokal.example/tekst.jpg",
      "http://lokal.example/dobre.jpg",
    ]);
    expect(wysylane).toHaveLength(1);
    expect(wysylane[0]?.startsWith(`${wynik.companyId}/`)).toBe(true);

    const naProfilu = await db
      .select({ sciezka: companyPhotos.path })
      .from(companyPhotos)
      .where(eq(companyPhotos.companyId, wynik.companyId));
    expect(naProfilu).toHaveLength(1);
    expect(naProfilu[0]?.sciezka).toBe(wysylane[0]);
  });

  it("klient nie dopisze zdjęć do cudzej firmy", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const jpeg = await sharp({
      create: { width: 800, height: 600, channels: 3, background: "#ffffff" },
    })
      .jpeg()
      .toBuffer();
    const pobierz = (async () =>
      new Response(new Uint8Array(jpeg), {
        headers: { "content-type": "image/jpeg" },
      })) as typeof fetch;

    const kopia = await skopiujZdjeciaZeZrodla(
      await klient(),
      wynik.companyId,
      ["https://lokal.example/a.jpg"],
      {
        pobierz,
        wyslij: async (sciezka) => ({ ok: true as const, sciezka }),
      },
    );

    expect(kopia.skopiowane).toBe(0);
    const naProfilu = await db
      .select({ id: companyPhotos.id })
      .from(companyPhotos)
      .where(eq(companyPhotos.companyId, wynik.companyId));
    expect(naProfilu).toEqual([]);
  });
});

describe("plakat należy do imprezy, nie do lokalu", () => {
  async function zPlakatem() {
    const wynik = await opublikowane({
      zdjecia: ["https://lokal.example/sala.jpg"],
      imprezaZdjecia: ["https://lokal.example/plakat.jpg"],
    });
    const jpeg = await sharp({
      create: { width: 800, height: 600, channels: 3, background: "#ffffff" },
    })
      .jpeg()
      .toBuffer();
    const kopia = await skopiujZdjeciaPozyskania(await moderator(), wynik, {
      pobierz: (async () =>
        new Response(new Uint8Array(jpeg), {
          headers: { "content-type": "image/jpeg" },
        })) as typeof fetch,
      wyslij: async (sciezka) => ({ ok: true as const, sciezka }),
    });
    expect(kopia).toMatchObject({ skopiowane: 2, wszystkich: 2, nieudane: [] });
    const wiersze = await db
      .select()
      .from(companyPhotos)
      .where(eq(companyPhotos.companyId, wynik.companyId));
    const plakat = wiersze.find((w) => w.eventId !== null);
    const sala = wiersze.find((w) => w.eventId === null);
    if (!plakat || !sala) throw new Error("Brak plakatu albo zdjęcia sali.");
    return { wynik, plakat, sala };
  }

  it("profil ma salę, impreza ma plakat przed salą, pozycje liczą się osobno", async () => {
    const { wynik, plakat, sala } = await zPlakatem();
    expect(plakat.eventId).toBe(wynik.eventId);
    expect([plakat.position, sala.position]).toEqual([0, 0]);

    const naProfilu = await pobierzZdjeciaFirmy(ANONIM, wynik.companyId);
    expect(naProfilu.map((z) => z.sciezka)).toEqual([sala.path]);

    process.env.SUPABASE_URL = "https://przyklad.supabase.co";
    try {
      const impreza = await pobierzImpreze(ANONIM, wynik.slugImprezy ?? "");
      expect(impreza?.zdjecia.map((z) => z.adres)).toEqual([
        expect.stringContaining(plakat.path),
        expect.stringContaining(sala.path),
      ]);
      const firma = await pobierzFirmeKatalogu(ANONIM, wynik.slugFirmy);
      expect(firma?.glowneZdjecie).toContain(sala.path);

      // Lokal bez własnych zdjęć nie dostaje plakatu zastępczo.
      await db
        .update(companyPhotos)
        .set({ archivedAt: new Date() })
        .where(eq(companyPhotos.id, sala.id));
      expect((await pobierzFirmeKatalogu(ANONIM, wynik.slugFirmy))?.glowneZdjecie).toBeNull();
    } finally {
      delete process.env.SUPABASE_URL;
    }
  });

  it("plakat nie trafia do innej imprezy tego samego lokalu", async () => {
    const { wynik, plakat } = await zPlakatem();
    const druga = await utworzImprezeModeratora(await moderator(), {
      companyId: wynik.companyId,
      nazwa: "Druga impreza",
      okazja: "urodziny",
      innaOkazja: null,
      data: za(50),
      godzinaOd: "20:00",
      godzinaDo: null,
      cenaBiletu: 5000,
      opis: "Druga impreza w tym samym lokalu, bez plakatu.",
      dlaDoroslych: false,
    });
    if (!druga.ok) throw new Error(druga.powod);
    process.env.SUPABASE_URL = "https://przyklad.supabase.co";
    try {
      const impreza = await pobierzImpreze(ANONIM, druga.dane.slug);
      expect(impreza?.zdjecia).toHaveLength(1);
      expect(impreza?.zdjecia.map((z) => z.adres).join(" ")).not.toContain(plakat.path);
    } finally {
      delete process.env.SUPABASE_URL;
    }
  });

  it("zdjęcia nie da się przypiąć do imprezy innej firmy", async () => {
    const a = await opublikowane();
    const b = await opublikowane();
    expect(
      await dodajZdjecieModeratora(
        await moderator(),
        a.companyId,
        { sciezka: "x.webp", szerokosc: 1, wysokosc: 1, kluczWysylki: crypto.randomUUID() },
        b.eventId,
      ),
    ).toEqual({ ok: false, powod: "brak-dostepu" });
  });

  it("bez imprezy plakaty nie lądują na profilu", async () => {
    const wynik = await opublikowane(BEZ_IMPREZY);
    const kopia = await skopiujZdjeciaPozyskania(await moderator(), {
      ...wynik,
      imprezaZdjecia: ["http://lokal.example/plakat.jpg"],
    });
    expect(kopia).toEqual({ skopiowane: 0, nieudane: [], wszystkich: 0 });
  });

  it("plakat bez imprezy odpada przy walidacji", async () => {
    const wynik = daneNowegoPozyskania.safeParse({
      ...(await noweDane(BEZ_IMPREZY)),
      imprezaZdjecia: ["https://lokal.example/plakat.jpg"],
    });
    expect(wynik.error?.issues.map((i) => i.path[0])).toEqual(["imprezaZdjecia"]);
  });
});

describe("ta sama firma nie wchodzi drugi raz", () => {
  it("inne ogłoszenie firmy czekającej na publikację odpada", async () => {
    const mod = await moderator();
    const pierwsza = await noweDane();
    expect((await utworzPozyskanie(mod, pierwsza)).ok).toBe(true);
    const druga = await noweDane({ nazwaFirmy: pierwsza.nazwaFirmy.toUpperCase() });
    expect(await utworzPozyskanie(mod, druga)).toEqual({ ok: false, powod: "firma-juz-istnieje" });
  });

  it("firma, która jest już w katalogu bez pozyskania, też odpada", async () => {
    const [istniejaca] = await db
      .select({ nazwa: companies.name, cityId: companies.cityId })
      .from(companies)
      .where(sql`${companies.id} not in (select ${pozyskania.companyId} from ${pozyskania} where ${pozyskania.companyId} is not null)
        and ${companies.cityId} is not null`)
      .limit(1);
    if (!istniejaca) throw new Error("Zasiew nie ma firm spoza pozyskań.");
    const dane = await noweDane({ nazwaFirmy: istniejaca.nazwa, cityId: istniejaca.cityId });
    expect(await utworzPozyskanie(await moderator(), dane)).toEqual({
      ok: false,
      powod: "firma-juz-istnieje",
    });
  });

  it("ta sama nazwa w innej miejscowości przechodzi", async () => {
    const mod = await moderator();
    const pierwsza = await noweDane();
    expect((await utworzPozyskanie(mod, pierwsza)).ok).toBe(true);
    const druga = await noweDane({
      nazwaFirmy: pierwsza.nazwaFirmy,
      cityId: await idMiasta("warszawa"),
    });
    expect((await utworzPozyskanie(mod, druga)).ok).toBe(true);
  });

  it("nazwa z katalogu w innej miejscowości przechodzi", async () => {
    const [istniejaca] = await db
      .select({ nazwa: companies.name })
      .from(companies)
      .where(sql`${companies.cityId} <> ${await idMiasta("warszawa")}`)
      .limit(1);
    if (!istniejaca) throw new Error("Zasiew nie ma firm poza Warszawą.");
    const dane = await noweDane({
      nazwaFirmy: istniejaca.nazwa,
      cityId: await idMiasta("warszawa"),
    });
    expect((await utworzPozyskanie(await moderator(), dane)).ok).toBe(true);
  });

  it("to samo ogłoszenie zostaje „duplikatem”", async () => {
    const mod = await moderator();
    const dane = await noweDane();
    expect((await utworzPozyskanie(mod, dane)).ok).toBe(true);
    expect(await utworzPozyskanie(mod, dane)).toEqual({ ok: false, powod: "duplikat" });
  });
});

describe("walidacja wejścia", () => {
  it("usługodawca z imprezą odpada, bez imprezy przechodzi", async () => {
    const zImpreza = daneNowegoPozyskania.safeParse({ ...(await noweDane()), kategoria: "dj" });
    expect(zImpreza.error?.issues.map((i) => i.path[0])).toEqual(["imprezaNazwa"]);
    expect((await noweDane({ ...BEZ_IMPREZY, kategoria: "dj" })).imprezaNazwa).toBeNull();
  });

  it("okazja „inna” odpada", async () => {
    const wynik = daneNowegoPozyskania.safeParse({ ...(await noweDane()), okazja: "inna" });
    expect(wynik.error?.issues.map((i) => i.path[0])).toEqual(["okazja"]);
  });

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

  it("stawka za kilometr tylko przy dojeździe płatnym", () => {
    const wynik = daneNowegoPozyskania.safeParse({
      zrodloUrl: "https://przyklad.pl/c",
      nazwaFirmy: "DJ Test",
      kategoria: "dj",
      cityId: crypto.randomUUID(),
      opisFirmy: "Oprawa muzyczna i oświetleniowa na wesela.",
      dojazd: "w-cenie-do-limitu",
      stawkaZaKm: 2,
      zdjecia: [],
    });
    expect(wynik.success).toBe(false);
  });
});

describe("usługodawca z ceną i szczegółami", () => {
  it("zapisuje cenę od, service_details i wCenie przy publikacji", async () => {
    const mod = await moderator();
    const dane = await noweDane({
      ...BEZ_IMPREZY,
      kategoria: "fotograf",
      cenaOd: 4200,
      zasiegKm: 150,
      dojazd: "w-cenie-do-limitu",
      godzinWPakiecie: 12,
      cenaNadgodziny: 300,
      materialPoTygodniach: 8,
      fakturaVat: true,
      wCenie: ["Prywatna galeria online", "Krótka sesja w dniu ślubu"],
    });
    const dodane = await utworzPozyskanie(mod, dane);
    expect(dodane.ok).toBe(true);
    if (!dodane.ok) return;

    const pub = await opublikujPozyskanie(mod, dodane.dane.id);
    expect(pub.ok).toBe(true);
    if (!pub.ok) return;

    const [firma] = await db
      .select({ priceFrom: companies.priceFrom })
      .from(companies)
      .where(eq(companies.id, pub.dane.companyId))
      .limit(1);
    expect(firma?.priceFrom).toBe(420_000);

    const [szczegoly] = await db
      .select()
      .from(serviceDetails)
      .where(eq(serviceDetails.companyId, pub.dane.companyId))
      .limit(1);
    expect(szczegoly?.travelRadiusKm).toBe(150);
    expect(szczegoly?.travelCost).toBe("w-cenie-do-limitu");
    expect(szczegoly?.baseHours).toBe(12);
    expect(szczegoly?.extraHourPrice).toBe(30_000);
    expect(szczegoly?.deliveryWeeks).toBe(8);
    expect(szczegoly?.vatInvoice).toBe(true);

    const pozycje = await db
      .select({ label: serviceIncludedItems.label })
      .from(serviceIncludedItems)
      .where(eq(serviceIncludedItems.companyId, pub.dane.companyId));
    expect(pozycje.map((p) => p.label)).toEqual([
      "Prywatna galeria online",
      "Krótka sesja w dniu ślubu",
    ]);

    const wKatalogu = await pobierzFirmeKatalogu(ANONIM, pub.dane.slugFirmy);
    expect(wKatalogu?.cenaOd).toBe(420_000);
    expect(wKatalogu?.szczegolyUslugodawcy?.zasiegKm).toBe(150);
    expect(wKatalogu?.szczegolyUslugodawcy?.wCenie).toEqual([
      "Prywatna galeria online",
      "Krótka sesja w dniu ślubu",
    ]);
  });
});
