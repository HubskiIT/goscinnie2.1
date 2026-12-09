/**
 * Co karta lokalu pokazuje w miejscu ceny, zajawka opisu i porcje list.
 *
 * Napis „Cena niepodana” stał na każdej z 230 kart, bo żaden lokal
 * z ogłoszeń nie miał ceny od, a strona główna obiecywała, że cena jest
 * zawsze widoczna. Teraz karta bierze cenę z najbliższej imprezy, a gdy
 * nie ma i tej, nie pokazuje ceny wcale.
 *
 * Nie wymaga bazy.
 */
import { describe, expect, it } from "vitest";
import { cenaNaKarcie, zajawka } from "@/content/format";
import { adresNastepnejPorcji, odczytajIle, PORCJA } from "@/lib/porcje";

const SYLWESTER = { okazja: "Sylwester", data: "2026-12-31", cenaGrosze: 49900 };
const SYLWESTER_ZA_ZERO = { ...SYLWESTER, cenaGrosze: 0 };

describe("cena na karcie lokalu", () => {
  it("własna cena od lokalu wygrywa z ceną imprezy", () => {
    const cena = cenaNaKarcie({
      cenaOdGrosze: 18000,
      jednostkaCeny: "za osobę",
      najblizszaImpreza: SYLWESTER,
    });
    expect(cena?.glowna).toMatch(/^od 180/);
    expect(cena?.dopisek).toBe("za osobę");
  });

  it("bez własnej ceny karta pokazuje okazję i cenę biletu", () => {
    const cena = cenaNaKarcie({
      cenaOdGrosze: null,
      jednostkaCeny: "",
      najblizszaImpreza: SYLWESTER,
    });
    expect(cena?.glowna).toMatch(/^Sylwester od 499/);
    expect(cena?.dopisek).toBe("za osobę, 31 grudnia");
  });

  it("impreza bez ceny daje datę i odesłanie do lokalu, nie zero złotych", () => {
    const cena = cenaNaKarcie({
      cenaOdGrosze: null,
      jednostkaCeny: "",
      najblizszaImpreza: { ...SYLWESTER, cenaGrosze: null },
    });
    expect(cena).toEqual({ glowna: "Sylwester, 31 grudnia", dopisek: "cena u lokalu" });
  });

  it("cena zero nie daje napisu „od 0 zł”, tylko datę", () => {
    const cena = cenaNaKarcie({
      cenaOdGrosze: null,
      jednostkaCeny: "",
      najblizszaImpreza: { ...SYLWESTER_ZA_ZERO },
    });
    expect(cena?.glowna).toBe("Sylwester, 31 grudnia");
  });

  it("bez ceny i bez imprezy karta nie dostaje żadnego napisu", () => {
    expect(
      cenaNaKarcie({ cenaOdGrosze: null, jednostkaCeny: "", najblizszaImpreza: null }),
    ).toBeNull();
  });
});

describe("zajawka opisu", () => {
  it("krótki opis przechodzi w całości", () => {
    expect(zajawka("Sala nad jeziorem.")).toBe("Sala nad jeziorem.");
  });

  it("bierze tylko pierwszy akapit, bez dopisku z kontaktem", () => {
    expect(zajawka("Sala nad jeziorem.\n\nAdres: ul. Leśna 1")).toBe("Sala nad jeziorem.");
  });

  it("tnie na granicy zdania, gdy opis jest długi", () => {
    const opis = `${"Pierwsze zdanie jest dość długie i opisuje salę. ".repeat(2)}Trzecie zdanie przekracza limit znaków na karcie.`;
    const wynik = zajawka(opis, 100);
    expect(wynik.endsWith(".")).toBe(true);
    expect(wynik.length).toBeLessThanOrEqual(100);
  });

  it("jedno bardzo długie zdanie tnie na słowie z wielokropkiem", () => {
    const wynik = zajawka(`${"słowo ".repeat(60)}koniec`, 50);
    expect(wynik.endsWith("…")).toBe(true);
    expect(wynik.length).toBeLessThanOrEqual(51);
  });
});

describe("porcje list", () => {
  it("brak albo bzdura w parametrze daje jedną porcję", () => {
    expect(odczytajIle({})).toBe(PORCJA);
    expect(odczytajIle({ ile: "abc" })).toBe(PORCJA);
    expect(odczytajIle({ ile: "5" })).toBe(PORCJA);
  });

  it("ręcznie wpisana ogromna liczba nie wyciąga całej bazy", () => {
    expect(odczytajIle({ ile: "100000" })).toBe(PORCJA);
  });

  it("adres następnej porcji zachowuje filtry i powiększa porcję", () => {
    const adres = adresNastepnejPorcji("/lokale", { rodzaj: "hotel", ile: "24" }, 24, 100);
    expect(adres).toBe("/lokale?rodzaj=hotel&ile=48");
  });

  it("gdy wszystko jest już na stronie, nie ma przycisku", () => {
    expect(adresNastepnejPorcji("/lokale", {}, 24, 20)).toBeNull();
    expect(adresNastepnejPorcji("/lokale", {}, 24, 24)).toBeNull();
  });
});
