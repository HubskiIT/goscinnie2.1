/**
 * Listy katalogu w porcjach.
 *
 * Wcześniej /lokale i /imprezy wysyłały do przeglądarki wszystkie wpisy
 * naraz: przy 230 lokalach strona ważyła 757 KB, a przy 201 imprezach
 * 1,1 MB, i tyle samo trzeba było pobrać przy każdym przejściu między
 * stronami. Do tego każda karta ładowała zdjęcie w pełnej rozdzielczości.
 *
 * Porcja rośnie przez parametr w adresie (`?ile=48`), a nie przez
 * doczytywanie w przeglądarce. Dzięki temu „Pokaż więcej” jest zwykłym
 * linkiem: działa bez JavaScriptu, da się go skopiować i wyszukiwarka
 * dojdzie po nim do każdego wpisu.
 */
import { z } from "zod";

export const PORCJA = 24;

/** Górna granica, żeby ręcznie wpisany parametr nie wyciągnął całej bazy. */
const NAJWIECEJ = 480;

const schemat = z.coerce.number().int().min(PORCJA).max(NAJWIECEJ).catch(PORCJA);

type Parametry = Record<string, string | string[] | undefined>;

/** Ile pozycji pokazać. Błędny albo brakujący parametr daje jedną porcję. */
export function odczytajIle(parametry: Parametry): number {
  const surowy = parametry.ile;
  return schemat.parse(Array.isArray(surowy) ? surowy[0] : (surowy ?? PORCJA));
}

/**
 * Adres następnej porcji z zachowaniem pozostałych parametrów wyszukiwania,
 * albo `null`, gdy wszystko jest już na stronie.
 */
export function adresNastepnejPorcji(
  sciezka: string,
  parametry: Parametry,
  ile: number,
  wszystkich: number,
): string | null {
  if (ile >= wszystkich) return null;
  const adres = new URLSearchParams();
  for (const [klucz, wartosc] of Object.entries(parametry)) {
    if (klucz === "ile" || wartosc === undefined) continue;
    for (const w of Array.isArray(wartosc) ? wartosc : [wartosc]) adres.append(klucz, w);
  }
  adres.set("ile", String(Math.min(ile + PORCJA, NAJWIECEJ)));
  return `${sciezka}?${adres.toString()}`;
}
