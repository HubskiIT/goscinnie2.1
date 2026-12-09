/**
 * Pakiety menu, diety i catering poza obiektem.
 *
 * Reguła biznesowa: cena jedzenia zależy od okazji, a nie od obiektu.
 * `companies.price_from` jest jedną liczbą na cały obiekt, a wesele kosztuje
 * tam 420 zł od osoby, stypa 90 zł, a przerwa kawowa 35 zł. Jedna liczba nie
 * opisze tych trzech i w każdym z trzech przypadków wprowadza klienta w błąd.
 *
 * Druga reguła, ta sama co wszędzie w tym katalogu: „nie ma” to nie to samo
 * co „nie wiadomo”. Lokal, który odpowiedział przecząco na pytanie o menu dla
 * dzieci, odpada z filtru. Lokal, który nie odpowiedział, schodzi pod wyniki.
 *
 * Zasiew ustawia to na dwóch lokalach o tej samej pojemności i cenie, żeby
 * o wyniku filtru nie mogło rozstrzygnąć żadne inne kryterium.
 */
import { describe, expect, it } from "vitest";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { pobierzFirmeKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import { lokalZFirmy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);

const Z_MENU = "lokal-z-noclegiem";
const BEZ_MENU = "lokal-bez-noclegu";
const NIC_NIE_WIADOMO = "lokal-bez-szczegolow";

function kryteria(udogodnienia: readonly string[]): KryteriaLokali {
  return {
    rodzaj: null,
    okazja: null,
    miejscowosc: null,
    promienKm: 25,
    goscie: null,
    termin: null,
    udogodnienia,
    cechySal: [],
  };
}

async function lokale() {
  const firmy = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
  return firmy.map(lokalZFirmy);
}

describe("pakiety menu", () => {
  it("profil niesie pakiety w kolejności, z ceną od osoby i przypisaną okazją", async () => {
    const lokal = await pobierzFirmeKatalogu(ANONIM, Z_MENU);
    if (!lokal) throw new Error("Zasiew nie ma lokalu z pakietami.");

    expect(lokal.pakietyMenu.map((p) => p.nazwa)).toEqual([
      "Pakiet weselny Złoty",
      "Obiad stypowy",
      "Przerwa kawowa",
    ]);

    const weselny = lokal.pakietyMenu[0];
    const stypowy = lokal.pakietyMenu[1];
    const kawowa = lokal.pakietyMenu[2];
    if (!weselny || !stypowy || !kawowa) throw new Error("Brak pakietów.");

    expect(weselny.okazja).toBe("wesele");
    expect(stypowy.okazja).toBe("stypa");
    /*
     * Pakiet bez okazji musi przejść przez lewe złączenie z `event_types`.
     * Złączenie wewnętrzne ucięłoby właśnie ten, czyli najczęstszy przypadek:
     * większość pakietów jest „na każdą okazję”.
     */
    expect(kawowa.okazja).toBeNull();

    // To jest sedno: ta sama kuchnia, cena różna kilkukrotnie.
    expect(weselny.cenaOdOsoby).toBeGreaterThan(stypowy.cenaOdOsoby * 3);
  });

  it("pakiet zdjęty z oferty nie pokazuje się na profilu, choć został w bazie", async () => {
    const lokal = await pobierzFirmeKatalogu(ANONIM, Z_MENU);
    if (!lokal) throw new Error("Zasiew nie ma lokalu z pakietami.");

    /*
     * Zasiew ma taki pakiet („Pakiet zeszłoroczny”) i to jest warunek
     * sprawdzalności tej bariery: bez ani jednego zarchiwizowanego wiersza
     * zdjęcie warunku z zapytania niczego by nie zmieniło.
     */
    expect(lokal.pakietyMenu.map((p) => p.nazwa)).not.toContain("Pakiet zeszłoroczny");
    // A żywe pakiety są, więc „nie ma” nie bierze się z pustej listy.
    expect(lokal.pakietyMenu.length).toBeGreaterThan(0);
  });

  it("lokal bez opisanych pakietów ma pustą listę, a nie podrobiony pakiet z ceny obiektu", async () => {
    const lokal = await pobierzFirmeKatalogu(ANONIM, BEZ_MENU);
    if (!lokal) throw new Error("Zasiew nie ma lokalu bez pakietów.");

    expect(lokal.pakietyMenu).toEqual([]);
    // A cenę obiektu ma, więc „pusto” nie bierze się z pustego lokalu.
    expect(lokal.cenaOd).not.toBeNull();
  });
});

describe("filtry jedzenia", () => {
  it("menu dla dzieci zostawia lokal, który je ma, i wycina ten, który go jawnie nie ma", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(
      kryteria(["menu-dla-dzieci"]),
      wszystkie,
    );

    expect(znalezione.map((l) => l.slug)).toContain(Z_MENU);
    expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_MENU);
    // Odpowiedział przecząco, więc nie chowa się w „nie wiadomo”.
    expect(bezDanych.map((l) => l.slug)).not.toContain(BEZ_MENU);
    // A ten nie odpowiedział wcale.
    expect(bezDanych.map((l) => l.slug)).toContain(NIC_NIE_WIADOMO);
  });

  it("catering u klienta jest filtrem, nie tylko zdaniem w opisie", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione } = wyszukajLokale(kryteria(["catering-na-zewnatrz"]), wszystkie);

    expect(znalezione.map((l) => l.slug)).toContain(Z_MENU);
    expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_MENU);
  });

  it("własny tort i opcje wegetariańskie też zawężają", async () => {
    const wszystkie = await lokale();

    for (const filtr of ["wlasny-tort", "menu-wege"]) {
      const { lokale: znalezione } = wyszukajLokale(kryteria([filtr]), wszystkie);
      expect(znalezione.map((l) => l.slug)).toContain(Z_MENU);
      expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_MENU);
    }
  });
});

describe("diety na profilu", () => {
  it("lokal z kompletem diet niesie je wszystkie, a lokal bez nich ma jawne nie", async () => {
    const zMenu = await pobierzFirmeKatalogu(ANONIM, Z_MENU);
    const bezMenu = await pobierzFirmeKatalogu(ANONIM, BEZ_MENU);
    const nieWiadomo = await pobierzFirmeKatalogu(ANONIM, NIC_NIE_WIADOMO);
    if (!zMenu || !bezMenu || !nieWiadomo) throw new Error("Brak lokali zasiewu.");

    expect(zMenu.jedzenie.weganskie).toBe(true);
    expect(zMenu.jedzenie.cateringZasiegKm).toBe(60);

    expect(bezMenu.jedzenie.weganskie).toBe(false);
    expect(bezMenu.jedzenie.cateringNaZewnatrz).toBe(false);

    // Trzeci stan: pytanie bez odpowiedzi, a nie odpowiedź przecząca.
    expect(nieWiadomo.jedzenie.weganskie).toBeNull();
    expect(nieWiadomo.jedzenie.cateringNaZewnatrz).toBeNull();
  });
});
