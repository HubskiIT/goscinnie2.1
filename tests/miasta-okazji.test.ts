import { describe, expect, test } from "vitest";
import { pobierzMiejscowosc } from "@/content/miejscowosci";
import type { Lokal } from "@/content/ogloszenia";
import { miastaOkazji } from "@/lib/miasta-okazji";

function lokalW(slug: string): Lokal {
  const zRejestru = pobierzMiejscowosc(slug);
  if (!zRejestru) throw new Error(`Brak miejscowości ${slug} w rejestrze`);
  const { nazwa, gmina, powiat, wojewodztwo } = zRejestru;
  const miejscowosc = { slug, nazwa, gmina, powiat, wojewodztwo, odlegloscOdCentrumKm: null };
  return {
    slug: `lokal-${slug}`,
    nazwa: `Lokal ${slug}`,
    rodzaj: "sala-weselna",
    status: "active",
    przykladowe: false,
    miejscowosc,
    cenaOdGrosze: null,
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

describe("miasta na stronie okazji", () => {
  test("ten sam slug podany dwa razy daje jeden kafel", () => {
    const wynik = miastaOkazji(["wroclaw", "wroclaw"], [lokalW("wroclaw")]);
    expect(wynik.map((m) => m.slug)).toEqual(["wroclaw"]);
  });

  test("dwie wsie o tej samej nazwie dostają dopisek powiatu", () => {
    const wynik = miastaOkazji(["konary-winsko", "konary-mogilany"], []);
    const nazwy = wynik.map((m) => m.nazwa);
    expect(new Set(nazwy).size).toBe(2);
    expect(nazwy).toContain("Konary (powiat wołowski)");
    expect(nazwy).toContain("Konary (powiat krakowski)");
  });

  test("nazwa bez powtórzenia zostaje bez dopisku", () => {
    const wynik = miastaOkazji(["konary-winsko", "wroclaw"], []);
    expect(wynik.map((m) => m.nazwa)).toEqual(["Konary", "Wrocław"]);
  });

  test("miasta z większą liczbą lokali idą pierwsze", () => {
    const wynik = miastaOkazji(
      ["konary-winsko", "wroclaw"],
      [lokalW("wroclaw"), lokalW("wroclaw"), lokalW("konary-winsko")],
    );
    expect(wynik).toEqual([
      { slug: "wroclaw", nazwa: "Wrocław", liczba: 2 },
      { slug: "konary-winsko", nazwa: "Konary", liczba: 1 },
    ]);
  });
});
