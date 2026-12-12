import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const SEKCJE_WYSZUKIWAN = ["lokale", "uslugodawcy"] as const;
export type SekcjaWyszukiwan = (typeof SEKCJE_WYSZUKIWAN)[number];

/**
 * Dzienne agregaty zapytań wpisywanych w wyszukiwarkach katalogu.
 *
 * Wiersz trzyma wyłącznie treść kryteriów i flagę `ma_wyniki`, bez IP,
 * identyfikatora użytkownika ani sesji (ten sam kształt co `przejscia`).
 * Dzięki temu pokazuje, jakich firm i miast brakuje na stronie, nie zbierając
 * żadnych danych osobowych.
 */
export const wyszukiwania = pgTable(
  "wyszukiwania",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sekcja: text("sekcja").notNull().$type<SekcjaWyszukiwan>(),
    fraza: text("fraza").notNull().default(""),
    kategoria: text("kategoria").notNull().default(""),
    okazja: text("okazja").notNull().default(""),
    miejscowosc: text("miejscowosc").notNull().default(""),
    maWyniki: boolean("ma_wyniki").notNull(),
    dzien: date("dzien").notNull().default(sql`current_date`),
    ile: integer("ile").notNull().default(0),
  },
  (t) => [
    uniqueIndex("wyszukiwania_klucz_dzien_uniq").on(
      t.sekcja,
      t.fraza,
      t.kategoria,
      t.okazja,
      t.miejscowosc,
      t.maWyniki,
      t.dzien,
    ),
    index("wyszukiwania_dzien_ile_idx").on(t.dzien, t.ile),
  ],
);

export type Wyszukiwanie = typeof wyszukiwania.$inferSelect;
