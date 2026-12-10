import { describe, expect, it } from "vitest";
import { OKAZJE } from "@/content/okazje";
import {
  aktywneTrasyOkazji,
  bezpiecznyJsonLd,
  datyWydarzeniaJsonLd,
  LOGO_MARKI,
  listaPozycjiJsonLd,
  markaJsonLd,
  okruszkiJsonLd,
  stronaOPodmiocieJsonLd,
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

/**
 * Schemat marki.
 *
 * Reguła biznesowa: **witryna i podmiot, który ją prowadzi, są w schemacie
 * jednym bytem, nie dwoma o tej samej nazwie.** To jest cała treść tego
 * obiektu. „Gościnnie” jest w polszczyźnie przysłówkiem i przy zapytaniu
 * o samą nazwę wyszukiwarka pokazuje słowniki, więc potwierdzenie, że za
 * nazwą stoi podmiot, musi przyjść z danych strukturalnych. Rozpięcie
 * `publisher` niczego nie psuje na ekranie i dlatego nie zauważyłby tego
 * nikt poza tym testem.
 */
describe("markaJsonLd", () => {
  const dane = markaJsonLd({
    adres: "https://goscinnie.pl",
    sciezkaKontaktu: "/kontakt",
    celWyszukiwania: "https://goscinnie.pl/lokale?m={search_term_string}",
  });
  const witryna = dane.find((w) => w["@type"] === "WebSite");
  const podmiot = dane.find((w) => w["@type"] === "Organization");

  it("wiąże witrynę z podmiotem tym samym identyfikatorem", () => {
    expect(witryna?.publisher).toEqual({ "@id": podmiot?.["@id"] });
    expect(podmiot?.["@id"]).toBe("https://goscinnie.pl/#organization");
  });

  it("podaje kwadratowe logo, nie obrazek Open Graph", () => {
    /*
     * Panorama 1200x630 w tym polu jest odrzucana, a `/opengraph-image`
     * jest właśnie panoramą. Sprawdzamy proporcje, nie samą obecność pola:
     * wpisanie tam z powrotem obrazka OG przeszłoby na sprawdzeniu
     * „logo istnieje”.
     */
    expect(podmiot?.logo).toEqual({
      "@type": "ImageObject",
      url: `https://goscinnie.pl${LOGO_MARKI.sciezka}`,
      width: LOGO_MARKI.bok,
      height: LOGO_MARKI.bok,
    });
    expect(String(podmiot?.logo?.url)).not.toContain("opengraph");
  });

  it("nie zgłasza profili, których nie ma", () => {
    /*
     * `sameAs` z adresami, pod którymi nic nie ma, jest gorsze niż brak
     * pola, bo wyszukiwarka te linki sprawdza. To sprawdzenie ma paść
     * w dniu, w którym ktoś wpisze tam adres na wyrost: wtedy należy je
     * zmienić razem z powstaniem profilu, a nie przy okazji.
     */
    expect(podmiot).not.toHaveProperty("sameAs");
  });
});

/**
 * Strona o podmiocie.
 *
 * Reguła biznesowa: **`/o-nas` wskazuje na ten sam podmiot co strona
 * główna, zamiast opisywać drugi o tej samej nazwie.** Powielony opis
 * rozjeżdża się przy pierwszej zmianie i wtedy serwis mówi o sobie dwie
 * różne rzeczy pod dwoma adresami, a wyszukiwarka nie ma jak rozstrzygnąć,
 * która jest prawdziwa. Na ekranie nie widać między tymi wariantami
 * żadnej różnicy.
 */
describe("stronaOPodmiocieJsonLd", () => {
  const adres = "https://goscinnie.pl";
  const dane = stronaOPodmiocieJsonLd(adres, "/o-nas");
  const marka = markaJsonLd({
    adres,
    sciezkaKontaktu: "/kontakt",
    celWyszukiwania: `${adres}/lokale?m={search_term_string}`,
  });

  it("wskazuje podmiot ze strony głównej, a nie własną kopię", () => {
    const podmiot = marka.find((w) => w["@type"] === "Organization");
    expect(dane.mainEntity).toEqual({ "@id": podmiot?.["@id"] });
    // Kopia poznaje się po tym, że niesie własne dane podmiotu.
    expect(dane.mainEntity).not.toHaveProperty("name");
    expect(dane).not.toHaveProperty("logo");
  });

  it("przypisuje się do tej samej witryny", () => {
    const witryna = marka.find((w) => w["@type"] === "WebSite");
    expect(dane.isPartOf).toEqual({ "@id": witryna?.["@id"] });
  });
});
