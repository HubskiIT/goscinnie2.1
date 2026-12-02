/**
 * Kopiowanie zdjęć lokalu ze stron źródłowych do naszego magazynu.
 *
 * Używane przy publikacji pozyskania: z panelu moderacji i ze skryptu
 * importu. Każde zdjęcie przechodzi tę samą obróbkę co zdjęcie wgrane
 * ręcznie (`przygotujZdjecie`: typ, rozmiar, wymiary, WebP bez metadanych),
 * więc w katalogu nie ma różnicy między jednym a drugim.
 *
 * Nieudane zdjęcie nie cofa publikacji. Wynik mówi, ile weszło i które
 * adresy nie przeszły, żeby moderator mógł je podmienić.
 *
 * Zależności sieciowe są wstrzykiwane, żeby test sprawdzał prawdziwą
 * obróbkę i zapis w bazie bez wychodzenia do internetu.
 */
import { dodajZdjecieModeratora } from "@/lib/db/queries/zdjecia";
import type { Widz } from "@/lib/permissions";
import { MAKS_BAJTOW, MAKS_ZDJEC } from "@/lib/zdjecia/granice";
import { przygotujZdjecie } from "@/lib/zdjecia/obrobka";
import { sciezkaZdjecia, wyslijZdjecie } from "@/lib/zdjecia/skladowanie";

/** Ile czekamy na jedno zdjęcie. Wolny serwer nie może zawiesić publikacji. */
const CZAS_POBRANIA_MS = 15_000;

export type ZaleznosciKopiowania = {
  /** Pobranie zdjęcia ze strony lokalu. */
  pobierz: typeof fetch;
  /** Wysyłka obrobionego pliku do magazynu. */
  wyslij: (sciezka: string, dane: Buffer) => ReturnType<typeof wyslijZdjecie>;
};

const DOMYSLNE: ZaleznosciKopiowania = {
  pobierz: (...argumenty) => globalThis.fetch(...argumenty),
  wyslij: (sciezka, dane) => wyslijZdjecie(sciezka, dane),
};

export type WynikKopiowania = {
  skopiowane: number;
  /** Adresy, które się nie udały, z krótkim powodem. */
  nieudane: { adres: string; powod: string }[];
};

/** Przeglądarkowy nagłówek: część serwerów odrzuca zapytania bez niego. */
const NAGLOWKI = {
  "user-agent": "Mozilla/5.0 (compatible; GoscinnieBot/1.0; +https://goscinnie.pl)",
  accept: "image/webp,image/jpeg,image/png,image/*;q=0.8",
};

export async function skopiujZdjeciaZeZrodla(
  widz: Widz,
  companyId: string,
  adresy: readonly string[],
  zaleznosci: ZaleznosciKopiowania = DOMYSLNE,
  eventId: string | null = null,
): Promise<WynikKopiowania> {
  const wynik: WynikKopiowania = { skopiowane: 0, nieudane: [] };

  for (const [i, adres] of adresy.slice(0, MAKS_ZDJEC).entries()) {
    try {
      if (!adres.startsWith("https://")) {
        wynik.nieudane.push({ adres, powod: "adres bez https" });
        continue;
      }

      const odpowiedz = await zaleznosci.pobierz(adres, {
        signal: AbortSignal.timeout(CZAS_POBRANIA_MS),
        redirect: "follow",
        headers: NAGLOWKI,
      });
      if (!odpowiedz.ok) {
        wynik.nieudane.push({ adres, powod: `serwer zwrócił ${odpowiedz.status}` });
        continue;
      }

      const dlugosc = Number(odpowiedz.headers.get("content-length") ?? "0");
      if (dlugosc > MAKS_BAJTOW) {
        wynik.nieudane.push({ adres, powod: "plik za duży" });
        continue;
      }

      const typ = (odpowiedz.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
      const obrobione = await przygotujZdjecie(Buffer.from(await odpowiedz.arrayBuffer()), typ);
      if (!obrobione.ok) {
        wynik.nieudane.push({ adres, powod: `odrzucone przy obróbce (${obrobione.powod})` });
        continue;
      }

      const sciezka = sciezkaZdjecia(companyId, Date.now() + i);
      const wyslane = await zaleznosci.wyslij(sciezka, obrobione.zdjecie.dane);
      if (!wyslane.ok) {
        wynik.nieudane.push({ adres, powod: `magazyn: ${wyslane.blad.opis}` });
        continue;
      }

      const zapis = await dodajZdjecieModeratora(
        widz,
        companyId,
        {
          sciezka,
          szerokosc: obrobione.zdjecie.szerokosc,
          wysokosc: obrobione.zdjecie.wysokosc,
          kluczWysylki: crypto.randomUUID(),
        },
        eventId,
      );
      if (zapis.ok) wynik.skopiowane += 1;
      else wynik.nieudane.push({ adres, powod: `zapis: ${zapis.powod}` });
    } catch (blad) {
      wynik.nieudane.push({ adres, powod: blad instanceof Error ? blad.message : String(blad) });
    }
  }

  return wynik;
}

/** Zdjęcia opublikowanego wpisu: lokalu na profil, plakaty do jego imprezy. */
export async function skopiujZdjeciaPozyskania(
  widz: Widz,
  dane: { companyId: string; zdjecia: string[]; eventId: string | null; imprezaZdjecia: string[] },
  zaleznosci: ZaleznosciKopiowania = DOMYSLNE,
): Promise<WynikKopiowania & { wszystkich: number }> {
  const lokalu = await skopiujZdjeciaZeZrodla(widz, dane.companyId, dane.zdjecia, zaleznosci);
  // Bez imprezy plakatów nie kopiujemy: z pustym `eventId` trafiłyby na profil.
  const plakaty = dane.eventId === null ? [] : dane.imprezaZdjecia;
  const imprezy = await skopiujZdjeciaZeZrodla(
    widz,
    dane.companyId,
    plakaty,
    zaleznosci,
    dane.eventId,
  );
  return {
    skopiowane: lokalu.skopiowane + imprezy.skopiowane,
    nieudane: [...lokalu.nieudane, ...imprezy.nieudane],
    wszystkich: dane.zdjecia.length + plakaty.length,
  };
}
