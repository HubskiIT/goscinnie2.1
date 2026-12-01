import { describe, expect, it } from "vitest";
import { odnosnikMailto, szkicPowiadomienia } from "./szkic-maila";

const DANE = {
  nazwaFirmy: "Karczma „Pod Żółwiem” O'Brien",
  imprezaNazwa: "Sylwester 2026",
  zrodloUrl: "https://www.przyklad.pl/ogloszenie?id=7&ref=fb",
};
const LINKI = {
  profil: "https://goscinnie.pl/f/karczma",
  impreza: "https://goscinnie.pl/imprezy/sylwester",
  zarzadzanie: "https://goscinnie.pl/podglad/abc",
};

describe("mail po publikacji jest powiadomieniem, nie ofertą", () => {
  const szkic = szkicPowiadomienia(DANE, LINKI);

  it("zawiera link do profilu, imprezy i strony z zarządzaniem wpisem", () => {
    expect(szkic.tresc).toContain(LINKI.profil);
    expect(szkic.tresc).toContain(LINKI.impreza);
    expect(szkic.tresc).toContain(LINKI.zarzadzanie);
  });

  it("podaje źródło danych samą domeną, bez parametrów śledzących", () => {
    expect(szkic.tresc).toContain("przyklad.pl");
    expect(szkic.tresc).not.toContain("ref=fb");
  });

  it("mówi, jak usunąć wpis, i obiecuje ciszę", () => {
    expect(szkic.tresc).toContain("usunąć wpis");
    expect(szkic.tresc).toContain("nie napiszemy do Państwa ponownie");
  });

  it("nie obiecuje klientów i nie sprzedaje", () => {
    expect(szkic.tresc.toLowerCase()).not.toMatch(
      /gwarant|więcej klientów|zwiększ|cennik|abonament/,
    );
  });

  it("nie używa myślników ani pauz", () => {
    expect(`${szkic.temat}\n${szkic.tresc}`).not.toMatch(/[–—]| - /);
  });

  it("bez imprezy pomija sekcję zapowiedzi", () => {
    const bez = szkicPowiadomienia({ ...DANE, imprezaNazwa: null }, { ...LINKI, impreza: null });
    expect(bez.tresc).not.toContain("Zapowiedź imprezy");
  });
});

describe("odnośnik mailto", () => {
  it("koduje polskie znaki, cudzysłowy i apostrof", () => {
    const adres = odnosnikMailto("biuro@przyklad.pl", szkicPowiadomienia(DANE, LINKI));
    expect(adres.startsWith("mailto:biuro%40przyklad.pl?subject=")).toBe(true);
    expect(decodeURIComponent(adres.split("subject=")[1]?.split("&")[0] ?? "")).toContain(
      "O'Brien",
    );
  });
});
