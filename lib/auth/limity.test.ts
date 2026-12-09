/**
 * Wybór zaufanego nagłówka z adresem IP klienta zależnie od środowiska.
 *
 * Reguła bezpieczeństwa (docs/decyzje/003):
 *   1. Na VPS z Coolify/Traefik (`VERCEL` nieustawione) ufamy `x-real-ip`
 *      i ODRZUCAMY zarówno `x-forwarded-for`, jak i podrobiony `x-vercel-forwarded-for`.
 *   2. Na Vercelu (`VERCEL=1`) ufamy wyłącznie `x-vercel-forwarded-for`
 *      i ODRZUCAMY podrobiony `x-real-ip` oraz `x-forwarded-for`.
 *   3. Jawne `ZAUFANY_NAGLOWEK_IP` (np. `cf-connecting-ip`) ma pierwszeństwo.
 *   4. Surowy `x-forwarded-for` wolno odczytać wyłącznie poza produkcją.
 */
import { describe, expect, it } from "vitest";
import { adresIp, zaufanyNaglowekIp } from "./limity";

describe("zaufanyNaglowekIp", () => {
  it("domyślnie na VPS / Coolify wskazuje x-real-ip", () => {
    expect(zaufanyNaglowekIp({ NODE_ENV: "production" })).toBe("x-real-ip");
  });

  it("na Vercelu wskazuje x-vercel-forwarded-for", () => {
    expect(zaufanyNaglowekIp({ NODE_ENV: "production", VERCEL: "1" })).toBe(
      "x-vercel-forwarded-for",
    );
  });

  it("jawna zmienna ZAUFANY_NAGLOWEK_IP nadpisuje domyślny wybór", () => {
    expect(
      zaufanyNaglowekIp({
        NODE_ENV: "production",
        VERCEL: "1",
        ZAUFANY_NAGLOWEK_IP: "  CF-Connecting-IP ",
      }),
    ).toBe("cf-connecting-ip");
  });
});

describe("adresIp na produkcji", () => {
  it("na Coolify/Traefik czyta x-real-ip i ignoruje podrobiony x-vercel-forwarded-for oraz x-forwarded-for", () => {
    const naglowki = new Headers({
      "x-real-ip": "203.0.113.10",
      "x-vercel-forwarded-for": "198.51.100.99",
      "x-forwarded-for": "192.0.2.55",
    });

    expect(adresIp(naglowki, { NODE_ENV: "production" })).toBe("203.0.113.10");
  });

  it("na Coolify/Traefik bez x-real-ip zwraca nieznany zamiast ufać podrobionym nagłówkom", () => {
    const naglowki = new Headers({
      "x-vercel-forwarded-for": "198.51.100.99",
      "x-forwarded-for": "192.0.2.55",
    });

    expect(adresIp(naglowki, { NODE_ENV: "production" })).toBe("nieznany");
  });

  it("na Vercelu czyta x-vercel-forwarded-for i ignoruje podrobiony x-real-ip", () => {
    const naglowki = new Headers({
      "x-vercel-forwarded-for": "198.51.100.77, 10.0.0.1",
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "192.0.2.55",
    });

    expect(adresIp(naglowki, { NODE_ENV: "production", VERCEL: "1" })).toBe("198.51.100.77");
  });
});

describe("adresIp poza produkcją", () => {
  it("lokalnie i w testach dopuszcza x-forwarded-for, gdy nie ma nagłówka brzegu", () => {
    const naglowki = new Headers({
      "x-forwarded-for": "198.51.100.42, 10.0.0.1",
    });

    expect(adresIp(naglowki, { NODE_ENV: "test" })).toBe("198.51.100.42");
  });
});
