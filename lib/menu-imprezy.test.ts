import { describe, expect, it } from "vitest";
import { czesciMenu } from "@/lib/menu-imprezy";

describe("menu imprezy z tekstu", () => {
  it("pusta linia dzieli części, pierwsza linia jest nazwą", () => {
    expect(czesciMenu("Dania główne\nDorsz\nŁosoś\n\nDesery\nPanna cotta")).toEqual([
      { nazwa: "Dania główne", pozycje: ["Dorsz", "Łosoś"] },
      { nazwa: "Desery", pozycje: ["Panna cotta"] },
    ]);
  });

  it("czyta tekst z formularza, czyli z końcami linii CRLF", () => {
    expect(czesciMenu("Dodatki\r\nRyż\r\n\r\nDesery\r\nOwoce")).toEqual([
      { nazwa: "Dodatki", pozycje: ["Ryż"] },
      { nazwa: "Desery", pozycje: ["Owoce"] },
    ]);
  });

  it("zdejmuje wklejone wypunktowanie i nadmiarowe puste linie", () => {
    expect(czesciMenu("\n\nDesery\n• Owoce\n- Mini bezy\n\n\n\n")).toEqual([
      { nazwa: "Desery", pozycje: ["Owoce", "Mini bezy"] },
    ]);
  });

  it("brak menu nie daje żadnej części", () => {
    expect(czesciMenu(null)).toEqual([]);
    expect(czesciMenu("  \n ")).toEqual([]);
  });
});
