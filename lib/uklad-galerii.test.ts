import { describe, expect, it } from "vitest";
import { udzialZdjecia, ukladGalerii } from "@/lib/uklad-galerii";

const PLAKAT = { szerokosc: 1000, wysokosc: 2000 };
const KWADRAT = { szerokosc: 1000, wysokosc: 1000 };
const POZIOME = { szerokosc: 2000, wysokosc: 1000 };

describe("układ galerii imprezy", () => {
  it("pionowy plakat i dwa zdjęcia stoją w jednym rzędzie", () => {
    const uklad = ukladGalerii([PLAKAT, KWADRAT, POZIOME]);

    expect(uklad.kolumna).toBe(false);
    expect(uklad.udzialGlownego).toBe(50);
    expect(uklad.udzialReszty).toBe(300);
  });

  it("przy poziomym głównym dwa pozostałe idą w kolumnę o tej samej wysokości", () => {
    const uklad = ukladGalerii([POZIOME, KWADRAT, POZIOME]);

    expect(uklad.kolumna).toBe(true);
    // Kolumna o szerokości u ma wysokość u/1 + u/2, a rząd ma wysokość 100.
    expect(uklad.udzialReszty * (1 + 1 / 2)).toBeCloseTo(100);
  });

  it("dwa poziome zdjęcia zostają obok siebie", () => {
    expect(ukladGalerii([POZIOME, POZIOME]).kolumna).toBe(false);
  });

  it("samotny plakat nie rozciąga się na całą szerokość strony", () => {
    expect(ukladGalerii([PLAKAT]).maksSzerokosc).toBe(340);
  });

  it("udział pionowego zdjęcia nie spada poniżej 1, więc wypełnia ono swoje pole", () => {
    expect(udzialZdjecia(PLAKAT)).toBeGreaterThanOrEqual(1);
  });
});
