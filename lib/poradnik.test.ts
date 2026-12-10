/**
 * Reguła biznesowa: wpis bez wyjścia głównego nie trafia do ludzi.
 *
 * Z `docs/poradnik.md`: nie publikujemy wpisu, który nie ma zaplanowanego
 * jednego, konkretnego wyjścia do katalogu albo do zlecenia. Tekst z ruchem,
 * który nie oddaje go dalej, nie jest sukcesem, tylko kosztem hostingu.
 *
 * Czułość sprawdzona: po zamianie `wpisyDoPublikacji` na zwracanie całego
 * `WPISY` bez filtra padają testy „wpis bez wyjścia głównego nie wychodzi
 * do publikacji", „pobierzWpis nie znajduje wpisu bez wyjścia głównego"
 * oraz „wpisyOkazji nie zwraca szkicu".
 *
 * Druga reguła w tym pliku: węzeł `/poradnik/okazja/{okazja}` powstaje tylko
 * tam, gdzie ma co zebrać. Węzeł z jednym odnośnikiem powtarza tytuł i opis
 * wpisu, do którego prowadzi, i staje z nim w wynikach o tę samą frazę.
 */
import { describe, expect, it } from "vitest";
import type { Lokal } from "@/content/ogloszenia";
import { pobierzOkazje_ } from "@/content/okazje";
import {
  MIN_WPISOW_NA_WEZEL,
  okazjeZWezlem,
  pobierzWpis,
  WPISY,
  wpisyDoPublikacji,
  wpisyOkazji,
} from "@/content/poradnik";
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

describe("wpisyOkazji", () => {
  it("nie zwraca szkicu", () => {
    /*
     * Zasiew jest prawdziwy: szkic w `WPISY` ma okazję „wesele", tę samą co
     * wpisy opublikowane. Gdyby `wpisyOkazji` filtrowało `WPISY` zamiast
     * `wpisyDoPublikacji`, szkic trafiłby i do bloku na stronie okazji,
     * i do wpisów pokrewnych, i do węzła.
     */
    const szkice = WPISY.filter((w) => w.wyjscieGlowne === null);
    expect(szkice.length, "zasiew testu jest zły: w WPISY nie ma żadnego szkicu").toBeGreaterThan(
      0,
    );

    for (const szkic of szkice) {
      expect(wpisyOkazji(szkic.okazja)).not.toContain(szkic);
    }
  });

  it("zwraca wyłącznie wpisy o wskazanej okazji", () => {
    for (const wpis of wpisyDoPublikacji()) {
      const znalezione = wpisyOkazji(wpis.okazja);
      expect(znalezione).toContain(wpis);
      for (const inny of znalezione) {
        expect(inny.okazja).toBe(wpis.okazja);
      }
    }
  });
});

describe("reguła: węzeł okazji tylko tam, gdzie ma co zebrać", () => {
  it("każda okazja z węzłem ma co najmniej tyle wpisów, ile wymaga próg", () => {
    for (const okazja of okazjeZWezlem()) {
      expect(wpisyOkazji(okazja).length).toBeGreaterThanOrEqual(MIN_WPISOW_NA_WEZEL);
    }
  });

  it("okazja poniżej progu nie dostaje węzła", () => {
    const okazjeWpisow = [...new Set(wpisyDoPublikacji().map((w) => w.okazja))];
    const ponizejProgu = okazjeWpisow.filter((o) => wpisyOkazji(o).length < MIN_WPISOW_NA_WEZEL);
    expect(
      ponizejProgu.length,
      "zasiew testu jest zły: każda okazja z wpisami przekracza próg, więc test nie sprawdza niczego",
    ).toBeGreaterThan(0);

    for (const okazja of ponizejProgu) {
      expect(okazjeZWezlem()).not.toContain(okazja);
    }
  });

  it("okazja z węzłem istnieje w słowniku okazji", () => {
    /*
     * `generateStaticParams` węzła bierze slugi stąd. Slug, którego nie ma
     * w `content/okazje.ts`, zbudowałby adres oddający 404 i wpisany
     * jednocześnie do mapy witryny.
     */
    for (const okazja of okazjeZWezlem()) {
      expect(pobierzOkazje_(okazja), `okazji „${okazja}" nie ma w słowniku`).toBeDefined();
    }
  });
});
