/**
 * Import imprez do lokali z katalogu: cały plik albo nic, bez duplikatów.
 *
 * Działa na lokalach z zasiewu (firma-2 aktywna, jedna w stanie szkicu).
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { and, eq, inArray } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { events } from "@/lib/db/schema/imprezy";
import { companies, eventTypes } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { users } from "@/lib/db/schema/tozsamosc";
import { importujImprezy } from "@/lib/imprezy/import";
import type { Widz } from "@/lib/permissions";

const NAZWA = `Bal testowy importu ${Date.now()}`;
const LOKAL = "firma-2";
let moderator: Widz;

function wpis(zmiany: Record<string, unknown> = {}) {
  return {
    lokal: LOKAL,
    nazwa: NAZWA,
    okazja: "karnawal",
    data: new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10),
    godzinaOd: "20:00",
    godzinaDo: null,
    cena: 290,
    opis: "Bal karnawałowy z kolacją, muzyką DJ-a i konkursem na najlepszy strój.",
    zrodloUrl: "https://przyklad.pl/bal",
    ...zmiany,
  };
}

async function zapisane() {
  return db
    .select({
      id: events.id,
      cena: events.ticketPrice,
      okazja: eventTypes.slug,
      lokal: companies.slug,
      dlaDoroslych: events.adultsOnly,
    })
    .from(events)
    .innerJoin(eventTypes, eq(eventTypes.id, events.eventTypeId))
    .innerJoin(companies, eq(companies.id, events.companyId))
    .where(eq(events.name, NAZWA));
}

beforeAll(async () => {
  const [konto] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "moderator"))
    .limit(1);
  if (!konto) throw new Error("Zasiew nie ma moderatora.");
  moderator = { rodzaj: "moderator", userId: konto.id };
});

afterEach(async () => {
  const ids = (await zapisane()).map((i) => i.id);
  if (ids.length === 0) return;
  await db.delete(moderationSubmissions).where(inArray(moderationSubmissions.subjectId, ids));
  await db.delete(events).where(inArray(events.id, ids));
});

describe("import imprez", () => {
  it("dodaje imprezę do lokalu z zasiewu, od razu zatwierdzoną, z ceną w groszach", async () => {
    const wynik = await importujImprezy(moderator, [wpis({ dlaDoroslych: true })], {
      naSucho: false,
    });
    expect(wynik.ok && wynik.dodane).toHaveLength(1);

    const [impreza] = await zapisane();
    expect(impreza).toMatchObject({
      cena: 29_000,
      okazja: "karnawal",
      lokal: LOKAL,
      dlaDoroslych: true,
    });
    const zgody = await db
      .select({ status: moderationSubmissions.status })
      .from(moderationSubmissions)
      .where(
        and(
          eq(moderationSubmissions.subjectKind, "event"),
          eq(moderationSubmissions.subjectId, impreza?.id ?? ""),
        ),
      );
    expect(zgody).toEqual([{ status: "approved" }]);
  });

  it("na sucho niczego nie zapisuje", async () => {
    const wynik = await importujImprezy(moderator, [wpis()], { naSucho: true });
    expect(wynik.ok && wynik.dodane).toHaveLength(1);
    expect(await zapisane()).toEqual([]);
  });

  it("drugi raz tego samego nie doda, także przy innej wielkości liter", async () => {
    await importujImprezy(moderator, [wpis()], { naSucho: false });
    const drugi = await importujImprezy(moderator, [wpis({ nazwa: NAZWA.toUpperCase() })], {
      naSucho: false,
    });
    expect(drugi).toMatchObject({ ok: true, dodane: [], pominiete: [{ data: wpis().data }] });
  });

  it("powtórzenie w jednym pliku też jest duplikatem", async () => {
    const wynik = await importujImprezy(moderator, [wpis(), wpis()], { naSucho: false });
    expect(wynik.ok && wynik.pominiete).toHaveLength(1);
    expect(await zapisane()).toHaveLength(1);
  });

  it("jeden błędny wpis zatrzymuje cały plik", async () => {
    const wynik = await importujImprezy(moderator, [wpis(), wpis({ godzinaOd: "wieczorem" })], {
      naSucho: false,
    });
    expect(wynik.ok).toBe(false);
    expect(await zapisane()).toEqual([]);
  });

  it.each([
    ["literówka w nazwie pola", { cenaBiletu: 100 }],
    ["cena zero", { cena: 0 }],
    ["nieznany lokal", { lokal: "nie-ma-takiego" }],
    ["okazja prywatna", { okazja: "stypa" }],
  ])("odrzuca: %s", async (_opis, zmiany) => {
    const wynik = await importujImprezy(moderator, [wpis(zmiany)], { naSucho: true });
    expect(wynik.ok).toBe(false);
  });

  it("nie dodaje imprezy usługodawcy ani lokalowi, który nie jest aktywny", async () => {
    const [usluga] = await db
      .select({ slug: companies.slug })
      .from(companies)
      .where(and(eq(companies.kind, "service"), eq(companies.status, "active")))
      .limit(1);
    const [szkic] = await db
      .select({ slug: companies.slug })
      .from(companies)
      .where(and(eq(companies.kind, "venue"), eq(companies.status, "draft")))
      .limit(1);
    if (!usluga || !szkic) throw new Error("Zasiew jest niepełny.");
    for (const lokal of [usluga.slug, szkic.slug]) {
      const wynik = await importujImprezy(moderator, [wpis({ lokal })], { naSucho: true });
      expect(wynik.ok, lokal).toBe(false);
    }
  });

  it("klientowi odmawia", async () => {
    const wynik = await importujImprezy(
      { rodzaj: "klient", userId: "00000000-0000-4000-8000-000000000001" },
      [wpis()],
      { naSucho: true },
    );
    expect(wynik).toEqual({ ok: false, bledy: ["Odmowa: brak-dostepu."] });
  });
});
