/**
 * Zarządzanie salami przez właściciela lokalu.
 *
 * Cztery reguły, każda z własnym testem i własną barierą:
 *
 * 1. Salę dodaje wyłącznie członek tego obiektu. Obcy nie dopisze sali
 *    do cudzego hotelu, choćby podał poprawny identyfikator firmy.
 * 2. Sale ma lokal, nie usługodawca. DJ nie ma czego opisywać.
 * 3. Zdjęcie sali z profilu to archiwizacja, nie usunięcie wiersza
 *    (zasada 5 z CLAUDE.md): sala bywa wymieniona w wysłanych już
 *    zapytaniach klientów.
 * 4. Identyfikator sali z przeglądarki nie wystarcza do zdjęcia cudzej:
 *    zapytanie ma warunek i na salę, i na firmę.
 *
 * Zasiew daje hotel z trzema salami i osobne konto właściciela, które nie
 * należy do żadnej innej firmy, więc „obcy” i „swój” to naprawdę dwie różne
 * osoby, a nie ta sama w dwóch rolach.
 */
import { and, eq, isNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzSaleDoPanelu, utworzSale, zarchiwizujSale } from "@/lib/db/queries/sale";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { venueSpaces } from "@/lib/db/schema/sale";
import { NiezaimplementowanaGalazUprawnien, type Widz } from "@/lib/permissions";

const HOTEL = "hotel-trzy-sale";
/** Usługodawca z zasiewu: ma kategorię catering, więc kind = service. */
const USLUGODAWCA = "firma-5";

async function idFirmy(slug: string): Promise<string> {
  const [wiersz] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.slug, slug))
    .limit(1);
  if (!wiersz) throw new Error(`Zasiew nie ma firmy ${slug}.`);
  return wiersz.id;
}

async function czlonek(companyId: string): Promise<string> {
  const [wiersz] = await db
    .select({ userId: companyMembers.userId })
    .from(companyMembers)
    .where(eq(companyMembers.companyId, companyId))
    .limit(1);
  if (!wiersz) throw new Error("Zasiew: firma bez członka.");
  return wiersz.userId;
}

function widzFirmy(userId: string, companyId: string): Widz {
  return { rodzaj: "firma", userId, companyId, abonament: true };
}

const NOWA_SALA = {
  metraz: 60,
  miejscPrzyStolach: 40,
  miejscNaStojaco: null,
  miejscTeatralnie: null,
  miejscSzkolnie: null,
  miejscPodkowa: null,
  dzieliSieNa: null,
  swiatloDzienne: true,
  klimatyzacja: null,
  parkiet: null,
  scena: null,
  osobneWejscie: null,
  wysokoscCm: null,
  rzutnik: null,
  ekran: null,
  naglosnienie: null,
  mikrofonBezprzewodowy: null,
  flipchart: null,
  wifi: null,
  zaciemnienie: null,
  oswietlenieSceniczne: null,
};

describe("dodawanie sali", () => {
  it("członek lokalu dodaje salę, a ta ląduje na końcu listy", async () => {
    const hotelId = await idFirmy(HOTEL);
    const widz = widzFirmy(await czlonek(hotelId), hotelId);

    const przed = await pobierzSaleDoPanelu(widz, hotelId);
    if (!przed.ok) throw new Error("Właściciel nie widzi własnych sal.");

    const zapis = await utworzSale(widz, hotelId, { nazwa: "Namiot ogrodowy", ...NOWA_SALA });
    expect(zapis.ok).toBe(true);

    const po = await pobierzSaleDoPanelu(widz, hotelId);
    if (!po.ok) throw new Error("Właściciel nie widzi własnych sal.");

    expect(po.dane).toHaveLength(przed.dane.length + 1);
    expect(po.dane.at(-1)?.nazwa).toBe("Namiot ogrodowy");

    // Sprzątamy po sobie: archiwizacją, bo innej drogi w tym projekcie nie ma.
    if (zapis.ok) await zarchiwizujSale(widz, hotelId, zapis.dane.id);
  });

  it("obcy nie dopisze sali do cudzego obiektu", async () => {
    const hotelId = await idFirmy(HOTEL);
    const obcyId = await idFirmy("firma-1");
    /*
     * Instancja pozytywna jest wyżej: ten sam obiekt przyjmuje salę od
     * swojego członka. Tutaj identyfikator firmy jest poprawny, a widz
     * działa w imieniu innej, i to ma wystarczyć do odmowy.
     */
    const obcy = widzFirmy(await czlonek(obcyId), obcyId);

    const zapis = await utworzSale(obcy, hotelId, { nazwa: "Sala obcego", ...NOWA_SALA });
    expect(zapis.ok).toBe(false);
    if (!zapis.ok) expect(zapis.powod).toBe("brak-dostepu");

    const wiersze = await db
      .select({ id: venueSpaces.id })
      .from(venueSpaces)
      .where(and(eq(venueSpaces.companyId, hotelId), eq(venueSpaces.nazwa, "Sala obcego")));
    expect(wiersze).toHaveLength(0);
  });

  it("usługodawca nie ma sal do opisania", async () => {
    const uslugaId = await idFirmy(USLUGODAWCA);
    const widz = widzFirmy(await czlonek(uslugaId), uslugaId);

    const zapis = await utworzSale(widz, uslugaId, { nazwa: "Sala DJ-a", ...NOWA_SALA });
    expect(zapis.ok).toBe(false);
    if (!zapis.ok) expect(zapis.powod).toBe("nie-lokal");
  });

  it("anonim nie dodaje sal nigdzie", async () => {
    const hotelId = await idFirmy(HOTEL);
    const zapis = await utworzSale({ rodzaj: "anonim" }, hotelId, {
      nazwa: "Sala anonima",
      ...NOWA_SALA,
    });
    expect(zapis.ok).toBe(false);
  });

  it("odmawia widzowi, którego gałąź uprawnień nie istnieje", async () => {
    const hotelId = await idFirmy(HOTEL);
    const nieznany = { rodzaj: "kosmita" } as unknown as Widz;
    await expect(
      utworzSale(nieznany, hotelId, { nazwa: "Sala kosmity", ...NOWA_SALA }),
    ).rejects.toThrow(NiezaimplementowanaGalazUprawnien);
  });
});

describe("zdejmowanie sali z profilu", () => {
  it("zdjęta sala znika z panelu, ale zostaje w bazie", async () => {
    const hotelId = await idFirmy(HOTEL);
    const widz = widzFirmy(await czlonek(hotelId), hotelId);

    const zapis = await utworzSale(widz, hotelId, { nazwa: "Sala na chwilę", ...NOWA_SALA });
    if (!zapis.ok) throw new Error("Nie udało się dodać sali testowej.");

    const wynik = await zarchiwizujSale(widz, hotelId, zapis.dane.id);
    expect(wynik.ok).toBe(true);

    const po = await pobierzSaleDoPanelu(widz, hotelId);
    if (!po.ok) throw new Error("Właściciel nie widzi własnych sal.");
    expect(po.dane.map((s) => s.nazwa)).not.toContain("Sala na chwilę");

    /*
     * To jest sedno zasady 5: wiersz ma zostać. Sala bywa wymieniona
     * w wysłanych już zapytaniach klientów, a zapytanie bez sali, której
     * dotyczy, czyta się jak pomyłkę.
     */
    const [wiersz] = await db
      .select({ id: venueSpaces.id, archivedAt: venueSpaces.archivedAt })
      .from(venueSpaces)
      .where(eq(venueSpaces.id, zapis.dane.id));
    expect(wiersz).toBeDefined();
    expect(wiersz?.archivedAt).not.toBeNull();
  });

  it("właściciel nie zdejmie cudzej sali, podstawiając jej identyfikator pod swoją firmę", async () => {
    /*
     * TO IZOLUJE WARUNEK NA `company_id` W SAMYM ZAPYTANIU.
     *
     * Test niżej („obcy nie zdejmie cudzej sali”) go nie dotyka, bo obcy
     * odbija się wcześniej, o kontrolę członkostwa, i przechodzi tak samo
     * z tym warunkiem i bez niego. Tutaj widz jest prawdziwym członkiem
     * SWOJEJ firmy, podaje jej identyfikator, więc kontrola członkostwa go
     * przepuszcza, a jedyne, co chroni cudzą salę, to warunek na firmę
     * w `where`. To jest realistyczny atak: właściciel jednego hotelu
     * podstawia identyfikator sali drugiego.
     *
     * Potrzebne są do tego dwa lokale z salami, więc najpierw dokładamy
     * salę do drugiego z nich.
     */
    const hotelId = await idFirmy(HOTEL);
    const swojHotelu = widzFirmy(await czlonek(hotelId), hotelId);

    const sale = await pobierzSaleDoPanelu(swojHotelu, hotelId);
    if (!sale.ok || sale.dane.length === 0) throw new Error("Hotel nie ma żywych sal.");
    const cudzaSala = sale.dane[0];
    if (!cudzaSala) throw new Error("Brak sali do próby.");

    const drugiId = await idFirmy("lokal-z-noclegiem");
    const widzDrugiego = widzFirmy(await czlonek(drugiId), drugiId);

    // Próba: własna firma w argumencie, cudza sala w identyfikatorze.
    const wynik = await zarchiwizujSale(widzDrugiego, drugiId, cudzaSala.id);
    /*
     * Zapytanie nie ma czego zaktualizować, więc samo w sobie się udaje.
     * Rozstrzyga stan bazy, nie kod odpowiedzi: cudza sala ma dalej żyć.
     */
    expect(wynik.ok).toBe(true);

    const [dalejZywa] = await db
      .select({ id: venueSpaces.id })
      .from(venueSpaces)
      .where(and(eq(venueSpaces.id, cudzaSala.id), isNull(venueSpaces.archivedAt)));
    expect(dalejZywa).toBeDefined();
  });

  it("obcy nie zdejmie cudzej sali, choć zna jej identyfikator", async () => {
    const hotelId = await idFirmy(HOTEL);
    const swoj = widzFirmy(await czlonek(hotelId), hotelId);

    const zywe = await pobierzSaleDoPanelu(swoj, hotelId);
    if (!zywe.ok || zywe.dane.length === 0) throw new Error("Hotel nie ma żywych sal.");
    const cel = zywe.dane[0];
    if (!cel) throw new Error("Brak sali do próby.");

    const obcyId = await idFirmy("firma-1");
    const obcy = widzFirmy(await czlonek(obcyId), obcyId);

    const wynik = await zarchiwizujSale(obcy, hotelId, cel.id);
    expect(wynik.ok).toBe(false);

    // I sala dalej żyje. Bez tego sprawdzenia odmowa mogłaby być pozorna.
    const [wiersz] = await db
      .select({ id: venueSpaces.id })
      .from(venueSpaces)
      .where(and(eq(venueSpaces.id, cel.id), isNull(venueSpaces.archivedAt)));
    expect(wiersz).toBeDefined();
  });
});

describe("podgląd sal w panelu", () => {
  it("obcy nie widzi cudzych sal", async () => {
    const hotelId = await idFirmy(HOTEL);
    const obcyId = await idFirmy("firma-1");
    const obcy = widzFirmy(await czlonek(obcyId), obcyId);

    const wynik = await pobierzSaleDoPanelu(obcy, hotelId);
    expect(wynik.ok).toBe(false);
  });
});
