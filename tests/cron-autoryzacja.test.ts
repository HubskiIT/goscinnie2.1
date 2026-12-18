/**
 * Kto może odpalić opiekuna klienta.
 *
 * Reguła biznesowa: maszynowe wywołanie `/api/cron/opiekun-klienta` przechodzi
 * wyłącznie z poprawnym sekretem. Ten endpoint wysyła maile do klientów
 * i do lokali, więc otwarty jest zaproszeniem do wysyłki w naszym imieniu.
 *
 * Wcześniej przy pustym `CRON_SECRET` przepuszczał każde żądanie z nagłówkiem
 * `User-Agent` zaczynającym się od `vercel-cron/`. Na Vercelu tego nagłówka
 * nie dało się podrobić z zewnątrz, na Railwayu, gdzie serwis stoi dzisiaj,
 * jest zwykłym tekstem i ustawi go każdy curl. Patrz decyzja 012.
 *
 * Nie wymaga bazy.
 */
import { describe, expect, it } from "vitest";
import { czyPoprawnySekretCrona } from "@/app/api/cron/opiekun-klienta/route";

const SEKRET = "sekret-z-railwaya";

describe("sekret crona", () => {
  it("poprawny nagłówek przechodzi", () => {
    expect(czyPoprawnySekretCrona(`Bearer ${SEKRET}`, SEKRET)).toBe(true);
  });

  it("obcina spacje wokół sekretu po stronie serwera", () => {
    // Wartość wklejona w panel Railwaya potrafi przyjechać ze spacją na końcu.
    expect(czyPoprawnySekretCrona(`Bearer ${SEKRET}`, `  ${SEKRET}  `)).toBe(true);
  });

  it("cudzy sekret nie przechodzi", () => {
    expect(czyPoprawnySekretCrona("Bearer inny-sekret", SEKRET)).toBe(false);
  });

  it("sam sekret bez słowa Bearer nie przechodzi", () => {
    expect(czyPoprawnySekretCrona(SEKRET, SEKRET)).toBe(false);
  });

  it("brak nagłówka nie przechodzi", () => {
    expect(czyPoprawnySekretCrona(null, SEKRET)).toBe(false);
  });

  /*
   * Serce tej zmiany. Przy braku sekretu po stronie serwera nie ma żadnej
   * drogi maszynowej: ani pustej, ani po nagłówku przeglądarki. Cicha zgoda
   * przy brakującej konfiguracji jest dokładnie tym, co tu usuwamy.
   */
  it("brak sekretu po stronie serwera nie przepuszcza niczego", () => {
    expect(czyPoprawnySekretCrona("Bearer cokolwiek", undefined)).toBe(false);
    expect(czyPoprawnySekretCrona("Bearer cokolwiek", "")).toBe(false);
    expect(czyPoprawnySekretCrona("Bearer cokolwiek", "   ")).toBe(false);
    expect(czyPoprawnySekretCrona(null, undefined)).toBe(false);
  });
});

describe("furtka po nagłówku User-Agent", () => {
  it("zniknęła z kodu trasy", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const kod = readFileSync(
      join(__dirname, "..", "app", "api", "cron", "opiekun-klienta", "route.ts"),
      "utf8",
    );

    /*
     * Sprawdzamy brak wywołania, nie brak słowa: samo „vercel-cron” stoi
     * w komentarzu, który tłumaczy, czemu tej furtki już nie ma, i ma tam zostać.
     */
    expect(kod).not.toContain('headers.get("user-agent")');
    // Instancja pozytywna: trasa nadal czyta nagłówek autoryzacji.
    expect(kod).toContain('headers.get("authorization")');
  });
});
