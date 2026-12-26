/**
 * Kto dostaje zapytanie klienta: lokal z ogłoszenia czy właściciel konta.
 *
 * Reguła. Profil założony przez moderację z pozyskania nie jest przejęty,
 * dopóki nie stanie za nim człowiek z firmy. Zapytanie o taki profil idzie
 * na adres lokalu z `pozyskania.email`, z flagą `nieprzejetyProfil`, która
 * dokłada do listu zaproszenie do bezpłatnego przejęcia profilu. Po przejęciu
 * zapytania idą na konto właściciela i zaproszenie znika.
 *
 * Bariery i test padający po zdjęciu każdej z osobna:
 *
 *   A. `companies.przejety_o` rozstrzyga o przejęciu w `lib/db/odbiorcy-firm.ts`
 *      → „wpis z pozyskania dostaje zapytanie na adres lokalu”
 *      → „członkostwo moderatora z publikacji nie czyni profilu przejętym”
 *   B. kreator i zatwierdzony wniosek ustawiają `przejety_o`
 *      → „profil z kreatora dostaje zapytanie na konto właściciela”
 *      → „zatwierdzony wniosek przekierowuje zapytania do właściciela”
 *
 * Bariera A jest tu najważniejsza i ma osobny test na wprost tego błędu,
 * który ją powołał: publikacja pozyskania wstawia moderatorowi członkostwo,
 * więc dopóki o przejęciu rozstrzygała obecność członka, cały katalog
 * wyglądał na przejęty i żadne zapytanie nie dotarło do żadnego lokalu.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzNiepowiadomioneZapytaniaDoPonowienia } from "@/lib/db/queries/automatyzacja";
import { pobierzProfilFirmy } from "@/lib/db/queries/firmy";
import { rozstrzygnijPrzejecie } from "@/lib/db/queries/moderacja";
import { opublikujPozyskanie } from "@/lib/db/queries/pozyskania";
import { pobierzDopasowaneFirmyDoZlecenia } from "@/lib/db/queries/requests";
import {
  utworzZapytaniaZbiorcze,
  utworzZapytanie,
  wyslijWiadomoscCzatu,
  zapiszWynikPowiadomieniaFirmy,
} from "@/lib/db/queries/zapytania";
import { subscriptions } from "@/lib/db/schema/abonament";
import { cities } from "@/lib/db/schema/geografia";
import { requests } from "@/lib/db/schema/gielda";
import {
  categories,
  companies,
  companyCategories,
  companyClaims,
  companyMembers,
  eventTypes,
} from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";

const UTWORZONE_FIRMY: string[] = [];
const UTWORZONE_POZYSKANIA: string[] = [];
const UTWORZONE_ZAPYTANIA: string[] = [];
const UTWORZONE_ZLECENIA: string[] = [];
const UTWORZENI_UZYTKOWNICY: string[] = [];

afterAll(async () => {
  if (UTWORZONE_ZLECENIA.length > 0) {
    await db.delete(requests).where(inArray(requests.id, UTWORZONE_ZLECENIA));
  }
  if (UTWORZONE_ZAPYTANIA.length > 0) {
    await db.delete(inquiries).where(inArray(inquiries.id, UTWORZONE_ZAPYTANIA));
  }
  if (UTWORZONE_POZYSKANIA.length > 0) {
    await db.delete(pozyskania).where(inArray(pozyskania.id, UTWORZONE_POZYSKANIA));
  }
  if (UTWORZONE_FIRMY.length > 0) {
    await db.delete(companyClaims).where(inArray(companyClaims.companyId, UTWORZONE_FIRMY));
    await db.delete(companyMembers).where(inArray(companyMembers.companyId, UTWORZONE_FIRMY));
    await db.delete(companyCategories).where(inArray(companyCategories.companyId, UTWORZONE_FIRMY));
    await db.delete(subscriptions).where(inArray(subscriptions.companyId, UTWORZONE_FIRMY));
    await db
      .delete(moderationSubmissions)
      .where(inArray(moderationSubmissions.subjectId, UTWORZONE_FIRMY));
    await db.delete(companies).where(inArray(companies.id, UTWORZONE_FIRMY));
  }
  if (UTWORZENI_UZYTKOWNICY.length > 0) {
    await db.delete(users).where(inArray(users.id, UTWORZENI_UZYTKOWNICY));
  }
});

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

/** Publikuje świeże pozyskanie i zwraca firmę, którą z niego założyła moderacja. */
async function opublikujSwiezePozyskanie(
  widzMod: Widz,
  email: string,
): Promise<{ companyId: string; slug: string }> {
  const [swidnica] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.slug, "swidnica"))
    .limit(1);
  if (!swidnica) throw new Error("Zasiew nie ma Świdnicy.");

  const znacznik = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const [wpis] = await db
    .insert(pozyskania)
    .values({
      status: "nowe",
      zrodloUrl: `https://przyklad.pl/ogloszenie/odbiorcy-${znacznik}`,
      nazwaFirmy: `Sala Odbiorców ${znacznik}`,
      kategoria: "sala-weselna",
      cityId: swidnica.id,
      email,
      opisFirmy: "Sala na sto osób, własna kuchnia, parking przy wejściu.",
      dodalUserId: widzMod.rodzaj === "moderator" ? widzMod.userId : "",
    })
    .returning({ id: pozyskania.id });
  if (!wpis) throw new Error("Nie powstało pozyskanie testowe.");
  UTWORZONE_POZYSKANIA.push(wpis.id);

  const publikacja = await opublikujPozyskanie(widzMod, wpis.id);
  expect(publikacja.ok).toBe(true);
  if (!publikacja.ok) throw new Error(`Publikacja odmówiła: ${publikacja.powod}`);

  const [firma] = await db
    .select({ id: companies.id, slug: companies.slug })
    .from(companies)
    .where(eq(companies.id, publikacja.dane.companyId))
    .limit(1);
  if (!firma) throw new Error("Publikacja nie założyła firmy.");
  UTWORZONE_FIRMY.push(firma.id);

  return { companyId: firma.id, slug: firma.slug };
}

describe("odbiorca zapytania o profil firmy", () => {
  it("wpis z pozyskania dostaje zapytanie na adres lokalu, nie na konto właściciela technicznego", async () => {
    const widzKlient = await klient();

    /*
     * Wpis z zasiewu, nie zbudowany tym testem. „Sala Milcząca” ma
     * opublikowane pozyskanie z adresem `biuro@sala-milczaca.przyklad.pl`
     * i puste `przejety_o`, czyli dokładnie stan dwustu pięćdziesięciu
     * wpisów z produkcji.
     */
    const zapytanie = await utworzZapytanie(widzKlient, {
      companySlug: "lokal-bez-szczegolow",
      imie: "Marcin",
      telefon: "501233313",
      dataWydarzenia: "2027-12-31",
      liczbaOsob: 8,
      wiadomosc: "Pytam o wolne miejsca na Sylwestra i warunki rezerwacji.",
    });

    expect(zapytanie.ok).toBe(true);
    if (!zapytanie.ok) return;
    UTWORZONE_ZAPYTANIA.push(zapytanie.dane.id);

    expect(zapytanie.dane.wlascicielEmail).toBe("biuro@sala-milczaca.przyklad.pl");
    expect(zapytanie.dane.nieprzejetyProfil).toBe(true);
  });

  it("profil z prawdziwym właścicielem dostaje zapytanie na jego konto", async () => {
    const widzKlient = await klient();

    /*
     * Instancja pozytywna do testu wyżej. Bez niej „ten wpis nie idzie
     * na konto właściciela” i „nigdzie nic nie idzie na konto właściciela”
     * dawałyby ten sam wynik. „Hotel Trzy Sale” ma w zasiewie właściciela
     * z członkostwem i wypełnione `przejety_o`.
     */
    const [hotel] = await db
      .select({ id: companies.id, ownerUserId: companies.ownerUserId })
      .from(companies)
      .where(eq(companies.slug, "hotel-trzy-sale"))
      .limit(1);
    if (!hotel) throw new Error("Zasiew nie ma hotelu z salami.");

    const [wlasciciel] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, hotel.ownerUserId))
      .limit(1);
    if (!wlasciciel) throw new Error("Hotel z zasiewu nie ma właściciela.");

    const zapytanie = await utworzZapytanie(widzKlient, {
      companySlug: "hotel-trzy-sale",
      imie: "Marcin",
      telefon: null,
      dataWydarzenia: "2027-09-18",
      liczbaOsob: 40,
      wiadomosc: "Szukam sali konferencyjnej na czterdzieści osób.",
    });

    expect(zapytanie.ok).toBe(true);
    if (!zapytanie.ok) return;
    UTWORZONE_ZAPYTANIA.push(zapytanie.dane.id);

    expect(zapytanie.dane.wlascicielEmail).toBe(wlasciciel.email);
    expect(zapytanie.dane.nieprzejetyProfil).toBe(false);
  });

  it("członkostwo moderatora z publikacji pozyskania nie czyni profilu przejętym", async () => {
    const widzMod = await moderator();
    const widzKlient = await klient();
    const emailLokalu = `biuro-odbiorcy-${Date.now()}@przyklad.pl`;

    const firma = await opublikujSwiezePozyskanie(widzMod, emailLokalu);

    /*
     * Sedno błędu, który powołał tę barierę: publikacja NAPRAWDĘ wstawia
     * moderatorowi członkostwo i ma je wstawiać, bo bez dostępu do panelu
     * nie ma czym poprawić opisu. Sprawdzamy to wprost, żeby test nie
     * przechodził przez przypadek, gdyby publikacja kiedyś przestała
     * zakładać członkostwo: wtedy ma tu paść i wymusić rozmowę.
     */
    if (widzMod.rodzaj !== "moderator") throw new Error("Widz moderatora się rozjechał.");
    const czlonkostwa = await db
      .select({ id: companyMembers.id })
      .from(companyMembers)
      .where(
        and(
          eq(companyMembers.companyId, firma.companyId),
          eq(companyMembers.userId, widzMod.userId),
        ),
      );
    expect(czlonkostwa).toHaveLength(1);

    const zapytanie = await utworzZapytanie(widzKlient, {
      companySlug: firma.slug,
      imie: "Marcin",
      telefon: null,
      dataWydarzenia: "2027-06-12",
      liczbaOsob: 80,
      wiadomosc: "Czy czerwcowy termin jest jeszcze wolny?",
    });

    expect(zapytanie.ok).toBe(true);
    if (!zapytanie.ok) return;
    UTWORZONE_ZAPYTANIA.push(zapytanie.dane.id);

    // Mimo członkostwa moderatora zapytanie idzie do lokalu.
    expect(zapytanie.dane.wlascicielEmail).toBe(emailLokalu);
    expect(zapytanie.dane.nieprzejetyProfil).toBe(true);
  });

  it("zatwierdzony wniosek o przejęcie przekierowuje zapytania do właściciela", async () => {
    const widzMod = await moderator();
    const widzKlient = await klient();
    const emailLokalu = `biuro-przed-przejeciem-${Date.now()}@przyklad.pl`;

    const firma = await opublikujSwiezePozyskanie(widzMod, emailLokalu);

    const [wlascicielDocelowy] = await db
      .insert(users)
      .values({
        email: `wlasciciel-po-przejeciu-${Date.now()}@przyklad.pl`,
        name: "Właściciel Po Przejęciu",
        role: "company_owner",
        emailVerified: true,
      })
      .returning({ id: users.id, email: users.email });
    if (!wlascicielDocelowy) throw new Error("Nie powstał użytkownik testowy.");
    UTWORZENI_UZYTKOWNICY.push(wlascicielDocelowy.id);

    const zapytanie = await utworzZapytanie(widzKlient, {
      companySlug: firma.slug,
      imie: "Marcin",
      telefon: null,
      dataWydarzenia: "2027-05-08",
      liczbaOsob: 60,
      wiadomosc: "Proszę o ofertę na majowy termin.",
    });
    expect(zapytanie.ok).toBe(true);
    if (!zapytanie.ok) return;
    UTWORZONE_ZAPYTANIA.push(zapytanie.dane.id);
    expect(zapytanie.dane.nieprzejetyProfil).toBe(true);

    const [wniosek] = await db
      .insert(companyClaims)
      .values({
        companyId: firma.companyId,
        userId: wlascicielDocelowy.id,
        uzasadnienie: "To moja sala, prowadzę ją od ośmiu lat.",
      })
      .returning({ id: companyClaims.id });
    if (!wniosek) throw new Error("Nie powstał wniosek o przejęcie.");

    const decyzja = await rozstrzygnijPrzejecie(widzMod, wniosek.id, "zatwierdz");
    expect(decyzja.ok).toBe(true);

    const [poPrzejeciu] = await db
      .select({ przejetyO: companies.przejetyO })
      .from(companies)
      .where(eq(companies.id, firma.companyId))
      .limit(1);
    expect(poPrzejeciu?.przejetyO).not.toBeNull();

    const kolejnaWiadomosc = await wyslijWiadomoscCzatu(
      widzKlient,
      zapytanie.dane.id,
      "Dziękuję, przechodzę do szczegółów.",
      "klient",
    );

    expect(kolejnaWiadomosc.ok).toBe(true);
    if (!kolejnaWiadomosc.ok) return;
    expect(kolejnaWiadomosc.dane.odbiorcaEmail).toBe(wlascicielDocelowy.email);
    expect(kolejnaWiadomosc.dane.nieprzejetyProfil).toBe(false);
  });

  it("nieprzejęty wpis bez adresu e-mail w pozyskaniu odmawia zapytania zamiast pisać do moderatora", async () => {
    const widzKlient = await klient();

    /*
     * Rekordy z zasiewu:
     * - `lokal-bez-noclegu` ma `przejety_o = null` i brak adresu e-mail w `pozyskania`,
     * - `lokal-bez-szczegolow` (instancja pozytywna) ma `przejety_o = null` i adres w `pozyskania`,
     * - `hotel-trzy-sale` (instancja pozytywna) ma wypełnione `przejety_o`.
     */
    const profilBezAdresu = await pobierzProfilFirmy({ rodzaj: "anonim" }, "lokal-bez-noclegu");
    const profilZAdresem = await pobierzProfilFirmy({ rodzaj: "anonim" }, "lokal-bez-szczegolow");
    const profilPrzejety = await pobierzProfilFirmy({ rodzaj: "anonim" }, "hotel-trzy-sale");

    expect(profilBezAdresu?.przyjmujeZapytania).toBe(false);
    expect(profilZAdresem?.przyjmujeZapytania).toBe(true);
    expect(profilPrzejety?.przyjmujeZapytania).toBe(true);

    const odmowa = await utworzZapytanie(widzKlient, {
      companySlug: "lokal-bez-noclegu",
      imie: "Marcin",
      telefon: null,
      dataWydarzenia: "2027-08-21",
      liczbaOsob: 50,
      wiadomosc: "Czy sierpień jest dostępny?",
    });

    expect(odmowa).toEqual({ ok: false, powod: "brak-adresu" });

    // W zapytaniu zbiorczym wpis bez adresu zostaje pominięty, a wpis z adresem przechodzi.
    const zbiorcze = await utworzZapytaniaZbiorcze(widzKlient, {
      companySlugs: ["lokal-bez-noclegu", "lokal-bez-szczegolow"],
      imie: "Marcin",
      telefon: null,
      dataWydarzenia: "2027-08-21",
      liczbaOsob: 50,
      wiadomosc: "Zapytanie z krótkiej listy.",
    });

    expect(zbiorcze.ok).toBe(true);
    if (zbiorcze.ok) {
      for (const w of zbiorcze.dane.wyslane) UTWORZONE_ZAPYTANIA.push(w.id);
      expect(zbiorcze.dane.wyslane.map((w) => w.firmaSlug)).toEqual(["lokal-bez-szczegolow"]);
      expect(zbiorcze.dane.wyslane[0]?.wlascicielEmail).toBe("biuro@sala-milczaca.przyklad.pl");
    }
  });

  it("zapisuje błąd wysyłki powiadomienia i wystawia zapytanie do automatycznego ponowienia", async () => {
    const widzKlient = await klient();
    const widzMod = await moderator();

    const nieudane = await utworzZapytanie(widzKlient, {
      companySlug: "lokal-bez-szczegolow",
      imie: "Anna",
      telefon: null,
      dataWydarzenia: "2027-10-10",
      liczbaOsob: 70,
      wiadomosc: "Pytanie z tymczasowym błędem poczty.",
    });
    const udane = await utworzZapytanie(widzKlient, {
      companySlug: "lokal-bez-szczegolow",
      imie: "Anna",
      telefon: null,
      dataWydarzenia: "2027-10-17",
      liczbaOsob: 70,
      wiadomosc: "Pytanie doręczone za pierwszym razem.",
    });
    const zOdpowiedzia = await utworzZapytanie(widzKlient, {
      companySlug: "lokal-bez-szczegolow",
      imie: "Anna",
      telefon: null,
      dataWydarzenia: "2027-10-24",
      liczbaOsob: 70,
      wiadomosc: "Pytanie z błędem maila, ale już obsłużone w panelu.",
    });

    expect(nieudane.ok).toBe(true);
    expect(udane.ok).toBe(true);
    expect(zOdpowiedzia.ok).toBe(true);
    if (!nieudane.ok || !udane.ok || !zOdpowiedzia.ok) return;
    UTWORZONE_ZAPYTANIA.push(nieudane.dane.id, udane.dane.id, zOdpowiedzia.dane.id);

    await zapiszWynikPowiadomieniaFirmy(widzKlient, nieudane.dane.id, {
      ok: false,
      odbiorca: nieudane.dane.wlascicielEmail,
      blad: "Resend API zwróciło 429: daily quota exceeded",
    });
    await zapiszWynikPowiadomieniaFirmy(widzKlient, udane.dane.id, {
      ok: true,
      odbiorca: udane.dane.wlascicielEmail,
      idListu: null,
    });
    await zapiszWynikPowiadomieniaFirmy(widzKlient, zOdpowiedzia.dane.id, {
      ok: false,
      odbiorca: zOdpowiedzia.dane.wlascicielEmail,
      blad: "Resend API zwróciło 429: daily quota exceeded",
    });
    await wyslijWiadomoscCzatu(
      widzMod,
      zOdpowiedzia.dane.id,
      "Odpowiadamy bezpośrednio w panelu.",
      "firma",
    );

    const doPonowienia = await pobierzNiepowiadomioneZapytaniaDoPonowienia(widzMod);
    expect(doPonowienia.ok).toBe(true);
    if (!doPonowienia.ok) return;

    const idiki = doPonowienia.dane.map((z) => z.id);
    expect(idiki).toContain(nieudane.dane.id);
    expect(idiki).not.toContain(udane.dane.id);
    expect(idiki).not.toContain(zOdpowiedzia.dane.id);

    // Po udanym ponowieniu zapytanie wypada z kolejki ponowień, a błąd znika.
    await zapiszWynikPowiadomieniaFirmy(widzMod, nieudane.dane.id, {
      ok: true,
      idListu: null,
      odbiorca: nieudane.dane.wlascicielEmail,
    });

    const [poPonowieniu] = await db
      .select({
        powiadomionoFirmeO: inquiries.powiadomionoFirmeO,
        bladPowiadomienia: inquiries.bladPowiadomienia,
        odbiorcaPowiadomienia: inquiries.odbiorcaPowiadomienia,
      })
      .from(inquiries)
      .where(eq(inquiries.id, nieudane.dane.id))
      .limit(1);

    expect(poPonowieniu?.powiadomionoFirmeO).not.toBeNull();
    expect(poPonowieniu?.bladPowiadomienia).toBeNull();
    expect(poPonowieniu?.odbiorcaPowiadomienia).toBe("biuro@sala-milczaca.przyklad.pl");

    const poNaprawie = await pobierzNiepowiadomioneZapytaniaDoPonowienia(widzMod);
    expect(poNaprawie.ok).toBe(true);
    if (poNaprawie.ok) {
      expect(poNaprawie.dane.map((z) => z.id)).not.toContain(nieudane.dane.id);
    }
  });

  it("powiadomienia o nowym zleceniu kieruje na adresy lokali z pozyskań, pomijając wpisy bez adresu", async () => {
    const widzMod = await moderator();
    const widzKlient = await klient();
    if (widzKlient.rodzaj !== "klient") throw new Error("Widz klienta się rozjechał.");

    const [swidnica] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(eq(cities.slug, "swidnica"))
      .limit(1);
    const [wesele] = await db
      .select({ id: eventTypes.id })
      .from(eventTypes)
      .where(eq(eventTypes.slug, "wesele"))
      .limit(1);
    const [katSala] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "sala-weselna"))
      .limit(1);
    if (!swidnica || !wesele || !katSala) throw new Error("Brak słowników w zasiewie.");

    const znacznik = `${Date.now()}`;
    const [technicznyZAdresem, technicznyBezAdresu, prawdziwyWlasciciel] = await db
      .insert(users)
      .values([
        {
          email: `tech-z-adresem-${znacznik}@przyklad.pl`,
          name: "Techniczny 1",
          role: "moderator",
          emailVerified: true,
        },
        {
          email: `tech-bez-adresu-${znacznik}@przyklad.pl`,
          name: "Techniczny 2",
          role: "moderator",
          emailVerified: true,
        },
        {
          email: `wlasciciel-przejety-${znacznik}@przyklad.pl`,
          name: "Właściciel Sali",
          role: "company_owner",
          emailVerified: true,
        },
      ])
      .returning({ id: users.id, email: users.email });
    if (!technicznyZAdresem || !technicznyBezAdresu || !prawdziwyWlasciciel) {
      throw new Error("Nie powstały konta testowe.");
    }
    UTWORZENI_UZYTKOWNICY.push(
      technicznyZAdresem.id,
      technicznyBezAdresu.id,
      prawdziwyWlasciciel.id,
    );

    const [nieprzejetaZAdresem, nieprzejetaBezAdresu, przejeta] = await db
      .insert(companies)
      .values([
        {
          ownerUserId: technicznyZAdresem.id,
          name: `Hala Kongresowa Z Adresem ${znacznik}`,
          slug: `hala-z-adresem-${znacznik}`,
          cityId: swidnica.id,
          point: { lon: 16.4887, lat: 50.8449 },
          capacityMax: 950,
          status: "active",
          kind: "venue",
          przejetyO: null,
        },
        {
          ownerUserId: technicznyBezAdresu.id,
          name: `Hala Kongresowa Bez Adresu ${znacznik}`,
          slug: `hala-bez-adresu-${znacznik}`,
          cityId: swidnica.id,
          point: { lon: 16.489, lat: 50.845 },
          capacityMax: 950,
          status: "active",
          kind: "venue",
          przejetyO: null,
        },
        {
          ownerUserId: prawdziwyWlasciciel.id,
          name: `Hala Kongresowa Przejęta ${znacznik}`,
          slug: `hala-przejeta-${znacznik}`,
          cityId: swidnica.id,
          point: { lon: 16.4885, lat: 50.8448 },
          capacityMax: 950,
          status: "active",
          kind: "venue",
          przejetyO: new Date(),
        },
      ])
      .returning({ id: companies.id });
    if (!nieprzejetaZAdresem || !nieprzejetaBezAdresu || !przejeta) {
      throw new Error("Nie powstały firmy testowe.");
    }
    UTWORZONE_FIRMY.push(nieprzejetaZAdresem.id, nieprzejetaBezAdresu.id, przejeta.id);

    await db.insert(companyCategories).values([
      { companyId: nieprzejetaZAdresem.id, categoryId: katSala.id },
      { companyId: nieprzejetaBezAdresu.id, categoryId: katSala.id },
      { companyId: przejeta.id, categoryId: katSala.id },
    ]);

    const emailLokaluZPozyskania = `recepcja-hali-${znacznik}@przyklad.pl`;
    const wstawionePozyskania = await db
      .insert(pozyskania)
      .values([
        {
          status: "opublikowane",
          zrodloUrl: `https://przyklad.pl/hala-z-adresem-${znacznik}`,
          nazwaFirmy: `Hala Kongresowa Z Adresem ${znacznik}`,
          kategoria: "sala-weselna",
          cityId: swidnica.id,
          email: emailLokaluZPozyskania,
          opisFirmy: "Hala na dziewięćset pięćdziesiąt osób.",
          dodalUserId: technicznyZAdresem.id,
          opublikowanoO: new Date(),
          companyId: nieprzejetaZAdresem.id,
        },
        {
          status: "opublikowane",
          zrodloUrl: `https://przyklad.pl/hala-bez-adresu-${znacznik}`,
          nazwaFirmy: `Hala Kongresowa Bez Adresu ${znacznik}`,
          kategoria: "sala-weselna",
          cityId: swidnica.id,
          email: null,
          opisFirmy: "Hala tylko z telefonem.",
          dodalUserId: technicznyBezAdresu.id,
          opublikowanoO: new Date(),
          companyId: nieprzejetaBezAdresu.id,
        },
      ])
      .returning({ id: pozyskania.id });
    for (const p of wstawionePozyskania) UTWORZONE_POZYSKANIA.push(p.id);

    const wygasa = new Date();
    wygasa.setDate(wygasa.getDate() + 14);
    const [zlecenie] = await db
      .insert(requests)
      .values({
        authorUserId: widzKlient.userId,
        eventTypeId: wesele.id,
        cityId: swidnica.id,
        point: { lon: 16.4887, lat: 50.8449 },
        eventDate: "2027-11-20",
        guests: 900,
        description: "Duży kongres na dziewięćset osób w Świdnicy.",
        status: "open",
        expiresAt: wygasa,
      })
      .returning({ id: requests.id });
    if (!zlecenie) throw new Error("Nie powstało zlecenie testowe.");
    UTWORZONE_ZLECENIA.push(zlecenie.id);

    const dopasowanie = await pobierzDopasowaneFirmyDoZlecenia(widzMod, zlecenie.id, 35);
    expect(dopasowanie).not.toBeNull();
    expect(dopasowanie?.emails).toContain(emailLokaluZPozyskania);
    expect(dopasowanie?.emails).toContain(prawdziwyWlasciciel.email);
    expect(dopasowanie?.emails).not.toContain(technicznyZAdresem.email);
    expect(dopasowanie?.emails).not.toContain(technicznyBezAdresu.email);
  });
});
