/**
 * Układ zdjęć w nagłówku strony imprezy, liczony z ich proporcji.
 *
 * Zdjęcia w jednym rzędzie mają tę samą wysokość dokładnie wtedy, gdy dzielą
 * się szerokością proporcjonalnie do ilorazu szerokości i wysokości. Dzięki
 * temu widać je w całości, bez przycinania i bez pustych pasów po bokach.
 */

/** Wyżej galeria spychałaby nazwę imprezy i cenę poza pierwszy ekran. */
const MAKS_WYSOKOSC = 680;

export type ZdjecieGalerii = {
  adres: string;
  szerokosc: number;
  wysokosc: number;
};

export type UkladGalerii = {
  /** Reszta zdjęć jedno pod drugim obok głównego, zamiast w tym samym rzędzie. */
  kolumna: boolean;
  /** Udziały w szerokości galerii, wartości dla `flex-grow`. */
  udzialGlownego: number;
  udzialReszty: number;
  /** Szerokość w pikselach, przy której galeria osiąga największą wysokość. */
  maksSzerokosc: number;
};

type Wymiary = Pick<ZdjecieGalerii, "szerokosc" | "wysokosc">;

/**
 * Udział zdjęcia w szerokości rzędu, wartość dla `flex-grow`.
 *
 * Razy sto, bo przy sumie udziałów poniżej 1 przeglądarka rozdaje tylko część
 * miejsca. Samotny pionowy plakat (0,67) zajmowałby dwie trzecie swojego pola.
 */
export function udzialZdjecia(zdjecie: Wymiary): number {
  return (100 * zdjecie.szerokosc) / zdjecie.wysokosc;
}

export function ukladGalerii(zdjecia: readonly Wymiary[]): UkladGalerii {
  const [glowne = 100, ...reszta] = zdjecia.map(udzialZdjecia);

  /*
   * Trzy poziome zdjęcia w jednym rzędzie byłyby niskim paskiem, więc dwa
   * mniejsze idą w kolumnę. Przy pionowym plakacie jest odwrotnie: kolumna
   * dałaby galerię wyższą niż ekran, a rząd wypełnia się sam.
   */
  const kolumna = reszta.length > 1 && glowne > 100;

  const udzialReszty = kolumna
    ? 1 / reszta.reduce((suma, proporcja) => suma + 1 / proporcja, 0)
    : reszta.reduce((suma, proporcja) => suma + proporcja, 0);

  return {
    kolumna,
    udzialGlownego: glowne,
    udzialReszty,
    maksSzerokosc: Math.round((MAKS_WYSOKOSC * (glowne + udzialReszty)) / 100),
  };
}
