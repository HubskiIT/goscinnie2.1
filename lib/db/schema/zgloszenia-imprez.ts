import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { cities } from "./geografia";
import { events } from "./imprezy";
import { users } from "./tozsamosc";
import { znacznikiCzasu } from "./typy";

/**
 * Impreza zgłoszona formularzem bez zakładania konta.
 * Uzasadnienie w migracji 0038 i w docs/schemat.md.
 */
export const zgloszeniaImprez = pgTable(
  "zgloszenia_imprez",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    status: text("status", { enum: ["nowe", "opublikowane", "odrzucone"] })
      .notNull()
      .default("nowe"),

    /** Lokal słowami zgłaszającego. Właściwą firmę wskazuje moderator. */
    nazwaLokalu: text("nazwa_lokalu").notNull(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id),
    /** Kontakt do zgłaszającego. Widzi go wyłącznie moderator. */
    email: text("email").notNull(),
    telefon: text("telefon"),

    nazwa: text("nazwa").notNull(),
    /** Slug z `event_types`, sprawdzany przy publikacji. */
    okazja: text("okazja").notNull(),
    innaOkazja: text("inna_okazja"),
    data: date("data").notNull(),
    godzinaOd: time("godzina_od").notNull(),
    godzinaDo: time("godzina_do"),
    /** W groszach. Puste znaczy wstęp wolny, jak w `events`. */
    cenaBiletu: integer("cena_biletu"),
    opis: text("opis").notNull(),
    menu: text("menu"),
    dlaDoroslych: boolean("dla_doroslych").notNull().default(false),

    /** Plakat po obróbce, już w magazynie. Trzy kolumny razem albo żadna. */
    plakatSciezka: text("plakat_sciezka"),
    plakatSzerokosc: integer("plakat_szerokosc"),
    plakatWysokosc: integer("plakat_wysokosc"),

    eventId: uuid("event_id").references(() => events.id),
    rozpatrzylUserId: uuid("rozpatrzyl_user_id").references(() => users.id),
    rozpatrzonoO: timestamp("rozpatrzono_o", { withTimezone: true }),

    ...znacznikiCzasu,
  },
  (t) => [index("zgloszenia_imprez_status_created_at_idx").on(t.status, t.createdAt)],
);
