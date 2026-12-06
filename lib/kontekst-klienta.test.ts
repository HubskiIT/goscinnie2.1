import { describe, expect, it } from "vitest";
import {
  adresDodajZlecenieZKontekstem,
  adresProfiluZKontekstem,
  adresZapytaniaZImprezy,
  budujWiadomoscOImprezie,
  odczytajKontekstZapytania,
} from "@/lib/kontekst-klienta";

describe("kontekst-klienta", () => {
  it("buduje gotową wiadomość zapytania ze strony imprezy z liczbą osób i datą", () => {
    const kontekst = odczytajKontekstZapytania({
      impreza: "Sylwester nad Odrą",
      termin: "2026-12-31",
      goscie: "6",
    });

    expect(kontekst.termin).toBe("2026-12-31");
    expect(kontekst.goscie).toBe(6);
    expect(kontekst.wiadomosc).toContain("Sylwester nad Odrą");
    expect(kontekst.wiadomosc).toContain("dla 6 os.");
    expect(kontekst.wiadomosc).toContain("2026-12-31");
  });

  it("odrzuca niepoprawny format daty i liczbę osób spoza zakresu", () => {
    const kontekst = odczytajKontekstZapytania({
      termin: "31-12-2026",
      goscie: "-4",
    });

    expect(kontekst.termin).toBeNull();
    expect(kontekst.goscie).toBeNull();
    expect(kontekst.wiadomosc).toBeNull();
  });

  it("składa adres zapytania z imprezy, profilu i formularza zlecenia", () => {
    expect(
      adresZapytaniaZImprezy("ponti-restaurant", {
        nazwaImprezy: "Sylwester",
        data: "2026-12-31",
        goscie: 4,
      }),
    ).toBe("/f/ponti-restaurant/zapytanie?impreza=Sylwester&termin=2026-12-31&goscie=4");

    expect(adresProfiluZKontekstem("dwor-lipowy", { termin: null, goscie: null })).toBe(
      "/f/dwor-lipowy",
    );
    expect(adresProfiluZKontekstem("dwor-lipowy", { termin: "2027-06-12", goscie: 90 })).toBe(
      "/f/dwor-lipowy?termin=2027-06-12&goscie=90",
    );

    expect(
      adresDodajZlecenieZKontekstem({
        okazja: "wesele",
        miejscowosc: "Wrocław",
        goscie: 110,
        termin: "2027-08-14",
      }),
    ).toBe("/dodaj-zlecenie?okazja=wesele&m=Wroc%C5%82aw&goscie=110&termin=2027-08-14");

    expect(budujWiadomoscOImprezie("Bal Karnawałowy", null, null)).toContain("Bal Karnawałowy");
  });
});
