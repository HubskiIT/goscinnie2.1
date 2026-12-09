/**
 * Filtr udogodnień w katalogu lokali.
 *
 * Reguła biznesowa ma trzy wyniki, nie dwa. Lokal, który **ma** zaznaczone
 * udogodnienie, trafia do wyników. Lokal, który jawnie go **nie ma**,
 * z wyników wypada. Lokal, który **nie odpowiedział**, nie wypada: schodzi
 * pod wyniki z adnotacją, żeby można było go o to zapytać.
 *
 * Trzeci przypadek jest powodem, dla którego ten test w ogóle istnieje.
 * Do grudnia 2026 filtr nie działał w ogóle (`lokalZFirmy` ustawiała każdemu
 * lokalowi pustą listę udogodnień, więc każde kliknięcie dawało zero
 * wyników). Naprawa, która tylko „zaczyna filtrować”, zamienia jeden błąd
 * na drugi: wszystkie wpisy z pozyskań mają `venue_details` puste, więc
 * pierwszy działający filtr skasowałby z wyników niemal cały katalog
 * i powiedział odwiedzającemu nieprawdę, że w jego mieście nie ma ani jednej
 * sali z parkingiem.
 *
 * Zasiew stawia pod to trzy lokale w jednym mieście, z tą samą pojemnością
 * i ceną, żeby o wyniku filtru nie mogło rozstrzygnąć żadne inne kryterium.
 */
import { describe, expect, it } from "vitest";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { udogodnieniaLokalu } from "@/content/udogodnienia";
import { pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import { lokalZFirmy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import type { KryteriaLokali } from "@/lib/wyszukiwanie";
import { policzUdogodnienia, wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);

const Z_NOCLEGIEM = "lokal-z-noclegiem";
const BEZ_NOCLEGU = "lokal-bez-noclegu";
const BEZ_SZCZEGOLOW = "lokal-bez-szczegolow";

async function lokaleZasiewu() {
  const firmy = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
  const lokale = firmy.map(lokalZFirmy);
  const wybrane = [Z_NOCLEGIEM, BEZ_NOCLEGU, BEZ_SZCZEGOLOW].map((slug) => {
    const lokal = lokale.find((l) => l.slug === slug);
    if (!lokal) throw new Error(`Zasiew nie ma lokalu ${slug} w katalogu.`);
    return lokal;
  });
  return { wszystkie: lokale, wybrane };
}

function kryteria(udogodnienia: readonly string[]): KryteriaLokali {
  return {
    rodzaj: null,
    okazja: null,
    miejscowosc: null,
    promienKm: 25,
    goscie: null,
    termin: null,
    udogodnienia,
    cechySal: [],
  };
}

describe("udogodnienia w katalogu", () => {
  it("lokal z wypełnionymi szczegółami niesie udogodnienia, a lokal bez nich nie niesie żadnych", async () => {
    const {
      wybrane: [zNoclegiem, bezNoclegu, bezSzczegolow],
    } = await lokaleZasiewu();
    if (!zNoclegiem || !bezNoclegu || !bezSzczegolow) throw new Error("Brak lokali zasiewu.");

    expect(zNoclegiem.udogodnienia).toContain("nocleg");
    expect(zNoclegiem.szczegolyZnane).toBe(true);

    /*
     * Lokal, który odpowiedział „nie ma noclegu”, jest tak samo wypełniony
     * jak pierwszy. Bez tego rozróżnienia test niżej przechodziłby także
     * wtedy, gdyby kod uznawał za „znane” wyłącznie lokale z noclegiem.
     */
    expect(bezNoclegu.udogodnienia).not.toContain("nocleg");
    expect(bezNoclegu.udogodnienia).toContain("parking");
    expect(bezNoclegu.szczegolyZnane).toBe(true);

    expect(bezSzczegolow.udogodnienia).toEqual([]);
    expect(bezSzczegolow.szczegolyZnane).toBe(false);
  });

  it("filtr zostawia lokal, który ma udogodnienie, i wycina ten, który go jawnie nie ma", async () => {
    const { wszystkie } = await lokaleZasiewu();
    const { lokale } = wyszukajLokale(kryteria(["nocleg"]), wszystkie);
    const slugi = lokale.map((l) => l.slug);

    expect(slugi).toContain(Z_NOCLEGIEM);
    expect(slugi).not.toContain(BEZ_NOCLEGU);
  });

  it("lokal bez wypełnionych szczegółów nie znika z wyników, tylko trafia do osobnej listy", async () => {
    const { wszystkie } = await lokaleZasiewu();
    const { lokale, bezDanych } = wyszukajLokale(kryteria(["nocleg"]), wszystkie);

    expect(bezDanych.map((l) => l.slug)).toContain(BEZ_SZCZEGOLOW);
    // I nie liczy się jednocześnie jako dopasowany: to dwie rozłączne listy.
    expect(lokale.map((l) => l.slug)).not.toContain(BEZ_SZCZEGOLOW);
    // Lokal, który jawnie nie ma noclegu, nie ma czego nie wiedzieć.
    expect(bezDanych.map((l) => l.slug)).not.toContain(BEZ_NOCLEGU);
  });

  it("bez zaznaczonych udogodnień lista „nie wiadomo” jest pusta, a wszystkie trzy lokale są w wynikach", async () => {
    const { wszystkie } = await lokaleZasiewu();
    const { lokale, bezDanych } = wyszukajLokale(kryteria([]), wszystkie);
    const slugi = lokale.map((l) => l.slug);

    expect(bezDanych).toEqual([]);
    expect(slugi).toContain(Z_NOCLEGIEM);
    expect(slugi).toContain(BEZ_NOCLEGU);
    expect(slugi).toContain(BEZ_SZCZEGOLOW);
  });

  it("dwa udogodnienia naraz zawężają, a nie sumują", async () => {
    const { wszystkie } = await lokaleZasiewu();
    const { lokale } = wyszukajLokale(kryteria(["nocleg", "parking"]), wszystkie);
    const slugi = lokale.map((l) => l.slug);

    // Pierwszy ma oba. Drugi ma parking, nie ma noclegu, więc odpada,
    // choć przy sumowaniu warunków zostałby w wynikach.
    expect(slugi).toContain(Z_NOCLEGIEM);
    expect(slugi).not.toContain(BEZ_NOCLEGU);
  });

  it("licznik pigułki liczy lokale z udogodnieniem, a nie wszystkie w okolicy", async () => {
    const { wszystkie } = await lokaleZasiewu();
    const liczniki = policzUdogodnienia(kryteria([]), wszystkie);

    const zNoclegiem = wszystkie.filter((l) => l.udogodnienia.includes("nocleg")).length;
    expect(liczniki.nocleg).toBe(zNoclegiem);
    expect(liczniki.nocleg).toBeGreaterThan(0);
    // Lokal bez szczegółów nie podbija żadnego licznika.
    expect(liczniki.nocleg).toBeLessThan(wszystkie.length);
  });
});

describe("słownik udogodnień", () => {
  it("puste odpowiedzi nie dają żadnego udogodnienia", () => {
    expect(
      udogodnieniaLokalu({
        lodging: null,
        parking: null,
        outdoor: null,
        kids: null,
        kitchen: null,
        alcohol: null,
        exclusive: null,
        airConditioning: null,
        stepFreeEntrance: null,
        menuDlaDzieci: null,
        menuWegetarianskie: null,
        wlasnyTort: null,
        cateringNaZewnatrz: null,
      }),
    ).toEqual([]);
  });

  it("„brak” to odpowiedź przecząca, nie udogodnienie", () => {
    expect(
      udogodnieniaLokalu({
        lodging: "brak",
        parking: "brak",
        outdoor: "brak",
        kids: "brak",
        kitchen: "tylko-nasz",
        alcohol: "nie",
        exclusive: false,
        airConditioning: false,
        stepFreeEntrance: false,
        menuDlaDzieci: null,
        menuWegetarianskie: null,
        wlasnyTort: null,
        cateringNaZewnatrz: null,
      }),
    ).toEqual([]);
  });

  it("parking uliczny nie liczy się jako parking przy obiekcie", () => {
    const wynik = udogodnieniaLokalu({
      lodging: "w-poblizu",
      parking: "uliczny",
      outdoor: null,
      kids: null,
      kitchen: null,
      alcohol: null,
      exclusive: null,
      airConditioning: null,
      stepFreeEntrance: null,
      menuDlaDzieci: null,
      menuWegetarianskie: null,
      wlasnyTort: null,
      cateringNaZewnatrz: null,
    });
    // Nocleg „w pobliżu” też nie jest noclegiem na miejscu.
    expect(wynik).toEqual([]);
  });
});
