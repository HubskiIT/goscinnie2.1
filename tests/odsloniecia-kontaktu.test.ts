/**
 * „Pokaż numer” i „Pokaż e-mail” na profilu firmy.
 *
 * Reguła. Kontakt widać dopiero po naciśnięciu przycisku, a licznik odsłonięć
 * liczy wyłącznie klientów, bo ta liczba trafia do maila do firmy.
 *
 * Bariery i test padający po zdjęciu każdej z osobna:
 *
 *   A. profil nie niesie numeru ani e-maila
 *      → „profil mówi tylko, że kontakt jest”
 *   B. adres `/wyjscie/` nie przyjmuje celów odsłonięcia
 *      → „odnośnikiem nie da się podbić odsłonięć”
 *   C. sito robotów, D. moderator, E. firma u siebie
 *      → po jednym teście w „kogo liczymy”
 *   F. firma spoza katalogu nie oddaje kontaktu
 *      → „firma zawieszona nie oddaje kontaktu”
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:reset.
 */
import { and, eq, sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzDanaKontaktowa, pobierzFirmeKatalogu } from "@/lib/db/queries/katalog";
import { zapiszPrzejscie } from "@/lib/db/queries/przejscia";
import { companies } from "@/lib/db/schema/katalog";
import { CEL_ODSLONIECIA, przejscia } from "@/lib/db/schema/przejscia";
import { czyLiczycOdsloniecie, odnosnikKontaktu } from "@/lib/odsloniecia";
import type { Widz } from "@/lib/permissions";
import { daneOdsloniecia, parametryPrzejsciaSchemat } from "@/lib/validators/przejscia";

const ANONIM: Widz = { rodzaj: "anonim" };
/** Wpis z pozyskania z numerem i adresem e-mail. */
const Z_EMAILEM = "lokal-bez-szczegolow";
const NUMER = "71 100 20 40";
const EMAIL = "biuro@sala-milczaca.przyklad.pl";
/** Wpis z numerem, ale bez adresu e-mail. */
const BEZ_EMAILA = "lokal-z-noclegiem";

const FIRMA_A = "11111111-1111-4111-8111-111111111111";
const FIRMA_B = "22222222-2222-4222-8222-222222222222";
const UZYTKOWNIK = "33333333-3333-4333-8333-333333333333";

const PRZEGLADARKA = new Headers({
  "user-agent":
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
});

describe("co widać bez naciśnięcia", () => {
  it("profil mówi tylko, że kontakt jest, a numeru i e-maila nie niesie", async () => {
    const firma = await pobierzFirmeKatalogu(ANONIM, Z_EMAILEM);
    expect(firma?.kontakt?.maTelefon).toBe(true);
    expect(firma?.kontakt?.maEmail).toBe(true);

    // Cały obiekt, a nie samo pole: wszystko z niego trafia do kodu strony.
    const calosc = JSON.stringify(firma);
    expect(calosc).not.toContain(NUMER);
    expect(calosc).not.toContain(EMAIL);
  });

  it("firma bez e-maila nie obiecuje przycisku, którego nie ma czym wypełnić", async () => {
    const firma = await pobierzFirmeKatalogu(ANONIM, BEZ_EMAILA);
    expect(firma?.kontakt?.maTelefon).toBe(true);
    expect(firma?.kontakt?.maEmail).toBe(false);
    expect(await pobierzDanaKontaktowa(ANONIM, BEZ_EMAILA, "email")).toBeNull();
  });
});

describe("naciśnięcie przycisku", () => {
  afterEach(async () => {
    await db.update(companies).set({ status: "active" }).where(eq(companies.slug, Z_EMAILEM));
  });

  it("oddaje numer i e-mail anonimowi, bo do kontaktu nie trzeba konta", async () => {
    expect((await pobierzDanaKontaktowa(ANONIM, Z_EMAILEM, "telefon"))?.wartosc).toBe(NUMER);
    expect((await pobierzDanaKontaktowa(ANONIM, Z_EMAILEM, "email"))?.wartosc).toBe(EMAIL);
  });

  it("firma zawieszona nie oddaje kontaktu", async () => {
    await db.update(companies).set({ status: "suspended" }).where(eq(companies.slug, Z_EMAILEM));
    expect(await pobierzDanaKontaktowa(ANONIM, Z_EMAILEM, "telefon")).toBeNull();
  });

  it("numer z odstępami i kreskami daje odnośnik, który dzwoni", () => {
    expect(odnosnikKontaktu("telefon", "+48 888-567-717")).toBe("tel:+48888567717");
    expect(odnosnikKontaktu("email", EMAIL)).toBe(`mailto:${EMAIL}`);
  });
});

describe("licznik odsłonięć", () => {
  it("baza przyjmuje oba cele i sumuje je w jednym wierszu na dzień", async () => {
    const kontakt = await pobierzDanaKontaktowa(ANONIM, Z_EMAILEM, "telefon");
    if (!kontakt) throw new Error("Zasiew: lokal bez szczegółów nie ma numeru.");
    const companyId = kontakt.companyId;
    await db.delete(przejscia).where(eq(przejscia.companyId, companyId));

    await zapiszPrzejscie(ANONIM, { companyId, cel: CEL_ODSLONIECIA.telefon });
    await zapiszPrzejscie(ANONIM, { companyId, cel: CEL_ODSLONIECIA.telefon });
    await zapiszPrzejscie(ANONIM, { companyId, cel: CEL_ODSLONIECIA.email });

    const wiersze = await db
      .select({ cel: przejscia.cel, ile: przejscia.ile })
      .from(przejscia)
      .where(and(eq(przejscia.companyId, companyId), sql`${przejscia.dzien} = current_date`))
      .orderBy(przejscia.cel);
    expect(wiersze).toEqual([
      { cel: "pokaz_email", ile: 1 },
      { cel: "pokaz_telefon", ile: 2 },
    ]);
    await db.delete(przejscia).where(eq(przejscia.companyId, companyId));
  });

  it("odnośnikiem nie da się podbić odsłonięć", () => {
    // Instancja pozytywna: zwykły cel przechodzi, więc odmowa niżej coś znaczy.
    expect(parametryPrzejsciaSchemat.safeParse({ cel: "mapa" }).success).toBe(true);
    for (const cel of Object.values(CEL_ODSLONIECIA)) {
      expect(parametryPrzejsciaSchemat.safeParse({ cel }).success).toBe(false);
    }
  });

  it("formularz przyjmuje tylko telefon i e-mail", () => {
    expect(daneOdsloniecia.safeParse({ slug: Z_EMAILEM, dana: "email" }).success).toBe(true);
    expect(daneOdsloniecia.safeParse({ slug: Z_EMAILEM, dana: "adres" }).success).toBe(false);
  });
});

describe("kogo liczymy", () => {
  it("klienta i anonima w zwykłej przeglądarce", () => {
    expect(czyLiczycOdsloniecie(ANONIM, FIRMA_A, PRZEGLADARKA)).toBe(true);
    const klient: Widz = { rodzaj: "klient", userId: UZYTKOWNIK };
    expect(czyLiczycOdsloniecie(klient, FIRMA_A, PRZEGLADARKA)).toBe(true);
  });

  it("nie liczymy robota", () => {
    const robot = new Headers({ "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" });
    expect(czyLiczycOdsloniecie(ANONIM, FIRMA_A, robot)).toBe(false);
  });

  it("nie liczymy moderatora, bo to my sprawdzamy własny katalog", () => {
    const moderator: Widz = { rodzaj: "moderator", userId: UZYTKOWNIK };
    expect(czyLiczycOdsloniecie(moderator, FIRMA_A, PRZEGLADARKA)).toBe(false);
  });

  it("nie liczymy firmy u siebie, ale liczymy ją u innych", () => {
    const firma: Widz = {
      rodzaj: "firma",
      userId: UZYTKOWNIK,
      companyId: FIRMA_A,
      abonament: true,
    };
    expect(czyLiczycOdsloniecie(firma, FIRMA_A, PRZEGLADARKA)).toBe(false);
    expect(czyLiczycOdsloniecie(firma, FIRMA_B, PRZEGLADARKA)).toBe(true);
  });
});
