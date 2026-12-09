/**
 * Opis imprezy w wynikach wyszukiwania.
 *
 * REGUŁA, KTÓREJ PILNUJE TEN PLIK: **opis imprezy niesie cenę i termin,
 * mieści się w limicie Google i nie powtarza miejscowości, którą ma już
 * w nazwie lokalu.**
 *
 * Dlaczego to ma własny test. Poprzedni opis brzmiał „‹nazwa› w ‹lokal›,
 * ‹miejscowość›” i był generowany poprawnie, więc nic go nie łapało: żaden
 * test nie sprawdza, czy zdanie jest *użyteczne*. Przy 5 540 wyświetleniach
 * i 115 kliknięciach w grudniu 2026 to był najdroższy poprawnie działający
 * kod w serwisie.
 *
 * Nie wymaga bazy.
 */
import { describe, expect, it } from "vitest";
import { opisImprezy } from "@/lib/metadane";

/**
 * Intl wstawia w „399 zł” spację NIEROZDZIELAJĄCĄ (U+00A0), nie zwykłą.
 * Porównanie ze zwykłą spacją wygląda wtedy na pewniaka i pada z komunikatem,
 * w którym obie strony są na oko identyczne. Ujednolicamy przed sprawdzeniem,
 * zamiast wklejać do testu niewidoczny znak.
 */
function zwykleSpacje(tekst: string): string {
  return tekst.replace(/\u00a0/g, " ");
}

const SYLWESTER = {
  data: "2026-12-31",
  godzinaOd: "19:00",
  cenaBiletuGrosze: 39900,
  cenaUOrganizatora: false,
  lokal: "Gościniec Włocławek",
  miejscowosc: "Włocławek",
};

describe("opisImprezy", () => {
  it("zaczyna od ceny, bo to ona rozstrzyga o kliknięciu", () => {
    expect(zwykleSpacje(opisImprezy(SYLWESTER))).toMatch(/^399 zł od osoby\./);
  });

  it("podaje termin z godziną rozpoczęcia", () => {
    expect(zwykleSpacje(opisImprezy(SYLWESTER))).toContain("31 grudnia 2026 od 19:00");
  });

  /*
   * Sedno zmiany. Lokal nazywa się „Gościniec Włocławek”, miejscowość to
   * Włocławek, więc dopisanie jej po przecinku dawało trzecie wystąpienie
   * tego samego słowa w jednym zdaniu.
   */
  it("nie powtarza miejscowości, którą lokal ma już w nazwie", () => {
    const opis = zwykleSpacje(opisImprezy(SYLWESTER));
    expect(opis.match(/Włocławek/g)).toHaveLength(1);
  });

  it("dopisuje miejscowość, gdy nazwa lokalu jej nie zawiera", () => {
    const opis = zwykleSpacje(
      opisImprezy({ ...SYLWESTER, lokal: "Dworek Binkowski", miejscowosc: "Kielce" }),
    );
    expect(opis).toContain("Dworek Binkowski, Kielce");
  });

  /*
   * Porównanie idzie po tekście bez polskich znaków, bo nazwa lokalu bywa
   * wpisana z importu bez ogonków, a miejscowość przychodzi z TERYT z nimi.
   * Bez tego „Palac Mortegi” i „Mortęgi” wyglądałyby na dwie różne rzeczy.
   */
  it("rozpoznaje miejscowość w nazwie także bez polskich znaków", () => {
    const opis = zwykleSpacje(
      opisImprezy({ ...SYLWESTER, lokal: "Palac Mortegi", miejscowosc: "Mortęgi" }),
    );
    expect(opis).toContain("Palac Mortegi.");
    expect(opis).not.toContain("Mortęgi");
  });

  it("mówi wprost o wstępie wolnym, zamiast pokazywać zero złotych", () => {
    const opis = zwykleSpacje(opisImprezy({ ...SYLWESTER, cenaBiletuGrosze: null }));
    expect(opis).toMatch(/^Wstęp wolny\./);
    expect(opis).not.toContain("0 zł");
  });

  /*
   * Import z cudzego ogłoszenia często nie ma ceny. „Wstęp wolny” byłoby
   * wtedy zmyśleniem: nikt tego nie powiedział.
   */
  it("przy imprezie z importu bez ceny nie obiecuje darmowego wstępu", () => {
    const opis = zwykleSpacje(
      opisImprezy({ ...SYLWESTER, cenaBiletuGrosze: null, cenaUOrganizatora: true }),
    );
    expect(opis).toMatch(/^Cena u organizatora\./);
    expect(opis).not.toContain("Wstęp wolny");
  });

  /*
   * ZASIEW USTAWIONY POD BARIERĘ. Pierwsza wersja tego testu brała nazwę
   * lokalu, która mieściła się w limicie także bez skracania, więc test
   * przechodził również po zdjęciu limitu i nie dowodził niczego. Nazwa
   * poniżej jest dobrana tak, że pełna forma limit przekracza i zejście
   * o człon jest jedynym sposobem, żeby się zmieścić.
   */
  it("przy długiej nazwie zdejmuje zachętę, żeby zmieścić się w limicie", () => {
    const opis = zwykleSpacje(
      opisImprezy({
        ...SYLWESTER,
        lokal: "Hotel Arche Pałac i Folwark Łochów Conference Resort Spa and Wellness",
        miejscowosc: "Zegrze Południowe",
      }),
    );
    expect(opis.length).toBeLessThanOrEqual(160);
    expect(opis).not.toContain("Zapytaj o miejsca");
    expect(opis).toContain("Zegrze Południowe");
  });

  /*
   * Drugi stopień skracania, z własnym zasiewem: tu nie wystarczy zdjąć
   * zachęty, więc musi odpaść także miejscowość. Gdyby oba stopnie dzieliły
   * jeden przypadek, test padałby dopiero po zdjęciu obu i nie mówiłby,
   * który z nich działa.
   */
  it("przy bardzo długiej nazwie zdejmuje też miejscowość", () => {
    const opis = zwykleSpacje(
      opisImprezy({
        ...SYLWESTER,
        lokal:
          "Niezwykle Długie Centrum Konferencyjno Wypoczynkowe Pod Sosnami " +
          "imienia Marii Konopnickiej oraz Hotel Wellness",
        miejscowosc: "Kielce",
      }),
    );
    expect(opis.length).toBeLessThanOrEqual(160);
    expect(opis).not.toContain("Kielce");
  });

  /*
   * Cena i termin zostają w każdym stopniu skracania, bo bez nich opis
   * nie ma po co istnieć: to one są całym powodem tej zmiany.
   */
  it("skracając, nigdy nie gubi ceny ani terminu i kończy zdanie kropką", () => {
    for (const lokal of [
      "Dworek Binkowski",
      "Hotel Arche Pałac i Folwark Łochów Conference Resort Spa and Wellness",
      "Niezwykle Długie Centrum Konferencyjno Wypoczynkowe Pod Sosnami imienia Marii Konopnickiej oraz Hotel Wellness",
    ]) {
      const opis = zwykleSpacje(opisImprezy({ ...SYLWESTER, lokal, miejscowosc: "Kielce" }));
      expect(opis).toContain("399 zł od osoby");
      expect(opis).toContain("31 grudnia 2026 od 19:00");
      expect(opis.endsWith(".")).toBe(true);
      expect(opis.length).toBeLessThanOrEqual(160);
    }
  });
});
