/**
 * Wyposażenie sal i filtry konferencyjne.
 *
 * Reguła biznesowa ma dwie części i obie są łatwe do pomylenia.
 *
 * PIERWSZA: warunek dotyczy JEDNEJ sali, nie obiektu. Hotel z rzutnikiem
 * w sali konferencyjnej i nagłośnieniem w sali balowej nie spełnia warunku
 * „rzutnik i nagłośnienie”, bo organizator wynajmuje jedną salę, a nie cały
 * obiekt. Suma po salach odpowiadałaby na pytanie, którego nikt nie zadał,
 * i wysyłałaby ludzi na oględziny po nic.
 *
 * DRUGA: trzy stany, tak samo jak przy udogodnieniach i okazjach. Sala, która
 * jawnie nie ma rzutnika, odpada. Sala, która o rzutnik nie została zapytana,
 * nie odpada, tylko schodzi pod wyniki. Bez tego pierwszy działający filtr
 * konferencyjny skasowałby z katalogu wszystko poza jednym hotelem z zasiewu.
 *
 * Zasiew stawia pod to trzy sale jednego obiektu: z kompletem, z jawnym
 * brakiem rzutnika i bez żadnej odpowiedzi o wyposażeniu.
 */
import { describe, expect, it } from "vitest";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { cechySali, OKAZJE_KONFERENCYJNE, pobierzCecheSali } from "@/content/wyposazenie-sal";
import { pobierzFirmeKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import { lokalZFirmy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);

const HOTEL = "hotel-trzy-sale";
/** Lokal bez opisanych sal: o wyposażeniu nie wiadomo nic. */
const BEZ_SAL = "lokal-bez-szczegolow";

function kryteria(cechySal: readonly string[]): KryteriaLokali {
  return {
    rodzaj: null,
    okazja: null,
    miejscowosc: null,
    promienKm: 25,
    goscie: null,
    termin: null,
    udogodnienia: [],
    cechySal,
  };
}

async function lokale() {
  const firmy = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
  return firmy.map(lokalZFirmy);
}

describe("wyposażenie sal", () => {
  it("sala konferencyjna niesie komplet, balowa jawnie nie ma rzutnika, kameralna nie odpowiedziała", async () => {
    const hotel = await pobierzFirmeKatalogu(ANONIM, HOTEL);
    if (!hotel) throw new Error("Zasiew nie ma hotelu z salami.");

    const konferencyjna = hotel.sale.find((s) => s.nazwa === "Sala Konferencyjna");
    const balowa = hotel.sale.find((s) => s.nazwa === "Sala Wielka");
    const kameralna = hotel.sale.find((s) => s.nazwa === "Salon Kameralny");
    if (!konferencyjna || !balowa || !kameralna) throw new Error("Brak sal zasiewu.");

    expect(cechySali(konferencyjna)).toContain("rzutnik");
    expect(cechySali(konferencyjna)).toContain("wifi");

    /*
     * Balowa odpowiedziała na to samo pytanie przecząco. Bez tego wariantu
     * test „obiekt bez rzutnika odpada” przechodziłby także wtedy, gdyby kod
     * uznawał za wyposażoną wyłącznie pierwszą salę z listy.
     */
    expect(balowa.rzutnik).toBe(false);
    expect(cechySali(balowa)).not.toContain("rzutnik");
    expect(cechySali(balowa)).toContain("naglosnienie");

    // Kameralna nie odpowiedziała na żadne pytanie o wyposażenie.
    expect(kameralna.rzutnik).toBeNull();
    expect(kameralna.wifi).toBeNull();
  });
});

describe("filtr cech sali", () => {
  it("obiekt wychodzi, gdy jedna z jego sal ma zaznaczoną cechę", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione } = wyszukajLokale(kryteria(["rzutnik"]), wszystkie);
    expect(znalezione.map((l) => l.slug)).toContain(HOTEL);
  });

  it("dwie cechy muszą być w TEJ SAMEJ sali, nie w dwóch różnych", async () => {
    const wszystkie = await lokale();

    // Osobno każda cecha jest w obiekcie: rzutnik w konferencyjnej,
    // oświetlenie sceniczne w balowej.
    expect(wyszukajLokale(kryteria(["rzutnik"]), wszystkie).lokale.map((l) => l.slug)).toContain(
      HOTEL,
    );
    expect(wyszukajLokale(kryteria(["scena"]), wszystkie).lokale.map((l) => l.slug)).toContain(
      HOTEL,
    );

    /*
     * Razem nie ma ich żadna pojedyncza sala, więc obiekt odpada. To jest
     * cała reguła: wynajmuje się salę, a nie obiekt.
     */
    const razem = wyszukajLokale(kryteria(["rzutnik", "scena"]), wszystkie);
    expect(razem.lokale.map((l) => l.slug)).not.toContain(HOTEL);
    // I nie chowa się w „nie wiadomo”: obie sale odpowiedziały na oba pytania.
    expect(razem.bezDanych.map((l) => l.slug)).not.toContain(HOTEL);
  });

  it("lokal bez opisanych sal nie znika, tylko schodzi pod wyniki", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(kryteria(["rzutnik"]), wszystkie);

    expect(bezDanych.map((l) => l.slug)).toContain(BEZ_SAL);
    expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_SAL);
  });

  it("bez zaznaczonych cech lista „nie wiadomo” jest pusta", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(kryteria([]), wszystkie);

    expect(bezDanych).toEqual([]);
    expect(znalezione.map((l) => l.slug)).toContain(HOTEL);
    expect(znalezione.map((l) => l.slug)).toContain(BEZ_SAL);
  });
});

describe("słownik cech sali", () => {
  it("podzielność bez wpisanej liczby części to odpowiedź przecząca, nie niewiedza", () => {
    const dzielona = pobierzCecheSali("dzielona");
    if (!dzielona) throw new Error("Brak cechy „dzielona” w słowniku.");

    /*
     * Jedyna cecha, przy której puste pole znaczy „nie dzieli się”.
     * Gdyby liczyła się jako niewiadoma, każda zwykła sala weselna
     * lądowałaby przy tym filtrze w sekcji „nie wiadomo”.
     */
    expect(dzielona.czyOdpowiedziala({} as never)).toBe(true);
  });

  it("okazje konferencyjne to zamknięta, krótka lista", () => {
    // Pasek filtrów sal wisi na tej liście. Rozrost w stronę wesela znaczyłby,
    // że para szukająca sali weselnej dostaje pytanie o flipchart.
    expect(OKAZJE_KONFERENCYJNE).not.toContain("wesele");
    expect(OKAZJE_KONFERENCYJNE.length).toBeLessThanOrEqual(3);
  });
});
