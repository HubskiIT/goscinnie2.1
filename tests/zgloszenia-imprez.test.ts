/**
 * Zgłoszenia imprez bez konta.
 *
 *   1. Zgłosić może anonim, ale zgłoszenie samo niczego nie publikuje.
 *   2. Czyta je i rozstrzyga wyłącznie moderator.
 *   3. Jedno zgłoszenie daje najwyżej jedną imprezę, także przy dwóch
 *      kliknięciach naraz.
 *   4. Nieudana publikacja oddaje zgłoszenie do kolejki.
 */
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzImpreze } from "@/lib/db/queries/imprezy";
import { znajdzNieprzejetyProfil } from "@/lib/db/queries/kreator";
import { dodajPlakatImprezy } from "@/lib/db/queries/zdjecia";
import {
  odrzucZgloszenieImprezy,
  opublikujZgloszenieImprezy,
  pobierzZgloszeniaImprez,
  zapiszZgloszenieImprezy,
} from "@/lib/db/queries/zgloszenia-imprez";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers, companyPhotos } from "@/lib/db/schema/katalog";
import { users } from "@/lib/db/schema/tozsamosc";
import { zgloszeniaImprez } from "@/lib/db/schema/zgloszenia-imprez";
import type { Widz } from "@/lib/permissions";
import { daneZgloszeniaImprezy } from "@/lib/validators/zgloszenia-imprez";

const ANONIM: Widz = { rodzaj: "anonim" };
const PLAKAT = { sciezka: "zgloszenia/test.webp", szerokosc: 1024, wysokosc: 1536 };

function zaDni(dni: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dni);
  return data.toISOString().slice(0, 10);
}

async function moderator(): Promise<Widz> {
  const [konto] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "moderator"))
    .limit(1);
  if (!konto) throw new Error("Zasiew nie ma moderatora.");
  return { rodzaj: "moderator", userId: konto.id };
}

/** Aktywny lokal z abonamentem: impreza przy nim jest widoczna publicznie. */
async function lokal() {
  const [firma] = await db.select().from(companies).where(eq(companies.slug, "firma-1")).limit(1);
  if (!firma) throw new Error("Zasiew nie ma firmy firma-1.");
  return firma;
}

async function zgloszenie(nazwa: string, plakat: typeof PLAKAT | null = null) {
  const { cityId } = await lokal();
  const zapis = await zapiszZgloszenieImprezy(
    ANONIM,
    {
      nazwaLokalu: "Lokal z testu",
      cityId,
      email: "test@przyklad.pl",
      telefon: null,
      nazwa,
      okazja: "karnawal",
      innaOkazja: null,
      data: zaDni(40),
      godzinaOd: "20:00",
      godzinaDo: null,
      cenaBiletu: 9900,
      opis: "Opis imprezy zgłoszonej w teście, bez konta.",
      menu: "Desery\nPanna cotta",
      dlaDoroslych: false,
    },
    plakat,
  );
  if (!zapis.ok) throw new Error(zapis.powod);
  return zapis.dane.id;
}

async function imprezyONazwie(nazwa: string) {
  return db.select({ id: events.id }).from(events).where(eq(events.name, nazwa));
}

describe("zgłoszenie imprezy bez konta", () => {
  it("anonim zgłasza, a impreza jeszcze nie powstaje", async () => {
    const id = await zgloszenie("Test: zgłoszenie anonima");

    const [wiersz] = await db.select().from(zgloszeniaImprez).where(eq(zgloszeniaImprez.id, id));
    expect(wiersz?.status).toBe("nowe");
    expect(await imprezyONazwie("Test: zgłoszenie anonima")).toHaveLength(0);
  });

  it("listę z adresami e-mail widzi moderator, anonim i firma nie", async () => {
    const dlaModeratora = await pobierzZgloszeniaImprez(await moderator());
    expect(dlaModeratora.ok).toBe(true);
    if (!dlaModeratora.ok) return;
    // Zgłoszenie z zasiewu, nie utworzone przez ten test.
    expect(dlaModeratora.dane.zgloszenia.map((z) => z.email)).toContain("organizator@przyklad.pl");

    const firma = await lokal();
    const widzFirmy: Widz = {
      rodzaj: "firma",
      userId: firma.ownerUserId,
      companyId: firma.id,
      abonament: true,
    } as Widz;
    expect((await pobierzZgloszeniaImprez(ANONIM)).ok).toBe(false);
    expect((await pobierzZgloszeniaImprez(widzFirmy)).ok).toBe(false);
  });

  it("publikacja tworzy widoczną imprezę z menu i plakatem", async () => {
    const id = await zgloszenie("Test: publikacja zgłoszenia", PLAKAT);
    const firma = await lokal();
    const wynik = await opublikujZgloszenieImprezy(await moderator(), id, firma.id);

    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.email).toBe("test@przyklad.pl");

    const impreza = await pobierzImpreze(ANONIM, wynik.dane.slugImprezy);
    expect(impreza?.menu).toBe("Desery\nPanna cotta");

    const [wiersz] = await db.select().from(zgloszeniaImprez).where(eq(zgloszeniaImprez.id, id));
    const [zdjecie] = await db
      .select()
      .from(companyPhotos)
      .where(eq(companyPhotos.eventId, wiersz?.eventId ?? ""));
    expect(zdjecie?.path).toBe(PLAKAT.sciezka);
    expect([zdjecie?.width, zdjecie?.height]).toEqual([1024, 1536]);
  });

  it("dwa kliknięcia naraz dają jedną imprezę", async () => {
    const id = await zgloszenie("Test: podwójne kliknięcie");
    const firma = await lokal();
    const widz = await moderator();
    const wyniki = await Promise.all([
      opublikujZgloszenieImprezy(widz, id, firma.id),
      opublikujZgloszenieImprezy(widz, id, firma.id),
    ]);

    expect(wyniki.filter((w) => w.ok)).toHaveLength(1);
    expect(await imprezyONazwie("Test: podwójne kliknięcie")).toHaveLength(1);
  });

  it("anonim nie opublikuje ani nie odrzuci zgłoszenia", async () => {
    const id = await zgloszenie("Test: obcy decyduje");
    const firma = await lokal();

    expect((await opublikujZgloszenieImprezy(ANONIM, id, firma.id)).ok).toBe(false);
    expect((await odrzucZgloszenieImprezy(ANONIM, id)).ok).toBe(false);
    const [wiersz] = await db.select().from(zgloszeniaImprez).where(eq(zgloszeniaImprez.id, id));
    expect(wiersz?.status).toBe("nowe");
  });

  it("nieudana publikacja oddaje zgłoszenie do kolejki", async () => {
    const id = await zgloszenie("Test: publikacja przy usługodawcy");
    const [uslugodawca] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.kind, "service"), eq(companies.status, "active")))
      .limit(1);
    if (!uslugodawca) throw new Error("Zasiew nie ma aktywnego usługodawcy.");

    const wynik = await opublikujZgloszenieImprezy(await moderator(), id, uslugodawca.id);
    expect(wynik).toEqual({ ok: false, powod: "nie-da-sie-opublikowac" });
    const [wiersz] = await db.select().from(zgloszeniaImprez).where(eq(zgloszeniaImprez.id, id));
    expect(wiersz?.status).toBe("nowe");
  });

  it("formularz wymaga lokalu, miejscowości i adresu e-mail", () => {
    const wynik = daneZgloszeniaImprezy.safeParse({
      nazwa: "Bal karnawałowy",
      okazja: "karnawal",
      data: zaDni(10),
      godzinaOd: "20:00",
      wstep: "wolny",
      opis: "Opis wystarczająco długi, żeby przejść walidację.",
    });
    expect(wynik.success).toBe(false);
    if (wynik.success) return;
    const pola = new Set(wynik.error.issues.map((i) => i.path[0]));
    expect(pola).toEqual(new Set(["nazwaLokalu", "cityId", "email"]));
  });
});

describe("plakat imprezy od lokalu", () => {
  it("lokal dodaje plakat do swojej imprezy, a do cudzej nie", async () => {
    const [czlonek] = await db
      .select({ companyId: companies.id, userId: companyMembers.userId, eventId: events.id })
      .from(events)
      .innerJoin(companies, eq(companies.id, events.companyId))
      .innerJoin(companyMembers, eq(companyMembers.companyId, companies.id))
      .where(eq(events.slug, "zasiew-impreza-widoczna"))
      .limit(1);
    const [obca] = await db
      .select({ id: events.id, companyId: events.companyId })
      .from(events)
      .where(eq(events.slug, "zasiew-impreza-z-przejsciem"))
      .limit(1);
    if (!czlonek || !obca) throw new Error("Zasiew nie ma imprez dwóch lokali.");
    expect(obca.companyId).not.toBe(czlonek.companyId);

    const widz = {
      rodzaj: "firma",
      userId: czlonek.userId,
      companyId: czlonek.companyId,
      abonament: true,
    } as Widz;
    const zdjecie = () => ({ ...PLAKAT, kluczWysylki: crypto.randomUUID() });

    const swoja = await dodajPlakatImprezy(widz, czlonek.companyId, czlonek.eventId, zdjecie());
    const cudza = await dodajPlakatImprezy(widz, czlonek.companyId, obca.id, zdjecie());
    expect(swoja.ok).toBe(true);
    expect(cudza.ok).toBe(false);

    if (swoja.ok) {
      await db
        .update(companyPhotos)
        .set({ archivedAt: new Date() })
        .where(eq(companyPhotos.id, swoja.dane.id));
    }
  });
});

describe("profil czekający na właściciela", () => {
  it("kreator znajduje nieprzejęty lokal, a przejętego nie wskazuje", async () => {
    const [wolny] = await db
      .select()
      .from(companies)
      .where(and(eq(companies.status, "active"), isNull(companies.przejetyO)))
      .limit(1);
    const [zajety] = await db
      .select()
      .from(companies)
      .where(and(eq(companies.status, "active"), isNotNull(companies.przejetyO)))
      .limit(1);
    if (!wolny || !zajety) throw new Error("Zasiew nie ma obu stanów przejęcia.");

    const znaleziony = await znajdzNieprzejetyProfil(
      ANONIM,
      ` ${wolny.name.toUpperCase()} `,
      wolny.cityId,
    );
    expect(znaleziony).not.toBeNull();
    expect(await znajdzNieprzejetyProfil(ANONIM, zajety.name, zajety.cityId)).toBeNull();
  });
});

afterAll(async () => {
  // Testowe imprezy schodzą z zapowiedzi, żeby nie zmieniać wyników innych plików.
  const wczoraj = zaDni(-1);
  const testowe = await db
    .select({ eventId: zgloszeniaImprez.eventId })
    .from(zgloszeniaImprez)
    .where(isNotNull(zgloszeniaImprez.eventId));
  for (const { eventId } of testowe) {
    if (eventId) await db.update(events).set({ eventDate: wczoraj }).where(eq(events.id, eventId));
  }
});
