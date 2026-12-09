/**
 * Sale i przestrzenie obiektu.
 *
 * Czyta to profil lokalu (sekcja „Sale i przestrzenie”) oraz katalog, któremu
 * wystarcza pojemność największej sali i liczba sal.
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import type { Wynik } from "@/lib/db/queries/wynik";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { venueSpaces } from "@/lib/db/schema/sale";
import {
  mozeEdytowacProfil,
  upewnijSieZeGalazUprawnienIstnieje,
  type Widz,
} from "@/lib/permissions";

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

export type OdmowaSali = "brak-dostepu" | "nie-lokal" | "za-duzo-sal";

/** Ile sal przyjmujemy od jednego obiektu. Więcej to już nie jest obiekt. */
export const MAKS_SAL = 20;

/**
 * Dodaje salę obiektu.
 *
 * FIRMY NIE BIERZEMY Z FORMULARZA, tylko z widza, tak samo jak przy
 * imprezach: identyfikator przysłany z przeglądarki byłby polem, które da
 * się podmienić, czyli drogą do dopisania sali do cudzego obiektu.
 *
 * `pozycja` liczy się tutaj, a nie w formularzu. Numer przysłany z zewnątrz
 * zderzyłby się z indeksem unikalnym przy dwóch osobach dodających salę
 * w tej samej chwili, a i tak nie niesie żadnej informacji od człowieka:
 * on dodaje salę na koniec listy.
 */
export async function utworzSale(
  widz: Widz,
  companyId: string,
  dane: Omit<Sala, "nazwa"> & { nazwa: string },
): Promise<{ ok: true; dane: { id: string } } | { ok: false; powod: OdmowaSali }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "utworzSale");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok) return { ok: false, powod: dostep.powod };

  const zywe = await db
    .select({ pozycja: venueSpaces.pozycja })
    .from(venueSpaces)
    .where(and(eq(venueSpaces.companyId, companyId), isNull(venueSpaces.archivedAt)));

  if (zywe.length >= MAKS_SAL) return { ok: false, powod: "za-duzo-sal" };

  /*
   * Następna wolna pozycja, a nie liczba sal. Po zarchiwizowaniu sali
   * z końca listy liczba spada, a numer zostaje zajęty w indeksie
   * częściowym tylko przez żywe wiersze: licząc po `length`, trafilibyśmy
   * na numer, który właśnie zwolniła archiwizacja, i wstawka przeszłaby.
   * To działa, ale tylko przypadkiem; maksimum plus jeden nie zależy od
   * tego, co archiwizacja zrobiła z numerami.
   */
  const nastepna = zywe.reduce((maks, s) => Math.max(maks, s.pozycja + 1), 0);

  const [wiersz] = await db
    .insert(venueSpaces)
    .values({ companyId, pozycja: nastepna, ...dane })
    .returning({ id: venueSpaces.id });

  if (!wiersz) return { ok: false, powod: "brak-dostepu" };
  return { ok: true, dane: { id: wiersz.id } };
}

/**
 * Zdejmuje salę z profilu.
 *
 * Ustawia `archived_at`, nie usuwa wiersza (zasada 5 z CLAUDE.md): sala
 * bywa wymieniona w wysłanych już zapytaniach klientów, a zapytanie bez
 * sali, której dotyczy, czyta się jak pomyłkę.
 *
 * Warunek na `company_id` w zapytaniu jest konieczny, nie ozdobny: bez
 * niego identyfikator sali z przeglądarki wystarczyłby do zdjęcia cudzej.
 */
export async function zarchiwizujSale(
  widz: Widz,
  companyId: string,
  salaId: string,
): Promise<{ ok: true } | { ok: false; powod: OdmowaSali }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zarchiwizujSale");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok) return { ok: false, powod: dostep.powod };

  await db
    .update(venueSpaces)
    .set({ archivedAt: new Date() })
    .where(
      and(
        eq(venueSpaces.id, salaId),
        eq(venueSpaces.companyId, companyId),
        isNull(venueSpaces.archivedAt),
      ),
    );

  return { ok: true };
}

/**
 * Sale obiektu razem z identyfikatorami, do panelu firmy.
 *
 * Osobno od `pobierzSaleLokalu`, bo ta oddaje dane publiczne i celowo nie
 * niesie identyfikatorów: profil jest publiczny, a identyfikator wewnętrzny
 * nie ma po co jechać do przeglądarki obcego człowieka. W panelu jest
 * potrzebny, bo to po nim archiwizuje się salę.
 */
export async function pobierzSaleDoPanelu(
  widz: Widz,
  companyId: string,
): Promise<Wynik<Array<Sala & { id: string }>>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzSaleDoPanelu");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok) return { ok: false, powod: "brak-dostepu" };

  const wiersze = await db
    .select({ id: venueSpaces.id, ...KOLUMNY })
    .from(venueSpaces)
    .where(and(eq(venueSpaces.companyId, companyId), isNull(venueSpaces.archivedAt)))
    .orderBy(asc(venueSpaces.pozycja));

  return { ok: true, dane: wiersze };
}

/**
 * Czy widz działa w imieniu tego lokalu.
 *
 * Skopiowane z `lib/db/queries/imprezy.ts` co do kolejności sprawdzeń,
 * i ta kolejność jest tam uzasadniona: rodzaj firmy sprawdzamy PO
 * uprawnieniach, żeby obcy dostał tę samą odmowę niezależnie od tego,
 * czy cudza firma jest salą, czy DJ-em. Inaczej sama treść odmowy
 * zdradzałaby, czym jest firma pod tym identyfikatorem.
 */
async function czlonekLokalu(
  widz: Widz,
  companyId: string,
): Promise<{ ok: true } | { ok: false; powod: "brak-dostepu" | "nie-lokal" }> {
  const [firma] = await db
    .select({ kind: companies.kind })
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);

  if (!firma) return { ok: false, powod: "brak-dostepu" };

  const userId = widz.rodzaj === "anonim" ? null : widz.userId;
  const [czlonkostwo] = userId
    ? await db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(and(eq(companyMembers.companyId, companyId), eq(companyMembers.userId, userId)))
        .limit(1)
    : [];

  if (!mozeEdytowacProfil(widz, czlonkostwo !== undefined).wolno) {
    return { ok: false, powod: "brak-dostepu" };
  }

  if (firma.kind !== "venue") return { ok: false, powod: "nie-lokal" };

  return { ok: true };
}
