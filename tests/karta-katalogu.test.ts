/**
 * Najbliższa impreza na karcie lokalu w katalogu.
 *
 * Karta pokazuje cenę i datę najbliższej imprezy, gdy lokal nie podał
 * własnej ceny od. Impreza wychodzi więc na listę katalogu drugą drogą,
 * obok listy zapowiedzi, i ta droga musi mieć te same bariery: zgodę
 * moderacji i datę w przyszłości.
 *
 * Zasiew trzyma przy firmie-1 trzy imprezy ustawione tak, że każda bariera
 * ma własny przypadek: oczekująca na moderację jest bliżej niż widoczna,
 * a ta po dacie jest najwcześniejsza ze wszystkich. Zdjęcie którejkolwiek
 * bariery zmienia więc wynik, a nie tylko go potwierdza.
 */
import { describe, expect, it } from "vitest";
import { pobierzKategorie } from "@/content/kategorie";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { pobierzImpreze, pobierzImprezyLokalu } from "@/lib/db/queries/imprezy";
import { pobierzFirmeKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import type { Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };
const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);
/** Lokale i usługodawcy razem: zasiew ma w katalogu jeden lokal, więc firm do porównania szukamy wszędzie. */
const WSZYSTKIE_SLUGI = [...SLUGI_LOKALI, ...pobierzKategorie().map((k) => k.slug)];

async function lokalZasiewu() {
  const widoczna = await pobierzImpreze(ANONIM, "zasiew-impreza-widoczna");
  if (!widoczna) throw new Error("Zasiew nie ma widocznej imprezy.");
  const firma = await pobierzFirmeKatalogu(ANONIM, widoczna.lokal.slug);
  if (!firma) throw new Error("Lokal z imprezami zasiewu nie jest w katalogu.");
  return { firma, widoczna };
}

describe("najbliższa impreza na karcie lokalu", () => {
  it("karta dostaje zaakceptowaną, przyszłą imprezę z ceną i datą", async () => {
    // Instancja pozytywna dla przypadków negatywnych niżej.
    const { firma, widoczna } = await lokalZasiewu();

    /*
     * Cenę porównujemy z bieżącym stanem imprezy, a nie z liczbą z zasiewu:
     * testy cen w imprezy.test.ts zmieniają ją po drodze.
     */
    expect(firma.najblizszaImpreza).toEqual({
      okazja: widoczna.okazja,
      data: widoczna.data,
      cenaGrosze: widoczna.cenaBiletuGrosze,
    });
  });

  it("impreza czekająca na moderację nie trafia na kartę, choć jest bliżej", async () => {
    // Oczekująca odbywa się za tydzień, widoczna za miesiąc. Bez bariery
    // moderacji karta pokazałaby oczekującą i to bez ceny.
    const { firma, widoczna } = await lokalZasiewu();

    expect(firma.najblizszaImpreza?.data).toBe(widoczna.data);
  });

  it("impreza po dacie nie trafia na kartę, choć jest najwcześniejsza", async () => {
    // Zaakceptowana, przy tym samym lokalu, z ceną 120 zł: rozstrzyga tylko data.
    const { firma, widoczna } = await lokalZasiewu();

    expect(firma.najblizszaImpreza?.data).toBe(widoczna.data);
    expect((firma.najblizszaImpreza?.data ?? "") >= dzisiaj()).toBe(true);
  });

  it("lista katalogu niesie to samo co pojedynczy profil", async () => {
    const { firma } = await lokalZasiewu();
    const lista = await pobierzFirmyKatalogu(ANONIM, SLUGI_LOKALI);
    const naLiscie = lista.find((f) => f.slug === firma.slug);

    expect(naLiscie?.najblizszaImpreza).toEqual(firma.najblizszaImpreza);
  });

  it("karta dostaje wyłącznie imprezę swojego lokalu", async () => {
    /*
     * Pilnuje powiązania z firmą: podzapytanie bez warunku na firmę dałoby
     * każdej karcie tę samą, najbliższą imprezę z całej bazy.
     *
     * Sprawdzane po stronie wyniku, a nie przez założenie „tylko jedna firma
     * w zasiewie ma imprezy”. Tamto założenie przestało być prawdziwe
     * w chwili, gdy zasiew dostał drugi lokal z imprezą, i test zaczął padać,
     * choć reguła była nienaruszona. Założenie o liczbie wierszy w zasiewie
     * jest kruchsze niż samo sprawdzenie reguły.
     */
    const lista = await pobierzFirmyKatalogu(ANONIM, WSZYSTKIE_SLUGI);

    const zImpreza = lista.filter((f) => f.najblizszaImpreza !== null);
    const bezImprezy = lista.filter((f) => f.najblizszaImpreza === null);

    // Obie strony muszą istnieć, inaczej test nie dowodzi niczego: przy samych
    // pustych przechodzi też kod, który nigdy nie dołącza imprezy.
    expect(zImpreza.length).toBeGreaterThan(0);
    expect(bezImprezy.length).toBeGreaterThan(0);

    for (const firma of zImpreza) {
      const wlasne = await pobierzImprezyLokalu(ANONIM, firma.slug);
      const daty = wlasne.map((i) => i.data);
      // Impreza z karty jest jedną z imprez tego lokalu, a nie cudzą.
      expect(daty).toContain(firma.najblizszaImpreza?.data);
    }
  });
});

function dzisiaj(): string {
  return new Date().toISOString().slice(0, 10);
}
