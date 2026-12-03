import { describe, expect, it } from "vitest";
import { OKAZJE } from "@/content/okazje";
import {
  aktywneTrasyOkazji,
  bezpiecznyJsonLd,
  datyWydarzeniaJsonLd,
  listaPozycjiJsonLd,
  okruszkiJsonLd,
} from "./seo";

describe("okruszkiJsonLd", () => {
  it("buduje poprawny schemat BreadcrumbList z absolutnymi adresami", () => {
    const wynik = okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: "/" },
      { nazwa: "Lokale", sciezka: "/lokale" },
      { nazwa: "Wesele" },
    ]);

    expect(wynik["@context"]).toBe("https://schema.org");
    expect(wynik["@type"]).toBe("BreadcrumbList");
    expect(wynik.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Gościnnie",
        item: expect.stringMatching(/^https?:\/\/.+\/$/),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Lokale",
        item: expect.stringMatching(/^https?:\/\/.+\/lokale$/),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "Wesele",
      },
    ]);
  });
});

describe("listaPozycjiJsonLd", () => {
  it("buduje poprawny schemat ItemList z absolutnymi adresami i liczbą pozycji", () => {
    const wynik = listaPozycjiJsonLd("Restauracje: Kraków", [
      { nazwa: "Piwnica pod Złotą Pipą", sciezka: "/f/piwnica-pod-zlota-pipa" },
      { nazwa: "Restauracja Belweder", sciezka: "/f/restauracja-belweder" },
    ]);

    expect(wynik["@context"]).toBe("https://schema.org");
    expect(wynik["@type"]).toBe("ItemList");
    expect(wynik.name).toBe("Restauracje: Kraków");
    expect(wynik.numberOfItems).toBe(2);
    expect(wynik.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Piwnica pod Złotą Pipą",
        url: expect.stringMatching(/^https?:\/\/.+\/f\/piwnica-pod-zlota-pipa$/),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Restauracja Belweder",
        url: expect.stringMatching(/^https?:\/\/.+\/f\/restauracja-belweder$/),
      },
    ]);
  });
});

describe("aktywneTrasyOkazji", () => {
  it("wyznacza unikalne pary (okazja × miasto) wyłącznie dla lokali pasujących rodzajem", () => {
    const wynik = aktywneTrasyOkazji([
      { rodzaj: "venue", kategoria: "hotel", miejscowosc: "krakow" },
      { rodzaj: "venue", kategoria: "restauracja", miejscowosc: "krakow" },
      { rodzaj: "service", kategoria: "dj", miejscowosc: "gdansk" },
    ]);

    expect(wynik).toContainEqual({ okazja: "wesele", miejscowosc: "krakow" });
    expect(wynik).toContainEqual({ okazja: "komunia", miejscowosc: "krakow" });
    expect(wynik).toContainEqual({ okazja: "sylwester", miejscowosc: "krakow" });
    // Usługodawcy nie tworzą stron lokalnych lokali na okazję
    expect(wynik.some((w) => w.miejscowosc === "gdansk")).toBe(false);
    // Brak duplikatów (hotel i restauracja oba pasują na sylwestra w Krakowie)
    const klucze = wynik.map((w) => `${w.okazja}:${w.miejscowosc}`);
    expect(klucze).toHaveLength(new Set(klucze).size);
  });
});

describe("datyWydarzeniaJsonLd", () => {
  it("dodaje strefę czasową Polski (CET/CEST) i obsługuje zakończenie po północy", () => {
    expect(datyWydarzeniaJsonLd("2026-12-31", "20:00", null)).toEqual({
      startDate: "2026-12-31T20:00:00+01:00",
    });

    expect(datyWydarzeniaJsonLd("2026-12-31", "20:00", "04:00")).toEqual({
      startDate: "2026-12-31T20:00:00+01:00",
      endDate: "2027-01-01T04:00:00+01:00",
    });

    expect(datyWydarzeniaJsonLd("2026-07-15", "18:00", "23:00")).toEqual({
      startDate: "2026-07-15T18:00:00+02:00",
      endDate: "2026-07-15T23:00:00+02:00",
    });
  });
});

describe("bezpiecznyJsonLd", () => {
  it("zamienia znak < na \\u003c, chroniąc przed przerwaniem znacznika script", () => {
    const wynik = bezpiecznyJsonLd({ opis: "Tekst </script><script>alert(1)" });
    expect(wynik).not.toContain("</script>");
    expect(wynik).toContain("\\u003c/script>");
    expect(JSON.parse(wynik)).toEqual({ opis: "Tekst </script><script>alert(1)" });
  });
});

describe("opisy okazji SEO", () => {
  it("każda z 11 okazji ma uzupełniony niepusty opis", () => {
    expect(OKAZJE).toHaveLength(11);
    for (const o of OKAZJE) {
      expect(o.opis.trim().length, `brak opisu dla ${o.slug}`).toBeGreaterThan(80);
    }
  });
});
