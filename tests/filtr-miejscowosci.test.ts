/**
 * Pole „Miejscowość” przyjmuje to, co wpisze człowiek, a zapytania o imprezy
 * porównują slug. Wpisane „Wrocław” dawało zero imprez, bo do bazy szło
 * słowo, a nie slug. Strona imprez zamienia teraz nazwę na slug przez
 * `dopasujMiejscowosc`, tak jak wyszukiwarka lokali.
 *
 * Nie wymaga bazy.
 */
import { describe, expect, it } from "vitest";
import { dopasujMiejscowosc } from "@/lib/wyszukiwanie-serwer";

describe("miejscowość wpisana przez człowieka", () => {
  it("nazwa z polskimi znakami daje slug", () => {
    expect(dopasujMiejscowosc("Wrocław")?.slug).toBe("wroclaw");
  });

  it("mała litera i brak polskich znaków dają ten sam slug", () => {
    expect(dopasujMiejscowosc("wrocław")?.slug).toBe("wroclaw");
    expect(dopasujMiejscowosc("Wroclaw")?.slug).toBe("wroclaw");
  });

  it("slug przechodzi bez zmian", () => {
    expect(dopasujMiejscowosc("wroclaw")?.slug).toBe("wroclaw");
  });

  it("nazwa zwraca poprawną pisownię do nagłówka", () => {
    expect(dopasujMiejscowosc("wrocław")?.nazwa).toBe("Wrocław");
  });
});
