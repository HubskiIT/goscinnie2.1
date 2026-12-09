/**
 * Sale i przestrzenie obiektu.
 *
 * Czyta to profil lokalu (sekcja „Sale i przestrzenie”) oraz katalog, któremu
 * wystarcza pojemność największej sali i liczba sal.
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { venueSpaces } from "@/lib/db/schema/sale";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";

export type Sala = {
  nazwa: string;
  metraz: number | null;
  miejscPrzyStolach: number | null;
  miejscNaStojaco: number | null;
  miejscTeatralnie: number | null;
  miejscSzkolnie: number | null;
  miejscPodkowa: number | null;
  dzieliSieNa: number | null;
  swiatloDzienne: boolean | null;
  klimatyzacja: boolean | null;
  parkiet: boolean | null;
  scena: boolean | null;
  osobneWejscie: boolean | null;
  wysokoscCm: number | null;
  rzutnik: boolean | null;
  ekran: boolean | null;
  naglosnienie: boolean | null;
  mikrofonBezprzewodowy: boolean | null;
  flipchart: boolean | null;
  wifi: boolean | null;
  zaciemnienie: boolean | null;
  oswietlenieSceniczne: boolean | null;
};

const KOLUMNY = {
  nazwa: venueSpaces.nazwa,
  metraz: venueSpaces.metraz,
  miejscPrzyStolach: venueSpaces.miejscPrzyStolach,
  miejscNaStojaco: venueSpaces.miejscNaStojaco,
  miejscTeatralnie: venueSpaces.miejscTeatralnie,
  miejscSzkolnie: venueSpaces.miejscSzkolnie,
  miejscPodkowa: venueSpaces.miejscPodkowa,
  dzieliSieNa: venueSpaces.dzieliSieNa,
  swiatloDzienne: venueSpaces.swiatloDzienne,
  klimatyzacja: venueSpaces.klimatyzacja,
  parkiet: venueSpaces.parkiet,
  scena: venueSpaces.scena,
  osobneWejscie: venueSpaces.osobneWejscie,
  wysokoscCm: venueSpaces.wysokoscCm,
  rzutnik: venueSpaces.rzutnik,
  ekran: venueSpaces.ekran,
  naglosnienie: venueSpaces.naglosnienie,
  mikrofonBezprzewodowy: venueSpaces.mikrofonBezprzewodowy,
  flipchart: venueSpaces.flipchart,
  wifi: venueSpaces.wifi,
  zaciemnienie: venueSpaces.zaciemnienie,
  oswietlenieSceniczne: venueSpaces.oswietlenieSceniczne,
};

/**
 * Sale jednego lokalu, w kolejności ustawionej przez firmę.
 *
 * Sale zarchiwizowane nie wychodzą: profil pokazuje, co można wynająć dziś.
 * Pusta lista znaczy, że lokal nie opisał sal, i to jest poprawny, częsty
 * stan — ma go dziś każdy wpis z pozyskań.
 */
export async function pobierzSaleLokalu(widz: Widz, companyId: string): Promise<Sala[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzSaleLokalu");

  return db
    .select(KOLUMNY)
    .from(venueSpaces)
    .where(and(eq(venueSpaces.companyId, companyId), isNull(venueSpaces.archivedAt)))
    .orderBy(asc(venueSpaces.pozycja));
}

/**
 * Sale wielu lokali naraz, pod listę katalogu.
 *
 * Jedno zapytanie na stronę wyników, nie jedno na lokal: pętla z zapytaniem
 * w środku jest wzorcem, który zaczyna boleć dokładnie wtedy, gdy przestaje
 * być widoczny.
 */
export async function pobierzSaleLokali(
  widz: Widz,
  companyIds: readonly string[],
): Promise<Map<string, Sala[]>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzSaleLokali");

  if (companyIds.length === 0) return new Map();

  const wiersze = await db
    .select({ companyId: venueSpaces.companyId, ...KOLUMNY })
    .from(venueSpaces)
    .where(and(inArray(venueSpaces.companyId, [...companyIds]), isNull(venueSpaces.archivedAt)))
    .orderBy(asc(venueSpaces.companyId), asc(venueSpaces.pozycja));

  const wynik = new Map<string, Sala[]>();
  for (const { companyId, ...sala } of wiersze) {
    const lista = wynik.get(companyId);
    if (lista) lista.push(sala);
    else wynik.set(companyId, [sala]);
  }
  return wynik;
}
