/**
 * Testy integracyjne automatyzacji obsługi klienta:
 *   1. Auto-moderacja czystych zleceń vs zatrzymywanie zleceń z telefonem w kolejce.
 *   2. Zbiorcze wysyłanie zapytań do wielu obiektów z krótkiej listy.
 *   3. Idempotencja i kontrola dostępu w `lib/db/queries/automatyzacja.ts`.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { zarezerwujZdarzenieAutomatyzacji } from "@/lib/db/queries/automatyzacja";
import { pobierzListeZlecen, utworzZlecenie } from "@/lib/db/queries/requests";
import { utworzZapytaniaZbiorcze } from "@/lib/db/queries/zapytania";
import { automationEvents } from "@/lib/db/schema/automatyzacja";
import { cities } from "@/lib/db/schema/geografia";
import { requests } from "@/lib/db/schema/gielda";
import { companies } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const MODERATOR: Widz = {
  rodzaj: "moderator",
  userId: "00000000-0000-4000-8000-000000000099",
};

const UTWORZONE_ZLECENIA: string[] = [];
const UTWORZONE_ZAPYTANIA: string[] = [];
const UTWORZONE_KLUCZE: string[] = [];

function jutrzejszaData(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 45);
  return d.toISOString().slice(0, 10);
}

async function swiezyKlientZZasiewu(): Promise<Widz> {
  const [klient] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.role, "client"),
        sql`not exists (
          select 1 from ${requests} where ${requests.authorUserId} = ${users.id}
        )`,
      ),
    )
    .limit(1);

  if (klient) return { rodzaj: "klient", userId: klient.id };

  const [nowy] = await db
    .insert(users)
    .values({
      email: `test-auto-klient-${Date.now()}@przyklad.pl`,
      name: "Klient Testowy",
      role: "client",
      emailVerified: true,
    })
    .returning({ id: users.id });
  if (!nowy) throw new Error("Nie udało się utworzyć klienta testowego.");
  return { rodzaj: "klient", userId: nowy.id };
}

async function miejscowoscZZasiewu(): Promise<string> {
  const [miasto] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(sql`${cities.point} is not null`)
    .limit(1);
  if (!miasto) throw new Error("Brak miejscowości ze współrzędnymi w zasiewie.");
  return miasto.id;
}

afterAll(async () => {
  if (UTWORZONE_ZLECENIA.length > 0) {
    await db
      .delete(moderationSubmissions)
      .where(
        and(
          eq(moderationSubmissions.subjectKind, "request"),
          inArray(moderationSubmissions.subjectId, UTWORZONE_ZLECENIA),
        ),
      );
    await db.delete(requests).where(inArray(requests.id, UTWORZONE_ZLECENIA));
  }
  if (UTWORZONE_ZAPYTANIA.length > 0) {
    await db.delete(inquiries).where(inArray(inquiries.id, UTWORZONE_ZAPYTANIA));
  }
  if (UTWORZONE_KLUCZE.length > 0) {
    await db.delete(automationEvents).where(inArray(automationEvents.eventKey, UTWORZONE_KLUCZE));
  }
});

describe("automatyzacja obsługi klienta", () => {
  it("czyste zlecenie przechodzi auto-akceptację, a zlecenie z telefonem trafia do kolejki", async () => {
    const widz = await swiezyKlientZZasiewu();
    const cityId = await miejscowoscZZasiewu();

    const czyste = await utworzZlecenie(widz, {
      okazja: "komunia",
      innaOkazja: null,
      dataWydarzenia: jutrzejszaData(),
      liczbaOsob: 40,
      cityId,
      opis: "Szukamy kameralnej sali z ogrodem na przyjęcie komunijne dla rodziny.",
      budzetMin: 800000,
      budzetMax: 1200000,
    });

    expect(czyste.ok).toBe(true);
    if (!czyste.ok) return;
    UTWORZONE_ZLECENIA.push(czyste.dane.id);
    expect(czyste.dane.zaakceptowane).toBe(true);

    const zTelefonem = await utworzZlecenie(widz, {
      okazja: "wesele",
      innaOkazja: null,
      dataWydarzenia: jutrzejszaData(),
      liczbaOsob: 90,
      cityId,
      opis: "Proszę dzwonić bezpośrednio pod numer 600 700 800, szukamy sali na wesele.",
      budzetMin: null,
      budzetMax: null,
    });

    expect(zTelefonem.ok).toBe(true);
    if (!zTelefonem.ok) return;
    UTWORZONE_ZLECENIA.push(zTelefonem.dane.id);
    expect(zTelefonem.dane.zaakceptowane).toBe(false);

    const jawnaLista = await pobierzListeZlecen(ANONIM, { limit: 100, offset: 0 });
    const widoczneId = jawnaLista.map((z) => z.id);
    expect(widoczneId).toContain(czyste.dane.id);
    expect(widoczneId).not.toContain(zTelefonem.dane.id);
  });

  it("utworzZapytaniaZbiorcze wysyła zapytania do wielu firm z zasiewu i odmawia anonimowi", async () => {
    const aktywneFirmy = await db
      .select({ slug: companies.slug })
      .from(companies)
      .where(eq(companies.status, "active"))
      .limit(2);

    expect(aktywneFirmy.length).toBeGreaterThan(0);
    const slugi = aktywneFirmy.map((f) => f.slug);

    const odmowaAnonima = await utworzZapytaniaZbiorcze(ANONIM, {
      companySlugs: slugi,
      imie: "Anna",
      telefon: null,
      dataWydarzenia: jutrzejszaData(),
      liczbaOsob: 50,
      wiadomosc: "Dzień dobry, pytam o wolny termin i orientacyjną wycenę menu.",
    });
    expect(odmowaAnonima.ok).toBe(false);

    const widz = await swiezyKlientZZasiewu();
    const zapis = await utworzZapytaniaZbiorcze(widz, {
      companySlugs: slugi,
      imie: "Anna",
      telefon: "500600700",
      dataWydarzenia: jutrzejszaData(),
      liczbaOsob: 50,
      wiadomosc: "Dzień dobry, pytam o wolny termin i orientacyjną wycenę menu.",
    });

    expect(zapis.ok).toBe(true);
    if (!zapis.ok) return;
    for (const w of zapis.dane.wyslane) UTWORZONE_ZAPYTANIA.push(w.id);
    expect(zapis.dane.wyslane.length).toBe(slugi.length);
  });

  it("zarezerwujZdarzenieAutomatyzacji jest idempotentne i odmawia nie-moderatorom", async () => {
    const klient = await swiezyKlientZZasiewu();
    const klucz = `test-idempotencja:${Date.now()}`;
    UTWORZONE_KLUCZE.push(klucz);

    const odmowa = await zarezerwujZdarzenieAutomatyzacji(klient, klucz);
    expect(odmowa).toEqual({ ok: false, powod: "brak-dostepu" });

    const pierwsze = await zarezerwujZdarzenieAutomatyzacji(MODERATOR, klucz);
    expect(pierwsze).toEqual({ ok: true, dane: true });

    const drugie = await zarezerwujZdarzenieAutomatyzacji(MODERATOR, klucz);
    expect(drugie).toEqual({ ok: true, dane: false });
  });
});
