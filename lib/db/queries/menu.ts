/**
 * Pakiety menu lokalu.
 *
 * Czyta to profil, w sekcji „Jedzenie i picie”. Katalog ich nie potrzebuje:
 * karta pokazuje jedną cenę od, a nie listę pakietów.
 */
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventTypes } from "@/lib/db/schema/katalog";
import { venueMenuPackages } from "@/lib/db/schema/menu";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";

export type PakietMenu = {
  nazwa: string;
  /** W groszach, od osoby. */
  cenaOdOsoby: number;
  minOsob: number | null;
  sklad: string;
  /** Slug okazji albo `null`, gdy pakiet jest na każdą. */
  okazja: string | null;
};

/**
 * Pakiety jednego lokalu, w kolejności ustawionej przez firmę.
 *
 * Zdjęte z oferty nie wychodzą: profil pokazuje, co można zamówić dziś.
 * Pusta lista znaczy, że lokal nie opisał pakietów, i to jest dziś stan
 * każdego wpisu z pozyskań.
 *
 * Złączenie z okazjami jest lewe, bo większość pakietów jest „na każdą
 * okazję” i ma tam `null`. Złączenie wewnętrzne ucięłoby właśnie te.
 */
export async function pobierzPakietyMenu(widz: Widz, companyId: string): Promise<PakietMenu[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzPakietyMenu");

  return db
    .select({
      nazwa: venueMenuPackages.nazwa,
      cenaOdOsoby: venueMenuPackages.cenaOdOsoby,
      minOsob: venueMenuPackages.minOsob,
      sklad: venueMenuPackages.sklad,
      okazja: eventTypes.slug,
    })
    .from(venueMenuPackages)
    .leftJoin(eventTypes, eq(eventTypes.id, venueMenuPackages.eventTypeId))
    .where(and(eq(venueMenuPackages.companyId, companyId), isNull(venueMenuPackages.archivedAt)))
    .orderBy(asc(venueMenuPackages.pozycja));
}
