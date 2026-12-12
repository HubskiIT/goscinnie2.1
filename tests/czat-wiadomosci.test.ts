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
  utworzZapytaniaZbiorcze,
  utworzZapytanie,
  wyslijWiadomoscCzatu,
  zapiszOdpowiedzFirmyZMaila,
} from "@/lib/db/queries/zapytania";
import { automationEvents } from "@/lib/db/schema/automatyzacja";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const UTWORZONE_ZAPYTANIA: string[] = [];
const UTWORZONE_ZDARZENIA: string[] = [];
const UTWORZONE_POZYSKANIA: string[] = [];
const UTWORZONE_FIRMY: string[] = [];
const UTWORZENI_UZYTKOWNICY: string[] = [];

afterAll(async () => {
  if (UTWORZONE_ZAPYTANIA.length > 0) {
    await db.delete(inquiries).where(inArray(inquiries.id, UTWORZONE_ZAPYTANIA));
  }
  if (UTWORZONE_ZDARZENIA.length > 0) {
    await db
      .delete(automationEvents)
      .where(inArray(automationEvents.eventKey, UTWORZONE_ZDARZENIA));
  }
  if (UTWORZONE_POZYSKANIA.length > 0) {
    await db.delete(pozyskania).where(inArray(pozyskania.id, UTWORZONE_POZYSKANIA));
  }
  if (UTWORZONE_FIRMY.length > 0) {
    await db.delete(companyMembers).where(inArray(companyMembers.companyId, UTWORZONE_FIRMY));
    await db.delete(companies).where(inArray(companies.id, UTWORZONE_FIRMY));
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

  it("kieruje zapytania do nieprzejętej firmy na e-mail z pozyskania i zapisuje odpowiedź z maila", async () => {
    const [wzorcowa] = await db
      .select({
        cityId: companies.cityId,
      })
      .from(companies)
      .limit(1);
    if (!wzorcowa) throw new Error("Brak firmy wzorcowej w zasiewie.");

    const terazMs = Date.now();
    const [moderator] = await db
      .insert(users)
      .values({
        email: `test-mod-pozyskanie-${terazMs}@przyklad.pl`,
        name: "Moderator Pozyskania",
        role: "moderator",
        emailVerified: true,
      })
      .returning({ id: users.id });
    const [klient] = await db
      .insert(users)
      .values({
        email: `test-klient-nieprzejeta-${terazMs}@przyklad.pl`,
        name: "Klient Pozyskania",
        role: "client",
        emailVerified: true,
      })
      .returning({ id: users.id, email: users.email });
    const [wlascicielPoPrzejeciu] = await db
      .insert(users)
      .values({
        email: `test-nowy-wlasciciel-${terazMs}@przyklad.pl`,
        name: "Nowy Właściciel",
        role: "company_owner",
        emailVerified: true,
      })
      .returning({ id: users.id, email: users.email });
    if (!moderator || !klient || !wlascicielPoPrzejeciu) {
      throw new Error("Nie udało się utworzyć użytkowników testowych.");
    }
    UTWORZENI_UZYTKOWNICY.push(moderator.id, klient.id, wlascicielPoPrzejeciu.id);

    const [firma] = await db
      .insert(companies)
      .values({
        ownerUserId: moderator.id,
        name: "Studio Nieprzejęte Test",
        slug: `studio-nieprzejete-test-${terazMs}`,
        cityId: wzorcowa.cityId,
        point: { lon: 21.0122, lat: 52.2297 },
        description: "Opis testowej firmy z pozyskania.",
        priceFrom: 250_000,
        status: "active",
        kind: "service",
      })
      .returning({ id: companies.id, slug: companies.slug });
    if (!firma) throw new Error("Nie udało się utworzyć firmy testowej.");
    UTWORZONE_FIRMY.push(firma.id);

    const prawdziwyEmailFirmy = `biuro-prawdziwe-${terazMs}@przyklad.pl`;
    const [pozyskanie] = await db
      .insert(pozyskania)
      .values({
        status: "opublikowane",
        zrodloUrl: `https://przyklad.pl/nieprzejeta-${terazMs}`,
        nazwaFirmy: "Studio Nieprzejęte Test",
        kategoria: "fotograf",
        cityId: wzorcowa.cityId,
        email: prawdziwyEmailFirmy,
        opisFirmy: "Opis",
        dodalUserId: moderator.id,
        opublikowanoO: new Date(),
        companyId: firma.id,
      })
      .returning({ id: pozyskania.id });
    if (!pozyskanie) throw new Error("Nie udało się utworzyć pozyskania testowego.");
    UTWORZONE_POZYSKANIA.push(pozyskanie.id);

    const widzKlient: Widz = { rodzaj: "klient", userId: klient.id };
    const widzMod: Widz = { rodzaj: "moderator", userId: moderator.id };

    const pojedyncze = await utworzZapytanie(widzKlient, {
      companySlug: firma.slug,
      imie: "Katarzyna",
      telefon: null,
      dataWydarzenia: "2027-07-10",
      liczbaOsob: 100,
      wiadomosc: "Czy termin 10 lipca jest wolny?",
    });
    expect(pojedyncze.ok).toBe(true);
    if (!pojedyncze.ok) return;
    UTWORZONE_ZAPYTANIA.push(pojedyncze.dane.id);
    expect(pojedyncze.dane.wlascicielEmail).toBe(prawdziwyEmailFirmy);
    expect(pojedyncze.dane.nieprzejetyProfil).toBe(true);

    const zbiorcze = await utworzZapytaniaZbiorcze(widzKlient, {
      companySlugs: [firma.slug],
      imie: "Katarzyna",
      telefon: null,
      dataWydarzenia: "2027-08-15",
      liczbaOsob: null,
      wiadomosc: "Pytanie z krótkiej listy.",
    });
    expect(zbiorcze.ok).toBe(true);
    if (zbiorcze.ok) {
      for (const w of zbiorcze.dane.wyslane) UTWORZONE_ZAPYTANIA.push(w.id);
      expect(zbiorcze.dane.wyslane[0]?.wlascicielEmail).toBe(prawdziwyEmailFirmy);
      expect(zbiorcze.dane.wyslane[0]?.nieprzejetyProfil).toBe(true);
    }

    const dopytanie = await wyslijWiadomoscCzatu(
      widzKlient,
      pojedyncze.dane.id,
      "Proszę o wycenę pakietu.",
      "klient",
    );
    expect(dopytanie.ok).toBe(true);
    if (dopytanie.ok) {
      expect(dopytanie.dane.odbiorcaEmail).toBe(prawdziwyEmailFirmy);
      expect(dopytanie.dane.nieprzejetyProfil).toBe(true);
    }

    expect(
      await zapiszOdpowiedzFirmyZMaila(ANONIM, {
        zapytanieId: pojedyncze.dane.id,
        idZdarzeniaPoczty: `evt-anon-${terazMs}`,
        nadawcaEmail: prawdziwyEmailFirmy,
        tresc: "Próba",
      }),
    ).toEqual({ ok: false, powod: "brak-dostepu" });

    const idZdarzenia = `evt-mail-${terazMs}`;
    UTWORZONE_ZDARZENIA.push(`inbound-email:${idZdarzenia}`);

    const zapisZMaila = await zapiszOdpowiedzFirmyZMaila(widzMod, {
      zapytanieId: pojedyncze.dane.id,
      idZdarzeniaPoczty: idZdarzenia,
      nadawcaEmail: prawdziwyEmailFirmy,
      tresc: "Tak, mamy wolny ten termin. Pakiet od 3500 zł.",
    });
    expect(zapisZMaila.ok).toBe(true);
    if (zapisZMaila.ok) {
      expect(zapisZMaila.dane.zapisano).toBe(true);
      expect(zapisZMaila.dane.nadawcaEmail).toBe(klient.email);
    }

    const duplikat = await zapiszOdpowiedzFirmyZMaila(widzMod, {
      zapytanieId: pojedyncze.dane.id,
      idZdarzeniaPoczty: idZdarzenia,
      nadawcaEmail: prawdziwyEmailFirmy,
      tresc: "Tak, mamy wolny ten termin. Pakiet od 3500 zł.",
    });
    expect(duplikat).toEqual({
      ok: true,
      dane: {
        zapisano: false,
        zapytanieId: pojedyncze.dane.id,
        nadawcaEmail: klient.email,
        firmaNazwa: "Studio Nieprzejęte Test",
        firmaSlug: firma.slug,
      },
    });

    const skrzynka = await pobierzMojeWiadomosci(widzKlient);
    const watek = skrzynka.wyslane.find((w) => w.id === pojedyncze.dane.id);
    expect(watek?.wiadomosciCzatu.at(-1)).toMatchObject({
      odFirmy: true,
      tresc: "Tak, mamy wolny ten termin. Pakiet od 3500 zł.",
    });

    /*
     * Przejęcie profilu odwzorowane JEDNĄ rzeczą, która o nim rozstrzyga:
     * datą w `przejety_o`. Celowo bez wiersza w `company_members`, choć
     * prawdziwe zatwierdzenie wniosku zakłada też członkostwo.
     *
     * Chodzi o izolację bariery. Gdyby zasiew ustawiał oba, test przechodziłby
     * tak samo przy starej regule („ma członka, czyli przejęty”) i przy nowej,
     * więc nie dowodziłby niczego o żadnej z nich. Przy samym `przejety_o`
     * członkostwo wskazuje odwrotnie: nie ma go, a profil ma wyjść przejęty.
     */
    await db
      .update(companies)
      .set({ ownerUserId: wlascicielPoPrzejeciu.id, przejetyO: new Date() })
      .where(eq(companies.id, firma.id));

    const poPrzejeciu = await wyslijWiadomoscCzatu(
      widzKlient,
      pojedyncze.dane.id,
      "Dziękuję, przechodzę do szczegółów.",
      "klient",
    );
    expect(poPrzejeciu.ok).toBe(true);
    if (poPrzejeciu.ok) {
      expect(poPrzejeciu.dane.odbiorcaEmail).toBe(wlascicielPoPrzejeciu.email);
      expect(poPrzejeciu.dane.nieprzejetyProfil).toBe(false);
    }
  });
});
