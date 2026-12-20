/**
 * Licznik przejść ma liczyć ludzi.
 *
 * Reguła biznesowa: przejście zapisuje się wyłącznie dla żądania człowieka.
 * Na tej liczbie ma stanąć zdanie wysyłane do lokalu, więc liczba podbita
 * przez crawlera jest gorsza od braku liczby: brak liczby nic nie obiecuje,
 * a fałszywa liczba kasuje zaufanie przy pierwszym sprawdzeniu.
 *
 * Trzy bariery chronią tę samą regułę i każda ma tu swój osobny test,
 * padający po zdjęciu wyłącznie jej:
 *
 *   1. `czyRobot` nie liczy przedstawiającego się robota
 *   2. `czyPobranieZGory` nie liczy pobrania z wyprzedzeniem
 *   3. `app/robots.ts` nie wpuszcza robota na `/wyjscie/`
 *
 * Czwarta bariera, `rel="nofollow"` przy odnośnikach kontaktowych, jest
 * sprawdzana w `tests/profil-firmy.test.ts` razem z resztą profilu.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { czyPobranieZGory, czyRobot } from "@/lib/boty";
import { WARTOSC_WLACZAJACA } from "@/lib/indeksowanie";

/** Prawdziwy nagłówek przeglądarki, czyli instancja pozytywna dla testów negatywnych. */
const CZLOWIEK =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ROBOTY = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
  "Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.0",
  "curl/8.4.0",
  "python-requests/2.31.0",
];

describe("rozpoznanie robota", () => {
  it("prawdziwa przeglądarka liczy się jako człowiek", () => {
    expect(czyRobot(CZLOWIEK)).toBe(false);
  });

  it.each(ROBOTY)("robot się nie liczy: %s", (ua) => {
    expect(czyRobot(ua)).toBe(true);
  });

  it("brak nagłówka liczy się jako robot, bo przeglądarka zawsze się przedstawia", () => {
    expect(czyRobot(null)).toBe(true);
    expect(czyRobot("")).toBe(true);
    expect(czyRobot("   ")).toBe(true);
  });

  it("wielkość liter nie ma znaczenia", () => {
    expect(czyRobot("GoogleBot/2.1")).toBe(true);
    expect(czyRobot("GOOGLEBOT")).toBe(true);
  });

  /*
   * Granica, o którą łatwo się potknąć przy rozszerzaniu listy. Słowo
   * „mozilla” podaje każdy, a „bot” w środku nazwy przeglądarki nie istnieje,
   * za to „Abot” jako fragment nazwy produktu już tak. Pilnujemy, żeby
   * zwykły iPhone nie wpadł do worka z robotami.
   */
  it("telefon nie jest robotem", () => {
    expect(
      czyRobot(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
  });
});

describe("pobranie z góry", () => {
  it("zwykłe kliknięcie się liczy", () => {
    expect(czyPobranieZGory(new Headers({ "user-agent": CZLOWIEK }))).toBe(false);
  });

  it("prefetch Nexta się nie liczy", () => {
    expect(czyPobranieZGory(new Headers({ "next-router-prefetch": "1" }))).toBe(true);
  });

  it("prefetch przeglądarki się nie liczy, w obu zapisach nagłówka", () => {
    expect(czyPobranieZGory(new Headers({ purpose: "prefetch" }))).toBe(true);
    expect(czyPobranieZGory(new Headers({ "sec-purpose": "prefetch;anonymous-client-ip" }))).toBe(
      true,
    );
  });
});

describe("robots.txt", () => {
  /*
   * Przy wyłączonym indeksowaniu robots.txt zamyka cały serwis jednym
   * `disallow: "/"` i o liście wykluczeń nie dowiedzielibyśmy się nic.
   * Ten test dotyczy stanu otwartego, czyli tego, w którym serwis stoi dziś.
   */
  const POCZATKOWA = process.env.INDEKSOWANIE;
  beforeAll(() => {
    process.env.INDEKSOWANIE = WARTOSC_WLACZAJACA;
  });
  afterAll(() => {
    if (POCZATKOWA === undefined) delete process.env.INDEKSOWANIE;
    else process.env.INDEKSOWANIE = POCZATKOWA;
  });

  it("nie wpuszcza robotów na trasę wyjścia", () => {
    const wynik = robots();
    const zakazane = wynik.rules;
    const lista = Array.isArray(zakazane) ? zakazane : [zakazane];
    const wszystkieZakazy = lista.flatMap((r) => {
      const d = r.disallow;
      if (d === undefined) return [];
      return Array.isArray(d) ? d : [d];
    });

    expect(wszystkieZakazy).toContain("/wyjscie/");
    // Instancja pozytywna: katalog ma zostać otwarty, inaczej test niczego nie dowodzi.
    expect(wszystkieZakazy).not.toContain("/lokale");
  });
});
