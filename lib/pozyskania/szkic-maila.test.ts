import { describe, expect, it } from "vitest";
import { odnosnikMailto, szkicProsbyOZgode } from "./szkic-maila";

const DANE = {
  nazwaFirmy: "Karczma „Pod Żółwiem” O'Brien",
  imprezaNazwa: "Sylwester 2026",
  zrodloUrl: "https://www.przyklad.pl/ogloszenie?id=7&ref=fb",
};
const LINK = "https://goscinnie.pl/podglad/abc";

describe("pierwszy mail jest prośbą o zgodę, nie ofertą", () => {
  const szkic = szkicProsbyOZgode(DANE, LINK);

  it("zawiera link do podglądu i źródło danych", () => {
    expect(szkic.tresc).toContain(LINK);
    expect(szkic.tresc).toContain("przyklad.pl");
    // Sama domena, bez parametrów śledzących z adresu ogłoszenia.
    expect(szkic.tresc).not.toContain("ref=fb");
  });

  it("mówi, że bez zgody nic nie publikujemy, i obiecuje ciszę po odmowie", () => {
    expect(szkic.tresc).toContain("Bez Państwa zgody nie opublikujemy");
    expect(szkic.tresc).toContain("Nie napiszemy ponownie");
  });

  it("nie obiecuje klientów ani ruchu", () => {
    expect(szkic.tresc.toLowerCase()).not.toMatch(/gwarant|więcej klientów|zwiększ/);
  });

  it("nie używa myślników ani pauz", () => {
    expect(`${szkic.temat}\n${szkic.tresc}`).not.toMatch(/[–—]| - /);
  });
});

describe("odnośnik mailto", () => {
  it("koduje polskie znaki, cudzysłowy i apostrof", () => {
    const adres = odnosnikMailto("biuro@przyklad.pl", szkicProsbyOZgode(DANE, LINK));
    expect(adres.startsWith("mailto:biuro%40przyklad.pl?subject=")).toBe(true);
    expect(decodeURIComponent(adres.split("subject=")[1]?.split("&")[0] ?? "")).toContain(
      "O'Brien",
    );
  });

  it("bez adresu zostawia odbiorcę pustego", () => {
    expect(odnosnikMailto(null, szkicProsbyOZgode(DANE, LINK)).startsWith("mailto:?subject=")).toBe(
      true,
    );
  });
});
