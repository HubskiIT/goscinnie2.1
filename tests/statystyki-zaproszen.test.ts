/**
 * Statystyki przy zaproszeniach do przejęcia profilu.
 *
 * Reguła. Firmie chwalimy się wynikiem dopiero od `PROG_DOBREGO_WYNIKU`
 * odsłonięć kontaktu w ostatnich `OKRES_STATYSTYK_DNI` dniach. Liczą się tylko
 * odsłonięcia przyciskiem, bo odnośniki klikają też roboty.
 *
 * Zasiew ma przy lokalu „świeżym” trzy rzeczy naraz: 12 świeżych odsłonięć,
 * 200 kliknięć odnośnika i 70 odsłonięć sprzed dwóch miesięcy. Doliczenie
 * którejkolwiek z dwóch ostatnich zmienia wynik na inną liczbę.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzFirmyDoZaproszenia, zarezerwujZaproszenie } from "@/lib/db/queries/zaproszenia";
import { companies } from "@/lib/db/schema/katalog";
import { users } from "@/lib/db/schema/tozsamosc";
import { zaproszeniaDoPrzejecia } from "@/lib/db/schema/zaproszenia";
import { inquiries } from "@/lib/db/schema/zapytania";
import type { Widz } from "@/lib/permissions";
import { zaproszenieDoPrzejeciaProfilu } from "@/lib/poczta/szablony";
import { PROG_DOBREGO_WYNIKU } from "@/lib/serwis";

const ZGODA = "test: zgoda z rozmowy telefonicznej";

const ZAPYTANIA: string[] = [];
const REZERWACJE: string[] = [];

afterAll(async () => {
  if (ZAPYTANIA.length > 0) await db.delete(inquiries).where(inArray(inquiries.id, ZAPYTANIA));
  if (REZERWACJE.length > 0) {
    await db.delete(zaproszeniaDoPrzejecia).where(inArray(zaproszeniaDoPrzejecia.id, REZERWACJE));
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

async function wierszPanelu(slug: string) {
  const wynik = await pobierzFirmyDoZaproszenia(await moderator());
  if (!wynik.ok) throw new Error("Moderator nie dostał listy.");
  const wiersz = wynik.dane.find((f) => f.slug === slug);
  if (!wiersz) throw new Error(`Panel nie ma firmy ${slug}.`);
  return wiersz;
}

describe("liczby w panelu", () => {
  it("sumują świeże odsłonięcia, bez klikniętych odnośników i bez starych dni", async () => {
    expect((await wierszPanelu("zaproszenie-swieze")).odsloniec).toBe(12);
    expect((await wierszPanelu("zaproszenie-nieudane")).odsloniec).toBe(4);
    expect((await wierszPanelu("zaproszenie-niedawne")).odsloniec).toBe(0);
  });

  it("zapytanie liczy się firmie, której dotyczy, i tylko z ostatnich 30 dni", async () => {
    const [firma] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.slug, "zaproszenie-swieze"));
    const [klient] = await db.select().from(users).where(eq(users.role, "client")).limit(1);
    if (!firma || !klient) throw new Error("Zasiew: brak firmy albo klienta.");

    const przed = await wierszPanelu("zaproszenie-swieze");
    const przedInna = await wierszPanelu("zaproszenie-nieudane");
    const wspolne = {
      companyId: firma.id,
      senderUserId: klient.id,
      senderName: "Łucja",
      senderEmail: klient.email,
      message: "Pytam o wolny termin.",
    };
    const wstawione = await db
      .insert(inquiries)
      .values([wspolne, { ...wspolne, createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) }])
      .returning({ id: inquiries.id });
    ZAPYTANIA.push(...wstawione.map((w) => w.id));

    expect((await wierszPanelu("zaproszenie-swieze")).zapytan).toBe(przed.zapytan + 1);
    expect((await wierszPanelu("zaproszenie-nieudane")).zapytan).toBe(przedInna.zapytan);
  });

  it("rezerwacja oddaje do maila te same liczby, które pokazuje panel", async () => {
    const wiersz = await wierszPanelu("zaproszenie-swieze");
    const wynik = await zarezerwujZaproszenie(await moderator(), wiersz.companyId, ZGODA);
    if (!wynik.ok) throw new Error(`Rezerwacja odmówiła: ${wynik.powod}`);
    REZERWACJE.push(wynik.dane.zaproszenieId);
    expect(wynik.dane.odsloniec).toBe(wiersz.odsloniec);
    expect(wynik.dane.zapytan).toBe(wiersz.zapytan);
  });
});

describe("liczby w mailu", () => {
  const mail = (odsloniec: number, zapytan: number) =>
    zaproszenieDoPrzejeciaProfilu({
      do: "biuro@lokal.pl",
      nazwaFirmy: "Dwór & Ogród",
      miejscowosc: "Łódź",
      przypomnienie: false,
      odsloniec,
      zapytan,
      adresWizytowki: "https://goscinnie.pl/f/dwor",
      adresPrzejecia: "https://goscinnie.pl/f/dwor/przejmij",
    }).html.replace(/\s+/g, " ");

  it("od progu mail chwali wynik", () => {
    const html = mail(PROG_DOBREGO_WYNIKU, 2);
    expect(html).toContain("dobrze sobie radzi");
    expect(html).toContain(`odwiedzający ${PROG_DOBREGO_WYNIKU} razy sprawdzili`);
    expect(html).toContain("2 zapytania.");
    expect(html).not.toContain("nie obiecuję dużego ruchu");
  });

  it("tuż pod progiem mail milczy o liczbach, nawet gdy są zapytania", () => {
    const html = mail(PROG_DOBREGO_WYNIKU - 1, 2);
    expect(html).not.toContain("dobrze sobie radzi");
    expect(html).not.toContain("zapytania.");
    expect(html).toContain("nie obiecuję dużego ruchu");
  });

  it("bez zapytań nie pisze o zerze", () => {
    const html = mail(14, 0);
    expect(html).toContain("14 razy");
    expect(html).not.toContain("wysłali też");
  });
});
