import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { companies, eventTypes } from "./katalog";
import { znacznikiCzasu } from "./typy";

/**
 * Pakiety menu lokalu: co jest w cenie od osoby.
 *
 * DLACZEGO TABELA, A NIE KOLUMNY. Pakietów jest kilka i będzie ich przybywać,
 * a to jest lista pokazywana jako lista. Tym różni się od wyposażenia sali,
 * które jest zamkniętym zestawem pytań tak lub nie.
 *
 * `cenaOdOsoby` jest wymagana: pakiet bez ceny nie ma czego obiecywać,
 * a karta bez ceny nie przechodzi moderacji (docs/tokeny.md, zasada 2).
 *
 * `eventTypeId` puste znaczy „na każdą okazję”. Pakiet weselny i obiad
 * stypowy to dwie różne oferty tej samej kuchni i mylenie ich jest tym samym
 * błędem co jedna cena na cały obiekt.
 *
 * Zdjęcie pakietu z oferty to `archivedAt`, nie usunięcie wiersza (zasada 5):
 * pakiet bywa wymieniony w wysłanych już zapytaniach klientów.
 */
export const venueMenuPackages = pgTable(
  "venue_menu_packages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    pozycja: integer("pozycja").notNull(),
    nazwa: text("nazwa").notNull(),
    /** W groszach, od osoby. */
    cenaOdOsoby: integer("cena_od_osoby").notNull(),
    minOsob: integer("min_osob"),
    sklad: text("sklad").notNull().default(""),
    eventTypeId: uuid("event_type_id").references(() => eventTypes.id),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...znacznikiCzasu,
  },
  (t) => [
    uniqueIndex("venue_menu_packages_company_pozycja_uniq")
      .on(t.companyId, t.pozycja)
      .where(sql`${t.archivedAt} is null`),
    index("venue_menu_packages_company_idx").on(t.companyId),
  ],
);

export type VenueMenuPackage = typeof venueMenuPackages.$inferSelect;
