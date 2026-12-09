/**
 * Sale obiektu i filtr liczby gości liczony po salach.
 *
 * Reguła biznesowa: obiekt pasuje do liczby gości, gdy **którakolwiek**
 * jego sala tylu przyjmie, w którymkolwiek ustawieniu. To jest inne pytanie
 * niż „jaka jest pojemność obiektu” i dotąd oba miały tę samą odpowiedź,
 * przez co hotel z salami na 450, 60 i 24 osoby był dla szukającego sali
 * na czterdzieści osób niewidoczny.
 *
 * Zasiew stawia pod to hotel z trzema salami, w tym jedną bez miejsc przy
 * stołach, za to z ustawieniem teatralnym. Bez tej jednej cała reguła
 * „liczymy po wszystkich ustawieniach” byłaby niesprawdzalna.
 */
import { describe, expect, it } from "vitest";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { pobierzFirmeKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import { lokalZFirmy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import { najwiekszaPojemnosc, salaDlaIluGosci } from "@/lib/sale";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);

const HOTEL = "hotel-trzy-sale";
/** Lokal z jedną pojemnością na karcie i bez opisanych sal. */
const BEZ_SAL = "lokal-bez-szczegolow";

function kryteria(goscie: number | null): KryteriaLokali {
  return {
    rodzaj: null,
    okazja: null,
    miejscowosc: null,
    promienKm: 25,
    goscie,
    termin: null,
    udogodnienia: [],
    cechySal: [],
  };
}

async function lokale() {
  const firmy = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
  return firmy.map(lokalZFirmy);
}

describe("sale obiektu", () => {
  it("profil hotelu niesie wszystkie trzy sale, w kolejności ustawionej przez firmę", async () => {
    const hotel = await pobierzFirmeKatalogu(ANONIM, HOTEL);
    if (!hotel) throw new Error("Zasiew nie ma hotelu z salami w katalogu.");

    expect(hotel.sale.map((s) => s.nazwa)).toEqual([
      "Sala Wielka",
      "Sala Konferencyjna",
      "Salon Kameralny",
    ]);
    expect(hotel.sale[0]?.metraz).toBe(490);
    expect(hotel.sale[0]?.dzieliSieNa).toBe(3);
  });

  it("lokal bez opisanych sal ma pustą listę, a nie podrobioną salę z pojemności karty", async () => {
    // Instancja pozytywna jest wyżej. Bez tego przypadku nie dałoby się
    // odróżnić „nie opisał sal” od „kod nigdy sal nie dołącza”.
    const lokal = await pobierzFirmeKatalogu(ANONIM, BEZ_SAL);
    if (!lokal) throw new Error("Zasiew nie ma lokalu bez sal w katalogu.");
    expect(lokal.sale).toEqual([]);
    expect(lokal.pojemnoscMax).not.toBeNull();
  });
});

describe("filtr liczby gości", () => {
  it("hotel znajduje się przy szukaniu sali na 40 osób, mimo minimum stu na karcie obiektu", async () => {
    const wszystkie = await lokale();
    const hotel = wszystkie.find((l) => l.slug === HOTEL);
    if (!hotel) throw new Error("Zasiew nie ma hotelu z salami.");

    /*
     * To jest cała zmiana, pokazana na liczbach zasiewu. Karta obiektu mówi
     * „od 100 osób”, bo właściciel wpisał minimum dla wesela. Filtr liczony
     * po obiekcie wycinał przez to każde zapytanie o konferencję na 40 osób,
     * choć sala konferencyjna na 60 stoi pusta. Filtr liczony po salach ją
     * znajduje.
     */
    expect(hotel.pojemnoscMin).toBe(100);

    const { lokale: znalezione } = wyszukajLokale(kryteria(40), wszystkie);
    expect(znalezione.map((l) => l.slug)).toContain(HOTEL);
  });

  it("obiekt wypada, gdy żadna jego sala nie przyjmie tylu gości", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione } = wyszukajLokale(kryteria(600), wszystkie);

    // Największa sala hotelu mieści 600 na stojąco, więc przy 601 ma wypaść.
    const { lokale: zaDuzo } = wyszukajLokale(kryteria(601), wszystkie);
    expect(znalezione.map((l) => l.slug)).toContain(HOTEL);
    expect(zaDuzo.map((l) => l.slug)).not.toContain(HOTEL);
  });

  it("lokal bez opisanych sal nadal filtruje się po pojemności z karty", async () => {
    const wszystkie = await lokale();
    const lokal = wszystkie.find((l) => l.slug === BEZ_SAL);
    if (!lokal || lokal.pojemnoscMax === null) throw new Error("Zasiew: brak lokalu bez sal.");

    const miesci = wyszukajLokale(kryteria(lokal.pojemnoscMax), wszystkie);
    const nieMiesci = wyszukajLokale(kryteria(lokal.pojemnoscMax + 1), wszystkie);

    expect(miesci.lokale.map((l) => l.slug)).toContain(BEZ_SAL);
    expect(nieMiesci.lokale.map((l) => l.slug)).not.toContain(BEZ_SAL);
  });
});

describe("rachunki na salach", () => {
  const sala = (nadpisz: Partial<Parameters<typeof salaDlaIluGosci>[0][number]>) => ({
    nazwa: "sala",
    metraz: null,
    miejscPrzyStolach: null,
    miejscNaStojaco: null,
    miejscTeatralnie: null,
    miejscSzkolnie: null,
    miejscPodkowa: null,
    dzieliSieNa: null,
    swiatloDzienne: null,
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
    ...nadpisz,
  });

  it("sala bez miejsc przy stołach liczy się przez ustawienie teatralne", () => {
    const konferencyjna = sala({ miejscTeatralnie: 60 });
    expect(salaDlaIluGosci([konferencyjna], 50)).not.toBeNull();
    expect(salaDlaIluGosci([konferencyjna], 61)).toBeNull();
  });

  it("sala bez żadnej podanej pojemności nie jest odpowiedzią na nic", () => {
    expect(salaDlaIluGosci([sala({ metraz: 300 })], 1)).toBeNull();
  });

  it("największa pojemność bierze maksimum po salach i ustawieniach", () => {
    expect(
      najwiekszaPojemnosc([sala({ miejscPrzyStolach: 100 }), sala({ miejscNaStojaco: 180 })]),
    ).toBe(180);
    expect(najwiekszaPojemnosc([])).toBeNull();
  });
});
