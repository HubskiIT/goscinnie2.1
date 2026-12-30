/**
 * Klient bez odpowiedzi dostaje podobne lokale, a list do firmy ma swój los.
 *
 * Firmy testowe stoją na środku Bałtyku. Zasiew nie ma tam nikogo, więc
 * o wyniku rozstrzyga wyłącznie kryterium badane w danym teście: każda firma
 * odrzucana różni się od poprawnej dokładnie jedną cechą.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { createHmac, randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  pobierzKlientowBezOdpowiedzi,
  zarezerwujZdarzenieAutomatyzacji,
} from "@/lib/db/queries/automatyzacja";
import { zapiszLosListuDoFirmy, zapiszWynikPowiadomieniaFirmy } from "@/lib/db/queries/zapytania";
import { plans, subscriptions } from "@/lib/db/schema/abonament";
import { automationEvents } from "@/lib/db/schema/automatyzacja";
import { cities } from "@/lib/db/schema/geografia";
import { categories, companies, companyCategories } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";
import type { Email, PrzyjetyList } from "@/lib/poczta";

const poczta = vi.hoisted(() => ({ wyslane: [] as { do: string; temat: string; html: string }[] }));

vi.mock("@/lib/poczta", async (oryginal) => ({
  ...(await oryginal<typeof import("@/lib/poczta")>()),
  pobierzNadawce: async () => ({
    async wyslij(email: Email): Promise<PrzyjetyList> {
      poczta.wyslane.push(email);
      return { id: `list-${randomUUID()}` };
    },
  }),
}));

const MODERATOR: Widz = { rodzaj: "moderator", userId: "00000000-0000-4000-8000-000000000099" };
const ZNACZNIK = `podobne-${Date.now()}`;
const GODZINA = 3_600_000;

const FIRMY: string[] = [];
const KLIENCI: string[] = [];

let cityId = "";
let kategoria = "";
let innaKategoria = "";
let planId = "";
let wlasciciel = "";

/** Szerokość geograficzna punktu bazowego. Stopień to około 111 km. */
const SZEROKOSC = 56;

type OpcjeFirmy = {
  km?: number;
  kategoriaId?: string;
  pojemnosc?: number | null;
  rodzaj?: "venue" | "service";
  status?: "active" | "suspended";
  zgoda?: boolean;
  waznoscDni?: number;
  dlugosc?: number;
};

async function firma(nazwa: string, opcje: OpcjeFirmy = {}): Promise<string> {
  const slug = `${ZNACZNIK}-${nazwa}`;
  const [wiersz] = await db
    .insert(companies)
    .values({
      ownerUserId: wlasciciel,
      name: nazwa,
      slug,
      cityId,
      point: { lon: opcje.dlugosc ?? 18, lat: SZEROKOSC + (opcje.km ?? 1) / 111 },
      kind: opcje.rodzaj ?? "venue",
      status: opcje.status ?? "active",
      // Przejęta, więc powiadomienia idą na konto właściciela.
      przejetyO: new Date(),
      capacityMax: opcje.pojemnosc === undefined ? 100 : opcje.pojemnosc,
    })
    .returning({ id: companies.id });
  if (!wiersz) throw new Error("Nie powstała firma testowa.");
  FIRMY.push(wiersz.id);

  await db
    .insert(companyCategories)
    .values({ companyId: wiersz.id, categoryId: opcje.kategoriaId ?? kategoria });
  // Bez zgody znaczy „czeka w kolejce”, a nie „nie ma zgłoszenia”.
  const zgoda = opcje.zgoda !== false;
  await db.insert(moderationSubmissions).values({
    subjectKind: "company",
    subjectId: wiersz.id,
    status: zgoda ? "approved" : "pending",
    decidedAt: zgoda ? new Date() : null,
    decidedByUserId: zgoda ? wlasciciel : null,
  });
  await db.insert(subscriptions).values({
    companyId: wiersz.id,
    planId,
    status: "active",
    startsAt: new Date(Date.now() - 400 * 24 * GODZINA),
    expiresAt: new Date(Date.now() + (opcje.waznoscDni ?? 100) * 24 * GODZINA),
  });
  return wiersz.id;
}

async function klient(): Promise<{ id: string; email: string }> {
  const email = `${ZNACZNIK}-${KLIENCI.length}@przyklad.pl`;
  const [konto] = await db
    .insert(users)
    .values({ email, name: "Klient Testowy", role: "client", emailVerified: true })
    .returning({ id: users.id });
  if (!konto) throw new Error("Nie powstał klient testowy.");
  KLIENCI.push(konto.id);
  return { id: konto.id, email };
}

function dzien(przesuniecie: number): string {
  return new Date(Date.now() + przesuniecie * 24 * GODZINA).toISOString().slice(0, 10);
}

async function zapytanie(
  nadawca: { id: string; email: string },
  companyId: string,
  pola: Partial<typeof inquiries.$inferInsert> & { godzinTemu?: number } = {},
): Promise<string> {
  const { godzinTemu = 60, ...reszta } = pola;
  const [wiersz] = await db
    .insert(inquiries)
    .values({
      companyId,
      senderUserId: nadawca.id,
      senderName: "Anna",
      senderEmail: nadawca.email,
      eventDate: dzien(30),
      guests: 80,
      message: "Dzień dobry, pytam o wolny termin.",
      createdAt: new Date(Date.now() - godzinTemu * GODZINA),
      ...reszta,
    })
    .returning({ id: inquiries.id });
  if (!wiersz) throw new Error("Nie powstało zapytanie testowe.");
  return wiersz.id;
}

async function propozycjeDla(email: string) {
  const wynik = await pobierzKlientowBezOdpowiedzi(MODERATOR);
  if (!wynik.ok) throw new Error(`Odmowa: ${wynik.powod}`);
  return wynik.dane.filter((k) => k.emailKlienta === email);
}

let zapytana = "";
let podobna = "";

beforeAll(async () => {
  const [miasto] = await db.select({ id: cities.id }).from(cities).limit(1);
  const [plan] = await db.select({ id: plans.id }).from(plans).limit(1);
  const kat = await db.select({ id: categories.id }).from(categories).limit(2);
  const [mod] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "moderator"))
    .limit(1);
  if (!miasto || !plan || !kat[0] || !kat[1] || !mod) throw new Error("Zasiew jest niepełny.");
  cityId = miasto.id;
  planId = plan.id;
  kategoria = kat[0].id;
  innaKategoria = kat[1].id;
  wlasciciel = mod.id;
  zapytana = await firma("zapytana", { km: 0 });
  podobna = await firma("podobna", { km: 5 });
});

beforeEach(() => {
  poczta.wyslane.length = 0;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (KLIENCI.length > 0) {
    await db.delete(inquiries).where(inArray(inquiries.senderUserId, KLIENCI));
    for (const id of KLIENCI) {
      await db
        .delete(automationEvents)
        .where(like(automationEvents.eventKey, `podobne-lokale:${id}:%`));
    }
    await db.delete(users).where(inArray(users.id, KLIENCI));
  }
  if (FIRMY.length > 0) {
    await db.delete(subscriptions).where(inArray(subscriptions.companyId, FIRMY));
    await db.delete(companyCategories).where(inArray(companyCategories.companyId, FIRMY));
    await db.delete(moderationSubmissions).where(inArray(moderationSubmissions.subjectId, FIRMY));
    await db.delete(companies).where(inArray(companies.id, FIRMY));
  }
});

describe("komu proponujemy podobne lokale", () => {
  it("nie-moderator dostaje odmowę", async () => {
    const k = await klient();
    expect(await pobierzKlientowBezOdpowiedzi({ rodzaj: "klient", userId: k.id })).toEqual({
      ok: false,
      powod: "brak-dostepu",
    });
  });

  it("po 48 godzinach ciszy tak, wcześniej nie", async () => {
    const czeka = await klient();
    const swiezy = await klient();
    await zapytanie(czeka, zapytana, { godzinTemu: 49 });
    await zapytanie(swiezy, zapytana, { godzinTemu: 47 });

    const [propozycja] = await propozycjeDla(czeka.email);
    expect(propozycja?.podobne.map((p) => p.slug)).toEqual([`${ZNACZNIK}-podobna`]);
    expect(await propozycjeDla(swiezy.email)).toEqual([]);
  });

  it("odbity list nie każe czekać 48 godzin", async () => {
    const k = await klient();
    await zapytanie(k, zapytana, { godzinTemu: 1, odbitoO: new Date(), powodOdbicia: "brak" });
    expect(await propozycjeDla(k.email)).toHaveLength(1);
  });

  it("zapytanie starsze niż 14 dni zostawiamy w spokoju", async () => {
    const k = await klient();
    await zapytanie(k, zapytana, { godzinTemu: 15 * 24 });
    expect(await propozycjeDla(k.email)).toEqual([]);
  });

  it("termin, który minął, zamyka sprawę, a brak terminu nie", async () => {
    const poTerminie = await klient();
    const bezTerminu = await klient();
    await zapytanie(poTerminie, zapytana, { eventDate: dzien(-2) });
    await zapytanie(bezTerminu, zapytana, { eventDate: null });
    expect(await propozycjeDla(poTerminie.email)).toEqual([]);
    expect(await propozycjeDla(bezTerminu.email)).toHaveLength(1);
  });

  it("odpowiedź na to zapytanie zamyka sprawę", async () => {
    const k = await klient();
    await zapytanie(k, zapytana, { repliedAt: new Date() });
    expect(await propozycjeDla(k.email)).toEqual([]);
  });

  it("odpowiedź innego lokalu liczy się tylko na ten sam termin", async () => {
    const obsluzony = await klient();
    const inny = await klient();
    const drugi = await firma("daleki-odpowiadajacy", { km: 900 });
    await zapytanie(obsluzony, zapytana);
    await zapytanie(obsluzony, drugi, { repliedAt: new Date() });
    await zapytanie(inny, zapytana);
    await zapytanie(inny, drugi, { repliedAt: new Date(), eventDate: dzien(90) });
    expect(await propozycjeDla(obsluzony.email)).toEqual([]);
    expect(await propozycjeDla(inny.email)).toHaveLength(1);
  });

  it("dwa zapytania na ten sam termin dają jedną propozycję, a rezerwacja klucza ją zamyka", async () => {
    const k = await klient();
    const druga = await firma("druga-zapytana", { km: 900 });
    await zapytanie(k, zapytana, { godzinTemu: 70 });
    await zapytanie(k, druga, { godzinTemu: 60 });

    const propozycje = await propozycjeDla(k.email);
    expect(propozycje).toHaveLength(1);
    await zarezerwujZdarzenieAutomatyzacji(MODERATOR, propozycje[0]?.kluczZdarzenia ?? "");
    expect(await propozycjeDla(k.email)).toEqual([]);
  });

  it("działa na firmie z zasiewu", async () => {
    const [zZasiewu] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.kind, "venue"), eq(companies.slug, "firma-13")))
      .limit(1);
    if (!zZasiewu) throw new Error("Zasiew nie ma firmy firma-13.");
    const k = await klient();
    await zapytanie(k, zZasiewu.id, { guests: 10 });
    const [propozycja] = await propozycjeDla(k.email);
    expect(propozycja?.podobne.length).toBeGreaterThan(0);
    expect(propozycja?.podobne.map((p) => p.slug)).not.toContain("firma-13");
  });
});

describe("które lokale są podobne", () => {
  /** Każdy przypadek ma własny punkt na morzu: zapytany lokal i jeden kandydat. */
  let dlugosc = 100;
  async function kandydat(nazwa: string, opcje: OpcjeFirmy): Promise<string[]> {
    dlugosc += 5;
    const wzor = await firma(`${nazwa}-wzor`, { km: 0, dlugosc });
    await firma(`${nazwa}-kandydat`, { km: 5, dlugosc, ...opcje });
    const k = await klient();
    await zapytanie(k, wzor);
    const [propozycja] = await propozycjeDla(k.email);
    return propozycja?.podobne.map((p) => p.nazwa) ?? [];
  }

  it.each<[string, OpcjeFirmy]>([
    ["wystarczajaca-pojemnosc", { pojemnosc: 80 }],
    ["nieznana-pojemnosc", { pojemnosc: null }],
    ["czterdziesci-dziewiec-km", { km: 49 }],
    ["inna-kategoria", { kategoriaId: "INNA" }],
  ])("%s przechodzi", async (nazwa, opcje) => {
    const gotowe = opcje.kategoriaId ? { ...opcje, kategoriaId: innaKategoria } : opcje;
    expect(await kandydat(nazwa, gotowe)).toEqual([`${nazwa}-kandydat`]);
  });

  it.each<[string, OpcjeFirmy]>([
    ["za-maly", { pojemnosc: 79 }],
    ["za-daleko", { km: 51 }],
    ["usluga", { rodzaj: "service" }],
    ["zawieszony", { status: "suspended" }],
    ["bez-zgody", { zgoda: false }],
    ["po-abonamencie", { waznoscDni: -1 }],
  ])("%s odpada", async (nazwa, opcje) => {
    expect(await kandydat(nazwa, opcje)).toEqual([]);
  });

  it("lokal już zapytany nie wraca jako propozycja", async () => {
    const k = await klient();
    await zapytanie(k, zapytana);
    await zapytanie(k, podobna, { eventDate: dzien(200), godzinTemu: 1 });
    expect(await propozycjeDla(k.email)).toEqual([]);
  });

  it("najpierw ta sama kategoria, potem odległość, najwyżej trzy", async () => {
    const wspolrzedna = 60;
    const wzor = await firma("rank-wzor", { km: 0, dlugosc: wspolrzedna });
    await firma("rank-inna-najblizej", {
      km: 1,
      dlugosc: wspolrzedna,
      kategoriaId: innaKategoria,
    });
    await firma("rank-daleko", { km: 40, dlugosc: wspolrzedna });
    await firma("rank-blisko", { km: 10, dlugosc: wspolrzedna });
    await firma("rank-srednio", { km: 20, dlugosc: wspolrzedna });
    const k = await klient();
    await zapytanie(k, wzor);
    const [propozycja] = await propozycjeDla(k.email);
    expect(propozycja?.podobne.map((p) => p.nazwa)).toEqual([
      "rank-blisko",
      "rank-srednio",
      "rank-daleko",
    ]);
  });
});

async function losZapytania(id: string) {
  const [wiersz] = await db
    .select({
      idListu: inquiries.idWiadomosciPoczty,
      doreczono: inquiries.doreczonoFirmieO,
      odbito: inquiries.odbitoO,
      powod: inquiries.powodOdbicia,
    })
    .from(inquiries)
    .where(eq(inquiries.id, id));
  return wiersz;
}

describe("los listu do firmy", () => {
  it("nie-moderator nie zapisze losu listu", async () => {
    const k = await klient();
    const id = await zapytanie(k, zapytana, { idWiadomosciPoczty: `los-${k.id}` });
    const wynik = await zapiszLosListuDoFirmy({ rodzaj: "klient", userId: k.id }, `los-${k.id}`, {
      rodzaj: "doreczony",
    });
    expect(wynik).toEqual({ ok: false, powod: "brak-dostepu" });
    expect((await losZapytania(id))?.doreczono).toBeNull();
  });

  it("zdarzenie trafia tylko w zapytanie z tym numerem listu", async () => {
    const k = await klient();
    const trafione = await zapytanie(k, zapytana, { idWiadomosciPoczty: `a-${k.id}` });
    const obok = await zapytanie(k, podobna, { idWiadomosciPoczty: `b-${k.id}` });
    const los = { rodzaj: "doreczony" } as const;

    expect(await zapiszLosListuDoFirmy(MODERATOR, `a-${k.id}`, los)).toEqual({
      ok: true,
      dane: true,
    });
    expect(await zapiszLosListuDoFirmy(MODERATOR, "nieznany", los)).toEqual({
      ok: true,
      dane: false,
    });
    expect((await losZapytania(trafione))?.doreczono).not.toBeNull();
    expect((await losZapytania(obok))?.doreczono).toBeNull();
  });

  it("odbicie wygrywa z doręczeniem w każdej kolejności", async () => {
    const k = await klient();
    const odbity = { rodzaj: "odbity", powod: "Skrzynka nie istnieje" } as const;
    const doreczony = { rodzaj: "doreczony" } as const;
    for (const [nr, kolejnosc] of [
      [odbity, doreczony],
      [doreczony, odbity],
    ].entries()) {
      const idListu = `k${nr}-${k.id}`;
      const id = await zapytanie(k, zapytana, { idWiadomosciPoczty: idListu });
      for (const los of kolejnosc) await zapiszLosListuDoFirmy(MODERATOR, idListu, los);
      const stan = await losZapytania(id);
      expect(stan?.doreczono).toBeNull();
      expect(stan?.odbito).not.toBeNull();
      expect(stan?.powod).toBe("Skrzynka nie istnieje");
    }
  });

  it("nowa wysyłka kasuje los poprzedniego listu", async () => {
    const k = await klient();
    const id = await zapytanie(k, zapytana, {
      idWiadomosciPoczty: `stary-${k.id}`,
      odbitoO: new Date(),
      powodOdbicia: "Skrzynka pełna",
    });
    await zapiszWynikPowiadomieniaFirmy(MODERATOR, id, {
      ok: true,
      odbiorca: "lokal@przyklad.pl",
      idListu: `nowy-${k.id}`,
    });
    expect(await losZapytania(id)).toEqual({
      idListu: `nowy-${k.id}`,
      doreczono: null,
      odbito: null,
      powod: null,
    });
  });
});

describe("webhook Resend", () => {
  const SEKRET = Buffer.from("sekret-webhooka-do-testow").toString("base64");

  async function wyslijZdarzenie(tresc: unknown, sekret = SEKRET): Promise<Response> {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", `whsec_${SEKRET}`);
    const { POST } = await import("@/app/api/webhooks/resend-inbound/route");
    const { NextRequest } = await import("next/server");
    const cialo = JSON.stringify(tresc);
    const id = randomUUID();
    const czas = String(Math.floor(Date.now() / 1000));
    const podpis = createHmac("sha256", Buffer.from(sekret, "base64"))
      .update(`${id}.${czas}.${cialo}`)
      .digest("base64");
    return POST(
      new NextRequest("http://localhost:3000/api/webhooks/resend-inbound", {
        method: "POST",
        body: cialo,
        headers: { "svix-id": id, "svix-timestamp": czas, "svix-signature": `v1,${podpis}` },
      }),
    );
  }

  it("zapisuje odbicie z powodem, a zły podpis odrzuca", async () => {
    const k = await klient();
    const idListu = `webhook-${k.id}`;
    const id = await zapytanie(k, zapytana, { idWiadomosciPoczty: idListu });
    const zdarzenie = {
      type: "email.bounced",
      data: { email_id: idListu, bounce: { message: "Adres nie istnieje", type: "Permanent" } },
    };

    const zly = await wyslijZdarzenie(zdarzenie, Buffer.from("inny").toString("base64"));
    expect(zly.status).toBe(401);
    expect((await losZapytania(id))?.odbito).toBeNull();

    const dobry = await wyslijZdarzenie(zdarzenie);
    expect(dobry.status).toBe(200);
    expect(await dobry.json()).toEqual({ status: "ok", zapisano: true });
    expect((await losZapytania(id))?.powod).toBe("Adres nie istnieje");
  });

  it("doręczenie listu spoza zapytań kończy się bez błędu", async () => {
    const odpowiedz = await wyslijZdarzenie({
      type: "email.delivered",
      data: { email_id: "kod-logowania" },
    });
    expect(odpowiedz.status).toBe(200);
    expect(await odpowiedz.json()).toEqual({ status: "ok", zapisano: false });
  });
});

describe("opiekun klienta", () => {
  async function uruchom(): Promise<void> {
    vi.stubEnv("CRON_SECRET", "sekret-testowy");
    const { GET } = await import("@/app/api/cron/opiekun-klienta/route");
    const odpowiedz = await GET(
      new Request("http://localhost:3000/api/cron/opiekun-klienta", {
        headers: { authorization: "Bearer sekret-testowy" },
      }),
    );
    expect(odpowiedz.status).toBe(200);
  }

  it("wysyła podobne lokale raz, z terminem i liczbą gości w odnośniku", async () => {
    const k = await klient();
    await zapytanie(k, zapytana);
    await uruchom();
    await uruchom();

    const listy = poczta.wyslane.filter(
      (l) => l.do === k.email && l.temat.includes("podobne miejsca"),
    );
    expect(listy).toHaveLength(1);
    expect(listy[0]?.html).toContain(`/f/${ZNACZNIK}-podobna`);
    expect(listy[0]?.html).toContain(dzien(30));
    expect(listy[0]?.html).toContain("80");
  });

  it("nie pisze drugi raz pod adres, od którego list się odbił", async () => {
    const odbita = await firma("odbita", { km: 900 });
    const zdrowa = await firma("zdrowa", { km: 1200 });
    const a = await klient();
    const b = await klient();
    await zapytanie(a, odbita, { godzinTemu: 30, odbitoO: new Date(), powodOdbicia: "brak" });
    const zdroweId = await zapytanie(b, zdrowa, { godzinTemu: 30 });
    await uruchom();

    const [konto] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, wlasciciel));
    const tresci = poczta.wyslane.filter((l) => l.do === konto?.email);
    expect(tresci.some((l) => `${l.temat}${l.html}`.includes("odbita"))).toBe(false);
    expect(tresci.some((l) => `${l.temat}${l.html}`.includes("zdrowa"))).toBe(true);
    expect((await losZapytania(zdroweId))?.idListu).toMatch(/^list-/);
  });
});
