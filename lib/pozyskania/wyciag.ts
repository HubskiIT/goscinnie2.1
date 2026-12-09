/**
 * Wyciąganie faktów strukturalnych z oryginalnego tekstu ogłoszenia.
 *
 * PO CO. Wpisy z pierwszej fali pozyskań mają `venue_details` i `venue_spaces`
 * puste, bo moduł pozyskań zapisywał opis, zdjęcia i pojemność, a o parking
 * nie pytał nikogo. Dopóki tak zostanie, każdy nowy filtr będzie je wyrzucał
 * do sekcji „nie wiadomo”, czyli pod wyniki.
 *
 * ZASADA, KTÓRA JEST TU WAŻNIEJSZA OD POKRYCIA. Nie dopisujemy niczego,
 * czego nie ma w źródle. Ta zasada stoi już w instrukcji pozyskań dla opisów,
 * a przy polach strukturalnych waży więcej: nieścisłość w opisie jest
 * nieścisłością, a nieprawda w polu „nocleg na miejscu” to klient, który
 * przyjechał na oględziny po nic.
 *
 * Z tego wynika cały kształt tego modułu:
 *
 *   - wzorce dopasowują **jawne** sformułowania, nie okolice tematu;
 *   - dwie różne liczby na to samo pytanie znaczą „nie wiadomo”, a nie
 *     „weź pierwszą”. Zdanie „sala na 120 osób, druga na 60” nie mówi,
 *     jaka jest pojemność obiektu, tylko że są dwie sale;
 *   - samo słowo „parking” nie rozstrzyga, czy bezpłatny, czy płatny,
 *     więc nie rozstrzygamy;
 *   - wszystko, czego nie da się rozstrzygnąć, wraca jako wątpliwość
 *     do przejrzenia przez człowieka, a nie jako domyślna wartość.
 */

export interface WyciagnieteFakty {
  /** Metry kwadratowe sali. */
  metraz: number | null;
  /** Ile osób mieści, gdy źródło podaje jedną liczbę. */
  miejsc: number | null;
  /** Liczba pokoi noclegowych. */
  pokoi: number | null;
  /** Liczba miejsc parkingowych. */
  miejscParkingowych: number | null;
  /** Rodzaj parkingu, wyłącznie gdy źródło pisze o tym wprost. */
  parking: "bezplatny" | "platny" | null;
  /** Nocleg na miejscu. Ustawiamy tylko wtedy, gdy źródło mówi o pokojach. */
  nocleg: "na-miejscu" | null;
  /**
   * Co wymaga oka człowieka: sprzeczne liczby, niejednoznaczne zwroty.
   * Pusta lista znaczy, że nic podejrzanego nie zauważyliśmy, a nie że
   * tekst jest kompletny.
   */
  watpliwosci: string[];
}

/** Liczby z tekstu dla jednego wzorca, bez powtórzeń, w kolejności wystąpień. */
function liczby(tekst: string, wzorzec: RegExp): number[] {
  const znalezione: number[] = [];
  for (const dopasowanie of tekst.matchAll(wzorzec)) {
    const surowa = dopasowanie[1];
    if (surowa === undefined) continue;
    const liczba = Number.parseInt(surowa.replace(/\s/g, ""), 10);
    if (!Number.isNaN(liczba) && liczba > 0 && !znalezione.includes(liczba)) {
      znalezione.push(liczba);
    }
  }
  return znalezione;
}

/**
 * Jedna liczba albo nic.
 *
 * Dwie różne liczby na to samo pytanie to nie jest powód do wyboru
 * pierwszej. „Sala na 120 osób, druga na 60” nie mówi, jaka jest pojemność
 * obiektu, tylko że są dwie sale, a to jest praca dla człowieka.
 */
function jedna(
  znalezione: number[],
  nazwa: string,
  watpliwosci: string[],
  granice?: { min: number; max: number },
): number | null {
  if (znalezione.length === 0) return null;
  if (znalezione.length > 1) {
    watpliwosci.push(`${nazwa}: kilka różnych liczb (${znalezione.join(", ")})`);
    return null;
  }
  const wartosc = znalezione[0];
  if (wartosc === undefined) return null;
  if (granice && (wartosc < granice.min || wartosc > granice.max)) {
    watpliwosci.push(`${nazwa}: liczba poza sensownym zakresem (${wartosc})`);
    return null;
  }
  return wartosc;
}

const METRAZ = /(\d[\d\s]*)\s*(?:m²|m2|metrów kwadratowych|mkw)/gi;
const MIEJSCA =
  /(?:na|do|dla|mieści(?:\s+do)?|pomieści(?:\s+do)?)\s+(\d[\d\s]*)\s*(?:osób|osoby|gości|gosci)/gi;
const POKOJE = /(\d[\d\s]*)\s*(?:pokoi|pokoje|pokojów)/gi;
const MIEJSCA_PARKINGOWE =
  /(\d[\d\s]*)\s*(?:miejsc|miejsca)\s*(?:parkingowych|parkingowe|postojowych)/gi;

const PARKING_BEZPLATNY =
  /(?:bezpłatny|darmowy|nieodpłatny)\s+parking|parking\s+(?:bezpłatny|darmowy|nieodpłatny|gratis|w cenie)/i;
/*
 * Lookbehind na literę przed „płatny” jest tu konieczny, nie ozdobny:
 * „bezpłatny parking” zawiera w sobie „płatny parking”, więc bez niego
 * każdy bezpłatny parking wychodził jednocześnie na płatny, oba wzorce
 * trafiały i funkcja uznawała opis za sprzeczny. Objaw: parking nie
 * zapisywał się nigdzie, mimo że źródła pisały o nim wprost.
 */
const PARKING_PLATNY = /parking\s+(?:płatny|za dopłatą)|(?<![a-ząćęłńóśźż])płatny\s+parking/i;
const PARKING_SAM = /parking|miejsc[ao]?\s+postojow/i;

export function wyciagnijFakty(opis: string): WyciagnieteFakty {
  const tekst = opis.normalize("NFC");
  const watpliwosci: string[] = [];

  const metraz = jedna(liczby(tekst, METRAZ), "metraż", watpliwosci, { min: 10, max: 5000 });
  const miejsc = jedna(liczby(tekst, MIEJSCA), "liczba osób", watpliwosci, { min: 2, max: 5000 });
  const pokoi = jedna(liczby(tekst, POKOJE), "liczba pokoi", watpliwosci, { min: 1, max: 1000 });
  const miejscParkingowych = jedna(
    liczby(tekst, MIEJSCA_PARKINGOWE),
    "miejsca parkingowe",
    watpliwosci,
    { min: 1, max: 5000 },
  );

  /*
   * Parking: rozstrzygamy wyłącznie przy jawnym określeniu. Samo słowo
   * „parking” mówi, że jakiś jest, ale nie mówi, czy bezpłatny, a to jest
   * dokładnie ta różnica, o którą pyta klient.
   */
  let parking: WyciagnieteFakty["parking"] = null;
  const bezplatny = PARKING_BEZPLATNY.test(tekst);
  const platny = PARKING_PLATNY.test(tekst);
  if (bezplatny && platny) {
    watpliwosci.push("parking: źródło pisze i o bezpłatnym, i o płatnym");
  } else if (bezplatny) {
    parking = "bezplatny";
  } else if (platny) {
    parking = "platny";
  } else if (PARKING_SAM.test(tekst)) {
    watpliwosci.push("parking: jest wspomniany, ale nie wiadomo, czy bezpłatny");
  }

  /*
   * Nocleg ustawiamy wyłącznie wtedy, gdy źródło mówi o pokojach. Słowo
   * „hotel” w nazwie nie wystarcza: hotel bywa nazwą restauracji, a sala
   * „przy hotelu” nie jest hotelem.
   */
  const nocleg = pokoi !== null ? "na-miejscu" : null;

  return { metraz, miejsc, pokoi, miejscParkingowych, parking, nocleg, watpliwosci };
}

/** Czy z tego tekstu da się cokolwiek zapisać. */
export function maCoZapisac(fakty: WyciagnieteFakty): boolean {
  return (
    fakty.metraz !== null ||
    fakty.miejsc !== null ||
    fakty.pokoi !== null ||
    fakty.miejscParkingowych !== null ||
    fakty.parking !== null
  );
}

/** Co lokal ma już wypełnione. `null` znaczy „puste, jest co uzupełnić”. */
export interface ObecneSzczegoly {
  seatsSeated: number | null;
  lodging: string | null;
  lodgingRooms: number | null;
  parking: string | null;
  parkingSpots: number | null;
}

export interface ZmianySzczegolow {
  seatsSeated?: number;
  lodging?: "na-miejscu";
  lodgingRooms?: number;
  parking?: "bezplatny" | "platny";
  parkingSpots?: number;
}

/**
 * Które pola da się uzupełnić, a których nie wolno ruszać.
 *
 * ZASADA: uzupełniamy wyłącznie pola puste. Właściciel, który poprawił
 * pojemność w panelu, ma rację, a nie ogłoszenie sprzed pół roku. Skrypt
 * uzupełniający, który nadpisuje cudzą pracę, jest gorszy niż jego brak,
 * bo szkodę widać dopiero wtedy, gdy klient przyjedzie na oględziny.
 *
 * Brak klucza w wyniku znaczy „nie dotykaj”, a nie „wyczyść”: Drizzle
 * pomija w zapisie klucze o wartości `undefined`.
 */
export function zmianyDlaWpisu(obecne: ObecneSzczegoly, fakty: WyciagnieteFakty): ZmianySzczegolow {
  const zmiany: ZmianySzczegolow = {};
  if (obecne.seatsSeated === null && fakty.miejsc !== null) zmiany.seatsSeated = fakty.miejsc;
  if (obecne.lodging === null && fakty.nocleg !== null) zmiany.lodging = fakty.nocleg;
  if (obecne.lodgingRooms === null && fakty.pokoi !== null) zmiany.lodgingRooms = fakty.pokoi;
  if (obecne.parking === null && fakty.parking !== null) zmiany.parking = fakty.parking;
  if (obecne.parkingSpots === null && fakty.miejscParkingowych !== null) {
    zmiany.parkingSpots = fakty.miejscParkingowych;
  }
  return zmiany;
}
