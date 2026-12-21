import { describe, expect, it } from "vitest";
import {
  czyIndeksowacStroneLokali,
  czyIndeksowacStroneOkazji,
  czyIndeksowacStroneUslug,
  trasyKataloguDoIndeksu,
  trasyOkazjiDoIndeksu,
} from "./strony-lokalne";

const lokal = (miasto: string, rodzaj = "restauracja", okazje: string[] = []) => ({
  rodzaj,
  okazje,
  miejscowosc: { slug: miasto },
});
const usluga = (miasto: string, kategoriaGlowna = "dj") => ({
  kategoriaGlowna,
  miejscowosc: { slug: miasto },
});
const impreza = (miasto: string, okazjaSlug = "sylwester") => ({
  okazjaSlug,
  lokal: { miejscowoscSlug: miasto },
});
const razy = <T>(ile: number, co: T): T[] => Array.from({ length: ile }, () => co);

describe("strona rodzaju lokalu w mieście", () => {
  it("wchodzi do indeksu od trzech lokali tego rodzaju w tej miejscowości", () => {
    const pytaj = (ile: number) =>
      czyIndeksowacStroneLokali("restauracja", "krakow", razy(ile, lokal("krakow")));
    expect([pytaj(0), pytaj(1), pytaj(2), pytaj(3)]).toEqual([false, false, false, true]);
  });

  it("nie liczy lokali innego rodzaju ani z innego miasta", () => {
    const dwa = razy(2, lokal("krakow"));
    const pytaj = (dodatek: ReturnType<typeof lokal>[]) =>
      czyIndeksowacStroneLokali("restauracja", "krakow", [...dwa, ...dodatek]);
    expect(pytaj(razy(5, lokal("krakow", "hotel")))).toBe(false);
    expect(pytaj(razy(5, lokal("wieliczka")))).toBe(false);
  });
});

describe("strona usługi w mieście", () => {
  it("liczy tylko firmy z tej kategorii i z tej miejscowości", () => {
    const dwie = razy(2, usluga("krakow"));
    const pytaj = (dodatek: ReturnType<typeof usluga>[]) =>
      czyIndeksowacStroneUslug("dj", "krakow", [...dwie, ...dodatek]);
    expect(pytaj([])).toBe(false);
    expect(pytaj(razy(5, usluga("krakow", "tort")))).toBe(false);
    expect(pytaj(razy(5, usluga("wieliczka")))).toBe(false);
    expect(pytaj([usluga("krakow")])).toBe(true);
  });
});

describe("strona okazji w mieście", () => {
  it("sam pasujący rodzaj lokalu nie wystarcza", () => {
    // To jest przypadek z produkcji: ta sama lista pod stypą i pod rocznicą.
    const lokale = razy(20, lokal("krakow", "restauracja"));
    expect(czyIndeksowacStroneOkazji("stypa", "krakow", lokale, [])).toBe(false);
  });

  it("wystarczą trzy lokale, które same zadeklarowały okazję", () => {
    const pytaj = (ile: number) =>
      czyIndeksowacStroneOkazji(
        "stypa",
        "krakow",
        razy(ile, lokal("krakow", "restauracja", ["stypa"])),
        [],
      );
    expect([pytaj(2), pytaj(3)]).toEqual([false, true]);
  });

  it("deklaracja innej okazji albo z innego miasta się nie liczy", () => {
    const dwa = razy(2, lokal("krakow", "restauracja", ["stypa"]));
    const inna = razy(5, lokal("krakow", "restauracja", ["wesele"]));
    const obce = razy(5, lokal("wieliczka", "restauracja", ["stypa"]));
    expect(czyIndeksowacStroneOkazji("stypa", "krakow", [...dwa, ...inna], [])).toBe(false);
    expect(czyIndeksowacStroneOkazji("stypa", "krakow", [...dwa, ...obce], [])).toBe(false);
  });

  it("wystarczą trzy zapowiedziane imprezy na tę okazję w tym mieście", () => {
    const pytaj = (imprezy: ReturnType<typeof impreza>[]) =>
      czyIndeksowacStroneOkazji("sylwester", "krakow", [], imprezy);
    const dwie = razy(2, impreza("krakow"));
    expect(pytaj(razy(3, impreza("krakow")))).toBe(true);
    expect(pytaj(dwie)).toBe(false);
    expect(pytaj([...dwie, ...razy(5, impreza("krakow", "andrzejki"))])).toBe(false);
    expect(pytaj([...dwie, ...razy(5, impreza("wieliczka"))])).toBe(false);
  });
});

describe("wybór tras do mapy witryny", () => {
  it("zostawia trasy ponad progiem i odrzuca resztę, osobno dla lokali i usług", () => {
    const dane = {
      lokale: [...razy(3, lokal("krakow", "hotel", ["wesele"])), lokal("funka", "hotel")],
      uslugodawcy: [...razy(3, usluga("krakow")), usluga("funka")],
      imprezy: [],
    };
    const trasy = [
      { rodzaj: "venue" as const, kategoria: "hotel", miejscowosc: "krakow" },
      { rodzaj: "venue" as const, kategoria: "hotel", miejscowosc: "funka" },
      { rodzaj: "service" as const, kategoria: "dj", miejscowosc: "krakow" },
      { rodzaj: "service" as const, kategoria: "dj", miejscowosc: "funka" },
    ];
    expect(trasyKataloguDoIndeksu(trasy, dane)).toEqual([trasy[0], trasy[2]]);
    expect(
      trasyOkazjiDoIndeksu(
        [
          { okazja: "wesele", miejscowosc: "krakow" },
          { okazja: "sylwester", miejscowosc: "krakow" },
          { okazja: "wesele", miejscowosc: "funka" },
        ],
        dane,
      ),
    ).toEqual([{ okazja: "wesele", miejscowosc: "krakow" }]);
  });
});
