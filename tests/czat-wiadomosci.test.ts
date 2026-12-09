/**
 * Testy integracyjne zapisywanego czatu pod zapytaniami do firm (`inquiry_messages`):
 *   1. Utworzenie zapytania zapisuje pierwszą wiadomość w historii czatu.
 *   2. Firma i klient mogą wielokrotnie wymieniać wiadomości w ramach wątku.
 *   3. Osoba trzecia i anonim dostają odmowę dostępu.
 */
import { eq, inArray, ne } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  pobierzMojeWiadomosci,
  utworzZapytanie,
  wyslijWiadomoscCzatu,
} from "@/lib/db/queries/zapytania";
import { companies } from "@/lib/db/schema/katalog";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const UTWORZONE_ZAPYTANIA: string[] = [];
const UTWORZENI_UZYTKOWNICY: string[] = [];

afterAll(async () => {
  if (UTWORZONE_ZAPYTANIA.length > 0) {
    await db.delete(inquiries).where(inArray(inquiries.id, UTWORZONE_ZAPYTANIA));
  }
  if (UTWORZENI_UZYTKOWNICY.length > 0) {
    await db.delete(users).where(inArray(users.id, UTWORZENI_UZYTKOWNICY));
  }
});

describe("zapisywany czat zapytań do firm", () => {
  it("zapisuje kolejne wiadomości po obu stronach rozmowy i blokuje osoby trzecie", async () => {
    const [firma] = await db
      .select({
        id: companies.id,
        slug: companies.slug,
        ownerUserId: companies.ownerUserId,
      })
      .from(companies)
      .where(ne(companies.status, "suspended"))
      .limit(1);

    if (!firma) throw new Error("Brak aktywnej firmy w zasiewie.");

    const [klient] = await db
      .insert(users)
      .values({
        email: `test-czat-klient-${Date.now()}@przyklad.pl`,
        name: "Klient Czat",
        role: "client",
        emailVerified: true,
      })
      .returning({ id: users.id });
    if (!klient) throw new Error("Nie udało się utworzyć klienta testowego.");
    UTWORZENI_UZYTKOWNICY.push(klient.id);

    const [obcy] = await db
      .insert(users)
      .values({
        email: `test-czat-obcy-${Date.now()}@przyklad.pl`,
        name: "Obcy Użytkownik",
        role: "client",
        emailVerified: true,
      })
      .returning({ id: users.id });
    if (!obcy) throw new Error("Nie udało się utworzyć obcego użytkownika.");
    UTWORZENI_UZYTKOWNICY.push(obcy.id);

    const widzKlient: Widz = { rodzaj: "klient", userId: klient.id };
    const widzObcy: Widz = { rodzaj: "klient", userId: obcy.id };
    const widzFirma: Widz = {
      rodzaj: "firma",
      userId: firma.ownerUserId,
      companyId: firma.id,
      abonament: false,
    };

    const start = await utworzZapytanie(widzKlient, {
      companySlug: firma.slug,
      imie: "Anna",
      telefon: null,
      dataWydarzenia: null,
      liczbaOsob: 80,
      wiadomosc: "Dzień dobry, czy macie wolny termin w czerwcu?",
    });

    expect(start.ok).toBe(true);
    if (!start.ok) return;
    UTWORZONE_ZAPYTANIA.push(start.dane.id);

    const odp1 = await wyslijWiadomoscCzatu(
      widzFirma,
      start.dane.id,
      "Tak, 14 czerwca jest jeszcze wolny.",
      "firma",
    );
    expect(odp1.ok).toBe(true);

    const odp2 = await wyslijWiadomoscCzatu(
      widzKlient,
      start.dane.id,
      "Świetnie, czy w cenie jest nagłośnienie?",
      "klient",
      "2027-06-14",
    );
    expect(odp2.ok).toBe(true);

    const odp3 = await wyslijWiadomoscCzatu(
      widzFirma,
      start.dane.id,
      "Tak, pełne nagłośnienie i oświetlenie jest w pakiecie.",
      "firma",
    );
    expect(odp3.ok).toBe(true);

    expect(await wyslijWiadomoscCzatu(ANONIM, start.dane.id, "Próba anonima")).toEqual({
      ok: false,
      powod: "brak-dostepu",
    });
    expect(await wyslijWiadomoscCzatu(widzObcy, start.dane.id, "Próba obcego")).toEqual({
      ok: false,
      powod: "brak-dostepu",
    });

    const skrzynkaKlienta = await pobierzMojeWiadomosci(widzKlient);
    const watekKlienta = skrzynkaKlienta.wyslane.find((w) => w.id === start.dane.id);
    expect(watekKlienta).toBeDefined();
    expect(watekKlienta?.wiadomosciCzatu.map((m) => [m.odFirmy, m.tresc])).toEqual([
      [false, "Dzień dobry, czy macie wolny termin w czerwcu?"],
      [true, "Tak, 14 czerwca jest jeszcze wolny."],
      [false, "Świetnie, czy w cenie jest nagłośnienie?"],
      [true, "Tak, pełne nagłośnienie i oświetlenie jest w pakiecie."],
    ]);

    const skrzynkaFirmy = await pobierzMojeWiadomosci(widzFirma);
    const watekFirmy = skrzynkaFirmy.otrzymane.find((w) => w.id === start.dane.id);
    expect(watekFirmy?.wiadomosciCzatu).toHaveLength(4);

    const [zBazy] = await db
      .select({
        replyText: inquiries.replyText,
        repliedAt: inquiries.repliedAt,
        eventDate: inquiries.eventDate,
      })
      .from(inquiries)
      .where(eq(inquiries.id, start.dane.id))
      .limit(1);
    expect(zBazy?.replyText).toBe("Tak, 14 czerwca jest jeszcze wolny.");
    expect(zBazy?.repliedAt).not.toBeNull();
    expect(zBazy?.eventDate).toBe("2027-06-14");
  });
});
