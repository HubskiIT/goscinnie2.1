import { describe, expect, it } from "vitest";
import { bezpiecznyPowrot, KREATOR_KROK_2, TRASY, trasaPoWeryfikacji } from "./trasy";

describe("bezpiecznyPowrot", () => {
  it("akceptuje wewnętrzne ścieżki względne zaczynające się od /", () => {
    expect(bezpiecznyPowrot("/dodaj-zlecenie")).toBe("/dodaj-zlecenie");
    expect(bezpiecznyPowrot("/f/dwor-testowy/zapytanie")).toBe("/f/dwor-testowy/zapytanie");
    expect(bezpiecznyPowrot("  /moje?zakladka=1  ")).toBe("/moje?zakladka=1");
  });

  it("odrzuca adresy zewnętrzne, protocol-relative (//) i puste wartości", () => {
    expect(bezpiecznyPowrot("https://evil.com")).toBeNull();
    expect(bezpiecznyPowrot("http://evil.com/moje")).toBeNull();
    expect(bezpiecznyPowrot("//evil.com")).toBeNull();
    expect(bezpiecznyPowrot("///evil.com")).toBeNull();
    expect(bezpiecznyPowrot("javascript:alert(1)")).toBeNull();
    expect(bezpiecznyPowrot("")).toBeNull();
    expect(bezpiecznyPowrot("   ")).toBeNull();
    expect(bezpiecznyPowrot(null)).toBeNull();
    expect(bezpiecznyPowrot(undefined)).toBeNull();
    expect(bezpiecznyPowrot(123)).toBeNull();
  });
});

describe("trasaPoWeryfikacji", () => {
  it("kieruje właściciela firmy do kroku 2 kreatora, a pozostałych na /moje", () => {
    expect(trasaPoWeryfikacji("company_owner")).toBe(KREATOR_KROK_2);
    expect(trasaPoWeryfikacji("client")).toBe(TRASY.moje);
    expect(trasaPoWeryfikacji(null)).toBe(TRASY.moje);
  });
});
