/**
 * Plakat imprezy z formularza: obróbka i wysyłka do magazynu.
 *
 * Wspólne dla zgłoszenia bez konta i dla formularza w panelu lokalu.
 * Plakat jest nieobowiązkowy, więc puste pole to poprawny wynik.
 */
import { KONTAKT_EMAIL } from "@/lib/serwis";
import { MAKS_MEGABAJTOW } from "@/lib/zdjecia/granice";
import { przygotujZdjecie } from "@/lib/zdjecia/obrobka";
import { sciezkaZdjecia, wyslijZdjecie } from "@/lib/zdjecia/skladowanie";

export const POLE_PLAKATU = "plakat";

type WynikPlakatu =
  | { ok: true; plakat: { sciezka: string; szerokosc: number; wysokosc: number } | null }
  | { ok: false; komunikat: string };

export async function przyjmijPlakat(dane: FormData, katalog: string): Promise<WynikPlakatu> {
  const plik = dane.get(POLE_PLAKATU);
  if (!(plik instanceof File) || plik.size === 0) return { ok: true, plakat: null };

  const obrobione = await przygotujZdjecie(Buffer.from(await plik.arrayBuffer()), plik.type);
  if (!obrobione.ok) {
    return {
      ok: false,
      komunikat:
        obrobione.powod === "rozmiar"
          ? `Plakat waży za dużo. Przyjmujemy pliki do ${MAKS_MEGABAJTOW} MB.`
          : "Nie udało się odczytać plakatu. Przyjmujemy JPEG, PNG, WebP i HEIC.",
    };
  }

  const sciezka = sciezkaZdjecia(katalog, Date.now());
  const wyslane = await wyslijZdjecie(sciezka, obrobione.zdjecie.dane);
  if (!wyslane.ok) {
    console.error("Wysyłka plakatu imprezy:", wyslane.blad.opis);
    return {
      ok: false,
      komunikat: `Nie udało się zapisać plakatu. Wyślij formularz bez niego, a plakat prześlij na ${KONTAKT_EMAIL}.`,
    };
  }

  return {
    ok: true,
    plakat: {
      sciezka,
      szerokosc: obrobione.zdjecie.szerokosc,
      wysokosc: obrobione.zdjecie.wysokosc,
    },
  };
}
