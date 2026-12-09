/**
 * Reguła biznesowa: wpis bez wyjścia głównego nie trafia do ludzi.
 *
 * Z `docs/poradnik.md`: nie publikujemy wpisu, który nie ma zaplanowanego
 * jednego, konkretnego wyjścia do katalogu albo do zlecenia. Tekst z ruchem,
 * który nie oddaje go dalej, nie jest sukcesem, tylko kosztem hostingu.
 *
 * Czułość sprawdzona: po zamianie `wpisyDoPublikacji` na zwracanie całego
 * `WPISY` bez filtra padają testy „wpis bez wyjścia głównego nie wychodzi
 * do publikacji" i „pobierzWpis nie znajduje wpisu bez wyjścia głównego".
 */
import { describe, expect, it } from "vitest";
import type { Lokal } from "@/content/ogloszenia";
import { pobierzWpis, WPISY, wpisyDoPublikacji } from "@/content/poradnik";
import { kosztPrzyjecia, statystykiCen } from "./poradnik";

function lokal(rodzaj: string, cenaOdGrosze: number | null): Lokal {
  return {
    slug: `l-${cenaOdGrosze ?? "bez"}-${rodzaj}`,
    nazwa: "Lokal",
    rodzaj,
    status: "active",
    przykladowe: false,
    miejscowosc: {
      slug: "krakow",
      nazwa: "Kraków",
      gmina: "Kraków",
      powiat: "Kraków",
      wojewodztwo: "małopolskie",
      odlegloscOdCentrumKm: null,
    },
    cenaOdGrosze,
    jednostkaCeny: "za osobę",
    pojemnoscMin: null,
    pojemnoscMax: null,
    opis: "",
    udogodnienia: [],
    szczegolyZnane: false,
    sale: [],
    okazje: [],
    okazjeZnane: false,
  };
}

describe("reguła: wpis bez wyjścia głównego nie wychodzi do publikacji", () => {
  it("wpis bez wyjścia głównego nie wychodzi do publikacji", () => {
    /*
     * Szkic jest prawdziwy i leży w `WPISY`, a nie zmyślony tutaj. To jest
     * warunek czułości tego testu: gdyby `wpisyDoPublikacji` przestało
     * filtrować, lista urosłaby o ten wpis i asercja padłaby. Szkic żyjący
     * wyłącznie w pliku testowym nie sprawdzałby niczego.
     */
    const szkice = WPISY.filter((w) => w.wyjscieGlowne === null);
    expect(szkice.length, "zasiew testu jest zły: w WPISY nie ma żadnego szkicu").toBeGreaterThan(
      0,
    );

    const opublikowane = wpisyDoPublikacji();
    for (const szkic of szkice) {
      expect(opublikowane).not.toContain(szkic);
    }
    // Instancja pozytywna: gdyby filtr wycinał wszystko, test nic by nie dowodził.
    expect(opublikowane.length).toBeGreaterThan(0);
  });

  it("każdy opublikowany wpis ma wyjście główne i prowadzi ono w głąb serwisu", () => {
    const wpisy = wpisyDoPublikacji();
    expect(wpisy.length).toBeGreaterThan(0);

    for (const wpis of wpisy) {
      expect(wpis.wyjscieGlowne, `${wpis.slug} nie ma wyjścia głównego`).not.toBeNull();
      expect(wpis.wyjscieGlowne?.trasa.startsWith("/")).toBe(true);
      expect(wpis.wyjscieGlowne?.trasa.startsWith("//")).toBe(false);
    }
  });

  it("pobierzWpis nie znajduje wpisu bez wyjścia głównego", () => {
    // Instancja pozytywna gdzie indziej: wpis, który wyjście ma, jest znajdowany.
    const istniejacy = WPISY.find((w) => w.wyjscieGlowne !== null);
    expect(istniejacy).toBeDefined();
    expect(pobierzWpis(istniejacy?.slug ?? "")).toBeDefined();

    const szkic = WPISY.find((w) => w.wyjscieGlowne === null);
    expect(szkic, "zasiew testu jest zły: w WPISY nie ma szkicu").toBeDefined();
    expect(pobierzWpis(szkic?.slug ?? "")).toBeUndefined();
  });

  it("slugi wpisów są unikalne", () => {
    const slugi = WPISY.map((w) => w.slug);
    expect(new Set(slugi).size).toBe(slugi.length);
  });
});

describe("statystykiCen", () => {
  it("liczy medianę, nie średnią", () => {
    // 100, 200, 1300: średnia to 533, mediana 200. Jeden pałac nie ma
    // przesuwać liczby, którą czyta ktoś planujący budżet.
    const wynik = statystykiCen(
      [lokal("hotel", 10_000), lokal("hotel", 20_000), lokal("hotel", 130_000)],
      ["hotel"],
    );

    expect(wynik?.mediana).toBe(20_000);
    expect(wynik?.najtanszy).toBe(10_000);
    expect(wynik?.najdrozszy).toBe(130_000);
    expect(wynik?.zCena).toBe(3);
  });

  it("pomija lokale bez ceny, ale liczy je jako obiekty okazji", () => {
    const wynik = statystykiCen(
      [lokal("hotel", 10_000), lokal("hotel", null), lokal("hotel", 30_000)],
      ["hotel"],
    );

    expect(wynik?.obiektow).toBe(3);
    expect(wynik?.zCena).toBe(2);
    expect(wynik?.mediana).toBe(20_000);
  });

  it("zwraca null, gdy żaden pasujący lokal nie podał ceny", () => {
    expect(statystykiCen([lokal("hotel", null)], ["hotel"])).toBeNull();
  });

  it("zwraca null, gdy żaden lokal nie jest rodzaju pasującego na tę okazję", () => {
    // Test negatywny z instancją pozytywną obok: lokal w zbiorze istnieje
    // i ma cenę, tylko innego rodzaju niż te, które pasują na tę okazję.
    expect(statystykiCen([lokal("klub", 10_000)], ["sala-weselna", "hotel"])).toBeNull();
    expect(statystykiCen([lokal("klub", 10_000)], ["klub"])).not.toBeNull();
  });
});

describe("kosztPrzyjecia", () => {
  it("mnoży widełki przez liczbę gości", () => {
    const statystyki = statystykiCen([lokal("hotel", 20_000), lokal("hotel", 40_000)], ["hotel"]);
    if (statystyki === null) throw new Error("zasiew testu jest zły, statystyki nie mogą być null");

    expect(kosztPrzyjecia(statystyki, 100).najtanszy).toBe(2_000_000);
    expect(kosztPrzyjecia(statystyki, 100).najdrozszy).toBe(4_000_000);
  });
});
