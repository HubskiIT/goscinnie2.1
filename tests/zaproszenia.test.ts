/**
 * Zaproszenia do przejęcia profilu, wysyłane pojedynczo z panelu moderacji.
 *
 * Reguła. Zaproszenie idzie na adres lokalu z pozyskania, tylko do wpisu
 * nieprzejętego, nie częściej niż co `ODSTEP_ZAPROSZEN_DNI` i nie więcej niż
 * `MAKS_ZAPROSZEN_NA_FIRME` razy. Wysyłkę poprzedza rezerwacja w bazie, więc
 * podwójne kliknięcie nie wysyła dwóch wiadomości, a nieudana próba zostaje
 * zapisana i wolno ją ponowić.
 *
 * Bariery i test padający po zdjęciu każdej z osobna:
 *
 *   A. adres bierze się z pozyskania, nie z konta właściciela
 *      → „zaproszenie idzie na adres lokalu, nie na konto moderatora”
 *      → „firma bez adresu z pozyskania nie trafia na listę”
 *   B. `przejety_o` odmawia rezerwacji
 *      → „profil przejęty odmawia rezerwacji”
 *      (na liście tej bariery nie da się sprawdzić osobno: po zdjęciu filtra
 *      `przejety_o` z zapytania wpis przejęty i tak wypada, bo rozstrzygnięcie
 *      adresu nie daje dla niego skrzynki lokalu. Filtr w `where` jest tam
 *      zawężeniem zbioru, nie barierą, i test „profil przejęty nie trafia na
 *      listę” należy do bariery A)
 *   C. odstęp między wysyłkami
 *      → „firma zaproszona dzisiaj czeka na upływ odstępu”
 *   D. górna liczba zaproszeń na firmę
 *      → „firma po trzech listach nie dostaje czwartego”
 *   E. indeks rezerwacji, czyli jedna wysyłka w locie na firmę
 *      → „druga rezerwacja dla tej samej firmy odbija się od pierwszej”
 *   F. nieudana próba nie liczy się do limitu i zwalnia rezerwację
 *      → „po nieudanej wysyłce wolno spróbować ponownie”
 *
 * Zasiew ustawia pod każdą barierę osobny lokal, żeby o wyniku nie mogło
 * rozstrzygnąć więcej niż jedno kryterium naraz. Wszystkie cztery są
 * własnością moderatora i mają go w `company_members`, dokładnie jak wpisy
 * z produkcji, więc żaden test nie przechodzi dzięki temu, że członkostwa
 * nie ma.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  oznaczNieudaneZaproszenie,
  pobierzFirmyDoZaproszenia,
  pobierzHistorieZaproszen,
  potwierdzZaproszenie,
  zarezerwujZaproszenie,
} from "@/lib/db/queries/zaproszenia";
import { companies } from "@/lib/db/schema/katalog";
import { users } from "@/lib/db/schema/tozsamosc";
import { zaproszeniaDoPrzejecia } from "@/lib/db/schema/zaproszenia";
import type { Widz } from "@/lib/permissions";
import { MAKS_ZAPROSZEN_NA_FIRME } from "@/lib/serwis";

/** Lokale z zasiewu, każdy w innym stanie wysyłki. */
const ZGODA = "test: zgoda z rozmowy telefonicznej";
const SWIEZE = "zaproszenie-swieze";
const NIEDAWNE = "zaproszenie-niedawne";
const PO_LIMICIE = "zaproszenie-limit";
const NIEUDANE = "zaproszenie-nieudane";
/** Wpis nieprzejęty, ale bez adresu w pozyskaniu. */
const BEZ_ADRESU = "lokal-z-noclegiem";
/** Wpis przejęty, czyli instancja pozytywna dla bariery B. */
const PRZEJETY = "hotel-trzy-sale";

const UTWORZONE_ZAPROSZENIA: string[] = [];

afterAll(async () => {
  if (UTWORZONE_ZAPROSZENIA.length > 0) {
    await db
      .delete(zaproszeniaDoPrzejecia)
      .where(inArray(zaproszeniaDoPrzejecia.id, UTWORZONE_ZAPROSZENIA));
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

async function idFirmy(slug: string): Promise<string> {
  const [firma] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.slug, slug))
    .limit(1);
  if (!firma) throw new Error(`Zasiew nie ma firmy ${slug}.`);
  return firma.id;
}

/** Rezerwuje i zapamiętuje do sprzątnięcia po całym pliku. */
async function rezerwuj(widz: Widz, slug: string) {
  const wynik = await zarezerwujZaproszenie(widz, await idFirmy(slug), ZGODA);
  if (wynik.ok) UTWORZONE_ZAPROSZENIA.push(wynik.dane.zaproszenieId);
  return wynik;
}

describe("kto widzi panel zaproszeń", () => {
  it("klient nie dostaje listy, mimo że sam panel istnieje", async () => {
    const wynik = await pobierzFirmyDoZaproszenia(await klient());
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("brak-dostepu");
  });

  it("klient nie zarezerwuje wysyłki", async () => {
    const wynik = await zarezerwujZaproszenie(await klient(), await idFirmy(SWIEZE), ZGODA);
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("brak-dostepu");
  });
});

describe("lista firm do zaproszenia", () => {
  it("pokazuje wpis nieprzejęty z adresem lokalu", async () => {
    const wynik = await pobierzFirmyDoZaproszenia(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;

    const wiersz = wynik.dane.find((f) => f.slug === SWIEZE);
    expect(wiersz).toBeDefined();
    /*
     * Adres skrzynki lokalu, nie konta moderatora. Właścicielem tego wpisu
     * w zasiewie JEST moderator, więc gdyby zapytanie czytało e-mail
     * właściciela, zaproszenie poszłoby do nas samych i ten warunek by to
     * pokazał.
     */
    expect(wiersz?.email).toBe("kontakt@zaproszenie-swieze.przyklad.pl");
    expect(wiersz?.blokada).toBeNull();
    expect(wiersz?.wyslanych).toBe(0);
  });

  it("firma bez adresu z pozyskania nie trafia na listę", async () => {
    // Wpis nieprzejęty, więc o pominięciu rozstrzyga wyłącznie brak adresu.
    const [firma] = await db
      .select({ przejetyO: companies.przejetyO })
      .from(companies)
      .where(eq(companies.slug, BEZ_ADRESU))
      .limit(1);
    expect(firma?.przejetyO).toBeNull();

    const wynik = await pobierzFirmyDoZaproszenia(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.map((f) => f.slug)).not.toContain(BEZ_ADRESU);
  });

  it("profil przejęty nie trafia na listę", async () => {
    const wynik = await pobierzFirmyDoZaproszenia(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;
    expect(wynik.dane.map((f) => f.slug)).not.toContain(PRZEJETY);
  });

  it("pokazuje blokady: odstęp, limit i to, że nieudana próba nie blokuje", async () => {
    const wynik = await pobierzFirmyDoZaproszenia(await moderator());
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;

    const wg = new Map(wynik.dane.map((f) => [f.slug, f]));
    expect(wg.get(NIEDAWNE)?.blokada).toBe("za-wczesnie");
    expect(wg.get(PO_LIMICIE)?.blokada).toBe("limit-wyczerpany");
    expect(wg.get(PO_LIMICIE)?.wyslanych).toBe(MAKS_ZAPROSZEN_NA_FIRME);
    expect(wg.get(NIEUDANE)?.blokada).toBeNull();
    expect(wg.get(NIEUDANE)?.nieudanych).toBe(1);
    // Nieudana próba nie jest wysyłką, więc nie liczy się do limitu.
    expect(wg.get(NIEUDANE)?.wyslanych).toBe(0);
  });
});

describe("rezerwacja wysyłki", () => {
  it("zapisuje ślad zgody razem z wysyłką", async () => {
    const wynik = await rezerwuj(await moderator(), SWIEZE);
    if (!wynik.ok) throw new Error(`Rezerwacja odmówiła: ${wynik.powod}`);
    const [wiersz] = await db
      .select({ zgoda: zaproszeniaDoPrzejecia.zgoda })
      .from(zaproszeniaDoPrzejecia)
      .where(eq(zaproszeniaDoPrzejecia.id, wynik.dane.zaproszenieId));
    expect(wiersz?.zgoda).toBe(ZGODA);
    // Sprzątamy od razu: następny przypadek liczy pierwszą wysyłkę.
    await db
      .delete(zaproszeniaDoPrzejecia)
      .where(eq(zaproszeniaDoPrzejecia.id, wynik.dane.zaproszenieId));
  });

  it("zaproszenie idzie na adres lokalu, nie na konto moderatora", async () => {
    const widz = await moderator();
    const wynik = await rezerwuj(widz, SWIEZE);
    expect(wynik.ok).toBe(true);
    if (!wynik.ok) return;

    expect(wynik.dane.email).toBe("kontakt@zaproszenie-swieze.przyklad.pl");
    expect(wynik.dane.przypomnienie).toBe(false);
    expect(wynik.dane.ktoraWysylka).toBe(1);

    /*
     * Temat trafia do dziennika PRZED wysłaniem, bo dziennik ma mówić,
     * co dokładnie dostał odbiorca. Nazwa firmy w zasiewie ma ampersand
     * i cudzysłowy drukarskie: w nagłówku maila zostają surowe, bo nagłówek
     * nie jest HTML-em.
     */
    const historia = await pobierzHistorieZaproszen(widz, wynik.dane.companyId);
    expect(historia.ok).toBe(true);
    if (!historia.ok) return;
    const wpis = historia.dane.find((z) => z.id === wynik.dane.zaproszenieId);
    expect(wpis?.temat).toContain('Dwór Żółć & Spółka „Pod Dębem"');
    expect(wpis?.wyslanoO).toBeNull();
    expect(wpis?.blad).toBeNull();
  });

  it("druga rezerwacja dla tej samej firmy odbija się od pierwszej", async () => {
    const widz = await moderator();
    const pierwsza = await rezerwuj(widz, NIEUDANE);
    expect(pierwsza.ok).toBe(true);

    /*
     * Bez rezerwacji przed wysyłką o tym rozstrzygałby warunek w kodzie,
     * a dwa równoległe żądania sprawdziłyby go oba, zanim którekolwiek
     * zapisze. Tu odmawia indeks `zaproszenia_rezerwacja_uniq`.
     */
    const druga = await rezerwuj(widz, NIEUDANE);
    expect(druga.ok).toBe(false);
    if (!druga.ok) expect(druga.powod).toBe("zaproszenie-w-locie");
  });

  it("firma zaproszona dzisiaj czeka na upływ odstępu", async () => {
    const wynik = await rezerwuj(await moderator(), NIEDAWNE);
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("za-wczesnie");
  });

  it("firma po trzech listach nie dostaje czwartego", async () => {
    const wynik = await rezerwuj(await moderator(), PO_LIMICIE);
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("limit-wyczerpany");
  });

  it("profil przejęty odmawia rezerwacji", async () => {
    const wynik = await rezerwuj(await moderator(), PRZEJETY);
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("profil-przejety");
  });

  it("firma bez adresu z pozyskania odmawia rezerwacji", async () => {
    const wynik = await rezerwuj(await moderator(), BEZ_ADRESU);
    expect(wynik.ok).toBe(false);
    if (!wynik.ok) expect(wynik.powod).toBe("brak-adresu");
  });
});

describe("domknięcie rezerwacji", () => {
  it("potwierdzenie wpisuje datę i nie da się go powtórzyć", async () => {
    const widz = await moderator();
    const companyId = await idFirmy(SWIEZE);

    // Sprzątamy ewentualną rezerwację z testu wyżej, żeby ta była świeża.
    await db
      .delete(zaproszeniaDoPrzejecia)
      .where(
        and(
          eq(zaproszeniaDoPrzejecia.companyId, companyId),
          isNull(zaproszeniaDoPrzejecia.wyslanoO),
          isNull(zaproszeniaDoPrzejecia.blad),
        ),
      );

    const rezerwacja = await zarezerwujZaproszenie(widz, companyId, ZGODA);
    expect(rezerwacja.ok).toBe(true);
    if (!rezerwacja.ok) return;
    UTWORZONE_ZAPROSZENIA.push(rezerwacja.dane.zaproszenieId);

    const pierwsze = await potwierdzZaproszenie(widz, rezerwacja.dane.zaproszenieId);
    expect(pierwsze.ok && pierwsze.dane).toBe(true);

    /*
     * Powtórzone potwierdzenie przestawiałoby datę na wysłanym już
     * zaproszeniu i cofało odstęp, więc warunek `wyslano_o is null`
     * w zapytaniu jest tu całą treścią testu.
     */
    const drugie = await potwierdzZaproszenie(widz, rezerwacja.dane.zaproszenieId);
    expect(drugie.ok && drugie.dane).toBe(false);

    const [wpis] = await db
      .select({ wyslanoO: zaproszeniaDoPrzejecia.wyslanoO })
      .from(zaproszeniaDoPrzejecia)
      .where(eq(zaproszeniaDoPrzejecia.id, rezerwacja.dane.zaproszenieId))
      .limit(1);
    expect(wpis?.wyslanoO).not.toBeNull();
  });

  it("po nieudanej wysyłce wolno spróbować ponownie", async () => {
    const widz = await moderator();
    const companyId = await idFirmy(NIEUDANE);

    await db
      .delete(zaproszeniaDoPrzejecia)
      .where(
        and(
          eq(zaproszeniaDoPrzejecia.companyId, companyId),
          isNull(zaproszeniaDoPrzejecia.wyslanoO),
          isNull(zaproszeniaDoPrzejecia.blad),
        ),
      );

    const pierwsza = await zarezerwujZaproszenie(widz, companyId, ZGODA);
    expect(pierwsza.ok).toBe(true);
    if (!pierwsza.ok) return;
    UTWORZONE_ZAPROSZENIA.push(pierwsza.dane.zaproszenieId);

    const zapis = await oznaczNieudaneZaproszenie(
      widz,
      pierwsza.dane.zaproszenieId,
      "Resend: 500, serwer odbiorcy nie odpowiedział.",
    );
    expect(zapis.ok && zapis.dane).toBe(true);

    // Nieudana próba zwolniła rezerwację, więc druga przechodzi.
    const druga = await zarezerwujZaproszenie(widz, companyId, ZGODA);
    expect(druga.ok).toBe(true);
    if (druga.ok) UTWORZONE_ZAPROSZENIA.push(druga.dane.zaproszenieId);

    // I nadal jest to pierwsza wysyłka, bo nieudana nie była wysyłką.
    if (druga.ok) expect(druga.dane.przypomnienie).toBe(false);
  });

  it("wiersz nieudanej próby zostaje w bazie razem z powodem", async () => {
    const widz = await moderator();
    const historia = await pobierzHistorieZaproszen(widz, await idFirmy(NIEUDANE));
    expect(historia.ok).toBe(true);
    if (!historia.ok) return;

    // Zasada 5: nic nie znika. Powód jest jedyną odpowiedzią na pytanie,
    // dlaczego ta sala nie dostała zaproszenia.
    const nieudane = historia.dane.filter((z) => z.blad !== null);
    expect(nieudane.length).toBeGreaterThan(0);
    expect(nieudane.some((z) => (z.blad ?? "").includes("Resend"))).toBe(true);
  });
});
