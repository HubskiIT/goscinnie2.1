import { describe, expect, it } from "vitest";
import type { Lokal } from "@/content/ogloszenia";
import { ocenZlecenieDoAutoAkceptacji } from "@/lib/moderacja-zlecen";
import { pobierzPytaniaDlaOkazji } from "@/lib/pytania-okazji";
import { wyszukajLokaleZPoszerzeniem } from "@/lib/wyszukiwanie-serwer";

describe("ocenZlecenieDoAutoAkceptacji", () => {
  it("przepuszcza czyste zlecenie klienta do natychmiastowej publikacji", () => {
    const wynik = ocenZlecenieDoAutoAkceptacji({
      opis: "Szukamy jasnej sali na komunię córki z ogrodem dla dzieci i obiadem serwowanym.",
      innaOkazja: null,
      liczbaOsob: 45,
    });

    expect(wynik).toEqual({ autoAkceptacja: true, powodKolejki: null });
  });

  it("zatrzymuje w kolejce zlecenie zawierające numer telefonu, e-mail lub link", () => {
    expect(
      ocenZlecenieDoAutoAkceptacji({
        opis: "Proszę dzwonić pod +48 600 123 456 w sprawie sali na wesele.",
        innaOkazja: null,
        liczbaOsob: 80,
      }),
    ).toEqual({ autoAkceptacja: false, powodKolejki: "telefon-w-tresci" });

    expect(
      ocenZlecenieDoAutoAkceptacji({
        opis: "Oferty proszę wysyłać bezpośrednio na kontakt@przyklad.pl.",
        innaOkazja: null,
        liczbaOsob: 80,
      }),
    ).toEqual({ autoAkceptacja: false, powodKolejki: "email-w-tresci" });

    expect(
      ocenZlecenieDoAutoAkceptacji({
        opis: "Szczegóły naszej imprezy opisaliśmy pod adresem https://przyklad.pl/brief",
        innaOkazja: null,
        liczbaOsob: 80,
      }),
    ).toEqual({ autoAkceptacja: false, powodKolejki: "link-w-tresci" });
  });

  it("zatrzymuje zlecenia z nadmiernym krzykiem lub ponad 600 osobami", () => {
    expect(
      ocenZlecenieDoAutoAkceptacji({
        opis: "SZUKAMY BARDZO PILNIE SALI NA DUŻĄ IMPREZĘ FIRMOWĄ WE WROCŁAWIU",
        innaOkazja: null,
        liczbaOsob: 100,
      }),
    ).toEqual({ autoAkceptacja: false, powodKolejki: "wielkie-litery" });

    expect(
      ocenZlecenieDoAutoAkceptacji({
        opis: "Planujemy ogólnopolski kongres branżowy z bankietem wieczornym.",
        innaOkazja: null,
        liczbaOsob: 850,
      }),
    ).toEqual({ autoAkceptacja: false, powodKolejki: "duza-liczba-osob" });
  });
});

describe("pobierzPytaniaDlaOkazji i wyszukajLokaleZPoszerzeniem", () => {
  it("dobiera pytania pomocnicze pod wybraną okazję", () => {
    const wesele = pobierzPytaniaDlaOkazji("wesele");
    const stypa = pobierzPytaniaDlaOkazji("stypa");
    const firmowe = pobierzPytaniaDlaOkazji("wigilia-firmowa");

    expect(wesele.some((p) => p.klucz === "poprawiny")).toBe(true);
    expect(stypa.some((p) => p.klucz === "menu")).toBe(true);
    expect(firmowe.some((p) => p.opcje.includes("Faktura VAT"))).toBe(true);
  });

  it("automatycznie poszerza promień, gdy w promieniu 0 km nie ma lokalu, a w okolicy jest", () => {
    const lokalPodWroclawiem: Lokal = {
      slug: "stodola-kobierzyce-test",
      nazwa: "Stodoła Kobierzyce",
      rodzaj: "stodola",
      status: "active",
      przykladowe: false,
      miejscowosc: {
        slug: "wroclaw",
        nazwa: "Wrocław",
        gmina: "Wrocław",
        powiat: "Wrocław",
        wojewodztwo: "dolnośląskie",
        odlegloscOdCentrumKm: null,
      },
      cenaOdGrosze: 25000,
      jednostkaCeny: "za osobę",
      pojemnoscMin: 40,
      pojemnoscMax: 160,
      opis: "Przestronna stodoła pod uroczystości rodzinne.",
      udogodnienia: [],
      szczegolyZnane: true,
      sale: [],
      okazjeZnane: false,
      okazje: ["wesele"],
      zdjecie: null,
    };

    // Szukamy w Kobierzycach z promieniem 0 km ("tylko tu") — dokładne daje 0,
    // poszerzenie do 25 km znajduje lokal z sąsiedniego Wrocławia (~18 km).
    const wynik = wyszukajLokaleZPoszerzeniem(
      {
        rodzaj: "stodola",
        okazja: null,
        miejscowosc: "Kobierzyce",
        promienKm: 0,
        goscie: 80,
        termin: null,
        udogodnienia: [],
        cechySal: [],
      },
      [lokalPodWroclawiem],
    );

    expect(wynik.poszerzonyPromienKm).toBe(25);
    expect(wynik.lokale.some((l) => l.slug === "stodola-kobierzyce-test")).toBe(true);
  });
});
