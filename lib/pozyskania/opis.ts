/**
 * Opis firmy założonej z pozyskania: jak go składamy i jak go rozbieramy.
 *
 * Import dokleja do opisu z ogłoszenia kontakt i dopisek o źródle, żeby opis
 * był kompletny wszędzie, gdzie trafia sam (dane strukturalne dla Google,
 * podgląd w panelu). Profil pokazuje kontakt osobno, w bocznym panelu,
 * więc tam ten dopisek byłby powtórzeniem.
 *
 * Obie funkcje mieszkają w jednym pliku, bo rozbieranie działa wyłącznie
 * dzięki temu, że zna dokładny kształt składania. Zmiana jednej bez drugiej
 * zostawiłaby na profilu kontakt podwójnie.
 *
 * Czyste funkcje, bez bazy, więc poza lib/db/queries.
 */

export type DanePozyskaniaDoOpisu = {
  opisFirmy: string;
  adres: string | null;
  telefon: string | null;
  www: string | null;
  zrodloUrl: string;
};

/** Domena źródła do dopisku o pochodzeniu danych. */
export function domena(adres: string): string {
  try {
    return new URL(adres).hostname.replace(/^www\./, "");
  } catch {
    return adres;
  }
}

/** To, co import dokleja za opisem z ogłoszenia: kontakt i źródło. */
function dopisek(p: DanePozyskaniaDoOpisu): string {
  const zrodlo = domena(p.zrodloUrl);
  const zeStronyFirmy = p.www !== null && domena(p.www) === zrodlo;
  return zlozDopisek(
    p,
    zeStronyFirmy
      ? `Informacje na podstawie oficjalnej strony firmy (${zrodlo}).`
      : dopisekOgloszenia(p),
  );
}

function dopisekOgloszenia(p: DanePozyskaniaDoOpisu): string {
  return `Informacje na podstawie ogłoszenia w serwisie ${domena(p.zrodloUrl)}.`;
}

function zlozDopisek(p: DanePozyskaniaDoOpisu, oZrodle: string): string {
  const kontakt = [
    p.adres ? `Adres: ${p.adres}` : null,
    p.telefon ? `Telefon: ${p.telefon}` : null,
    p.www ? `Strona: ${p.www}` : null,
  ].filter((w): w is string => w !== null);

  return [kontakt.length > 0 ? kontakt.join("\n") : null, oZrodle]
    .filter((w): w is string => w !== null)
    .join("\n\n");
}

/**
 * Opis firmy w katalogu: opis z ogłoszenia plus dane kontaktowe i źródło.
 *
 * Kontakt idzie do opisu, bo firma nie ma osobnych pól na adres i telefon,
 * a klient szukający Sylwestra ma od razu wiedzieć, jak zarezerwować.
 * Dopisek o źródle mówi, skąd są informacje, dopóki firma nie przejmie profilu.
 */
export function opisDoKatalogu(p: DanePozyskaniaDoOpisu): string {
  return [p.opisFirmy, dopisek(p)].filter((w) => w.length > 0).join("\n\n");
}

/**
 * Opis bez doklejonego kontaktu i źródła, do profilu.
 *
 * Ucina wyłącznie dokładnie ten dopisek, który dokleił import. Gdy firma
 * przejęła profil i poprawiła opis, dopisek się nie zgadza i opis wraca
 * bez zmian. Lepiej pokazać kontakt dwa razy niż uciąć zdanie właściciela.
 *
 * Dopisek o źródle ma dwie wersje. Zanim powstała ta o oficjalnej stronie,
 * import pisał „ogłoszenie w serwisie” zawsze, i tak leży w bazie 189 opisów.
 * Bez drugiej próby numer telefonu stał w nich otwartym tekstem.
 */
export function opisBezDopisku(opis: string, p: DanePozyskaniaDoOpisu): string {
  for (const koncowka of [dopisek(p), zlozDopisek(p, dopisekOgloszenia(p))]) {
    if (opis === koncowka) return "";
    if (opis.endsWith(`\n\n${koncowka}`)) {
      return opis.slice(0, opis.length - koncowka.length).trimEnd();
    }
  }
  return opis;
}
