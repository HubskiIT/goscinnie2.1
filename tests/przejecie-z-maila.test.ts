/**
 * Odbiór profilu ma jeden adres i jest nim osobna strona, nie kotwica na profilu.
 *
 * Reguła: profil publiczny nie namawia klienta do przejęcia profilu, a adres
 * z maili do lokali prowadzi na stronę, która istnieje.
 *
 * Dlaczego akurat te dwa warunki razem. Sam pierwszy przeszedłby też wtedy,
 * gdyby ktoś skasował całą ścieżkę przejęcia, a wtedy przycisk w zaproszeniu
 * prowadziłby donikąd i dowiedzielibyśmy się o tym od lokalu, który już raz
 * próbował. Sam drugi przeszedłby przy kafelku z powrotem na profilu.
 *
 * Nie wymaga bazy.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { przejecieProfilu } from "@/lib/trasy";

const KORZEN = join(__dirname, "..");

function tresc(...sciezka: string[]): string {
  return readFileSync(join(KORZEN, ...sciezka), "utf8");
}

/** Adres trasy Next na plik strony: /f/[slug]/przejmij → app/(publiczne)/f/[slug]/przejmij/page.tsx */
function plikStrony(adres: string): string {
  const czesci = adres
    .split("/")
    .filter(Boolean)
    .map((czesc) => (czesc === "przykladowy-lokal" ? "[slug]" : czesc));
  return join(KORZEN, "app", "(publiczne)", ...czesci, "page.tsx");
}

describe("profil publiczny", () => {
  const ekran = tresc("components", "screens", "ProfilFirmyScreen.tsx");

  it("nie namawia klienta do przejęcia profilu", () => {
    expect(ekran).not.toContain("Prowadzisz „");
    expect(ekran).not.toContain("PrzejmijProfil");
    expect(ekran).not.toContain("wezwanieDoPrzejecia");
  });

  it("nadal pokazuje to, po co klient tu przyszedł", () => {
    /*
     * Instancja pozytywna. Bez niej pusty plik zaliczyłby test powyżej,
     * a „nie ma wezwania” i „nie ma niczego” to dwie różne rzeczy.
     */
    expect(ekran).toContain("Kontakt");
    expect(ekran).toContain('dana="telefon"');
    expect(ekran).toContain('dana="email"');
  });

  it("odnośniki kontaktowe mają nofollow, żeby nie prowadzić robotów do licznika", () => {
    // Początek szukamy jawnie: `slice(-1)` przy braku dopasowania dałby pusty
    // tekst i test mówiłby o nofollow, choć zniknął cały odnośnik.
    const poczatek = ekran.indexOf('wyjscie(slug, "mapa")');
    expect(poczatek).toBeGreaterThan(-1);
    expect(ekran.slice(poczatek, poczatek + 200)).toMatch(/rel="[^"]*nofollow/);
  });
});

describe("adres odbioru profilu z maila", () => {
  const adres = przejecieProfilu("przykladowy-lokal");

  it("prowadzi na istniejącą stronę", () => {
    expect(adres).toBe("/f/przykladowy-lokal/przejmij");
    expect(existsSync(plikStrony(adres))).toBe(true);
  });

  it("żadne miejsce wysyłające maile nie używa już starej kotwicy", () => {
    const miejsca = [
      join("lib", "akcje", "zapytania.ts"),
      join("lib", "akcje", "zaproszenia.ts"),
      join("app", "api", "cron", "opiekun-klienta", "route.ts"),
    ];
    for (const miejsce of miejsca) {
      const kod = tresc(miejsce);
      expect(kod, miejsce).not.toContain("#przejmij");
      expect(kod, miejsce).toContain("trasaPrzejecia(");
    }
  });
});
