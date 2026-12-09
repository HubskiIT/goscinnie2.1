/**
 * Filtr okazji w katalogu lokali.
 *
 * Reguła biznesowa jest taka sama jak przy udogodnieniach i ma trzy wyniki,
 * nie dwa: lokal, który okazję przyjmuje, trafia do wyników; lokal, który
 * zadeklarował inne okazje i tej nie, z wyników wypada; lokal, który nie
 * zadeklarował nic, schodzi pod wyniki zamiast znikać.
 *
 * Środkowy przypadek jest powodem, dla którego ta tabela w ogóle powstała.
 * Dotąd katalog nie miał jak odpowiedzieć na pytanie „czy ten obiekt robi
 * wesela” i odpowiadał na nie zawsze tak samo: pokazywał każdy lokal
 * w wynikach dla każdej okazji. Z drugiej strony lokal nie miał gdzie
 * powiedzieć „nie przyjmujemy wesel”, choć chce.
 *
 * Trzeci przypadek pilnuje, żeby naprawa pierwszego nie skasowała katalogu:
 * żaden wpis z pozyskań nie zadeklarował okazji i nie wolno ich przez to
 * wyciąć z wyników.
 */
import { describe, expect, it } from "vitest";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { pobierzFirmeKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import { lokalZFirmy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);

const Z_WESELAMI = "lokal-z-noclegiem";
const BEZ_WESEL = "lokal-bez-noclegu";
const NIC_NIE_WIADOMO = "lokal-bez-szczegolow";

function kryteria(okazja: string | null, udogodnienia: readonly string[] = []): KryteriaLokali {
  return {
    rodzaj: null,
    okazja,
    miejscowosc: null,
    promienKm: 25,
    goscie: null,
    termin: null,
    udogodnienia,
    cechySal: [],
  };
}

async function lokale() {
  const firmy = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
  return firmy.map(lokalZFirmy);
}

describe("okazje przy lokalu", () => {
  it("profil niesie zadeklarowane okazje, a lokal bez deklaracji ma pustą listę", async () => {
    const zWeselami = await pobierzFirmeKatalogu(ANONIM, Z_WESELAMI);
    const bezWesel = await pobierzFirmeKatalogu(ANONIM, BEZ_WESEL);
    const nieWiadomo = await pobierzFirmeKatalogu(ANONIM, NIC_NIE_WIADOMO);
    if (!zWeselami || !bezWesel || !nieWiadomo) throw new Error("Brak lokali zasiewu.");

    expect(zWeselami.okazje).toContain("wesele");
    expect(zWeselami.okazjeZnane).toBe(true);

    /*
     * Ten lokal zadeklarował okazje i wśród nich nie ma wesela. To jest
     * odpowiedź przecząca, nie brak odpowiedzi, i bez tego rozróżnienia
     * test niżej nie dowodziłby niczego.
     */
    expect(bezWesel.okazje).not.toContain("wesele");
    expect(bezWesel.okazje).toContain("stypa");
    expect(bezWesel.okazjeZnane).toBe(true);

    expect(nieWiadomo.okazje).toEqual([]);
    expect(nieWiadomo.okazjeZnane).toBe(false);
  });
});

describe("filtr okazji", () => {
  it("obiekt, który jawnie nie przyjmuje wesel, nie wychodzi w wynikach na wesele", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(kryteria("wesele"), wszystkie);

    expect(znalezione.map((l) => l.slug)).toContain(Z_WESELAMI);
    expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_WESEL);
    // I nie chowa się w „nie wiadomo”: on wie i powiedział.
    expect(bezDanych.map((l) => l.slug)).not.toContain(BEZ_WESEL);
  });

  it("lokal bez zadeklarowanych okazji nie znika, tylko schodzi pod wyniki", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(kryteria("wesele"), wszystkie);

    expect(bezDanych.map((l) => l.slug)).toContain(NIC_NIE_WIADOMO);
    expect(znalezione.map((l) => l.slug)).not.toContain(NIC_NIE_WIADOMO);
  });

  it("ten sam lokal wychodzi na stypę, bo ją zadeklarował", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione } = wyszukajLokale(kryteria("stypa"), wszystkie);

    // Instancja pozytywna dla przypadku negatywnego wyżej: filtr nie wycina
    // tego lokalu zawsze, tylko wtedy, gdy okazja się nie zgadza.
    expect(znalezione.map((l) => l.slug)).toContain(BEZ_WESEL);
  });

  it("bez wybranej okazji wszystkie trzy lokale są w wynikach", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(kryteria(null), wszystkie);
    const slugi = znalezione.map((l) => l.slug);

    expect(bezDanych).toEqual([]);
    expect(slugi).toContain(Z_WESELAMI);
    expect(slugi).toContain(BEZ_WESEL);
    expect(slugi).toContain(NIC_NIE_WIADOMO);
  });

  it("okazja i udogodnienie liczą się jako dwa warunki, każde ze swoim „nie wiadomo”", async () => {
    const wszystkie = await lokale();
    const { lokale: znalezione, bezDanych } = wyszukajLokale(
      kryteria("wesele", ["nocleg"]),
      wszystkie,
    );

    // Ma nocleg i przyjmuje wesela: spełnia oba.
    expect(znalezione.map((l) => l.slug)).toContain(Z_WESELAMI);

    /*
     * Lokal bez wesel ma wypełnione szczegóły i zadeklarowane okazje, więc
     * odpada po obu kryteriach świadomie, a nie z niewiedzy. Lokal bez
     * szczegółów i bez okazji jest niewiadomy po obu i zostaje pod wynikami.
     */
    expect(znalezione.map((l) => l.slug)).not.toContain(BEZ_WESEL);
    expect(bezDanych.map((l) => l.slug)).not.toContain(BEZ_WESEL);
    expect(bezDanych.map((l) => l.slug)).toContain(NIC_NIE_WIADOMO);
  });
});
