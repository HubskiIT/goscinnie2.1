/**
 * Opis z pozyskania: składanie i rozbieranie muszą do siebie pasować.
 *
 * Reguła: profil pokazuje kontakt w bocznym panelu, więc z opisu znika
 * dopisek, który dokleił import. Znika wyłącznie on. Opis poprawiony przez
 * właściciela po przejęciu profilu zostaje słowo w słowo.
 */
import { describe, expect, it } from "vitest";
import { opisBezDopisku, opisDoKatalogu } from "@/lib/pozyskania/opis";

const PONTI = {
  opisFirmy: "Restauracja nad Odrą z widokiem na Ostrów Tumski.",
  adres: "ul. Drobnera 5, Wrocław",
  telefon: "+48 795 525 225",
  www: "https://ponti.restaurant",
  zrodloUrl: "https://www.wroclaw.pl/sylwester",
};

describe("opis z pozyskania", () => {
  it("import dokleja kontakt i źródło za opisem z ogłoszenia", () => {
    // Kształt, który leży dziś w bazie przy czternastu lokalach z importu.
    expect(opisDoKatalogu(PONTI)).toBe(
      [
        "Restauracja nad Odrą z widokiem na Ostrów Tumski.",
        "Adres: ul. Drobnera 5, Wrocław\nTelefon: +48 795 525 225\nStrona: https://ponti.restaurant",
        "Informacje na podstawie ogłoszenia w serwisie wroclaw.pl.",
      ].join("\n\n"),
    );
  });

  it("profil dostaje z powrotem sam opis z ogłoszenia", () => {
    expect(opisBezDopisku(opisDoKatalogu(PONTI), PONTI)).toBe(PONTI.opisFirmy);
  });

  it("bez telefonu i strony też ucina dokładnie dopisek", () => {
    const bezKontaktu = { ...PONTI, telefon: null, www: null };
    expect(opisBezDopisku(opisDoKatalogu(bezKontaktu), bezKontaktu)).toBe(PONTI.opisFirmy);
  });

  it("opis poprawiony przez właściciela zostaje bez zmian", () => {
    // Właściciel zmienił numer w opisie: dopisek już się nie zgadza.
    const poprawiony = opisDoKatalogu(PONTI).replace("+48 795 525 225", "+48 600 000 000");
    expect(opisBezDopisku(poprawiony, PONTI)).toBe(poprawiony);
  });

  it("opis bez żadnego dopisku zostaje bez zmian", () => {
    const wlasny = "Sala na 120 osób, parking pod budynkiem.";
    expect(opisBezDopisku(wlasny, PONTI)).toBe(wlasny);
  });

  it("oficjalna strona firmy dostaje dopisek o stronie firmy zamiast serwisu", () => {
    const firma = {
      ...PONTI,
      www: "https://artlove.pl",
      zrodloUrl: "https://artlove.pl/oferta-fotografii-slubnej-mazowsze/",
    };
    const wynik = opisDoKatalogu(firma);
    expect(wynik).toContain("Informacje na podstawie oficjalnej strony firmy (artlove.pl).");
    expect(opisBezDopisku(wynik, firma)).toBe(firma.opisFirmy);
  });

  it("ucina też starszą wersję dopisku, która leży w bazie przy oficjalnych stronach", () => {
    const firma = { ...PONTI, zrodloUrl: "https://ponti.restaurant/oferta" };
    const stary = [
      firma.opisFirmy,
      `Adres: ${firma.adres}\nTelefon: ${firma.telefon}\nStrona: ${firma.www}`,
      "Informacje na podstawie ogłoszenia w serwisie ponti.restaurant.",
    ].join("\n\n");
    expect(opisBezDopisku(stary, firma)).toBe(firma.opisFirmy);
  });
});
