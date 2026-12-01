import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { cities } from "./geografia";
import { events } from "./imprezy";
import { companies } from "./katalog";
import { users } from "./tozsamosc";
import { znacznikiCzasu } from "./typy";

/**
 * Stan pozyskania. Opis każdej wartości w migracji 0021.
 *
 * `wstrzymane` zastępuje usuwanie: zasada 5 z CLAUDE.md, nic nie znika.
 * `usuniete` znaczy, że firma poprosiła o usunięcie i profil jest zawieszony.
 */
export const pozyskanieStatus = pgEnum("pozyskanie_status", [
  "nowe",
  "opublikowane",
  "usuniete",
  "wstrzymane",
]);

/**
 * Firma znaleziona w publicznym ogłoszeniu: skąd są dane, czy jest już
 * w katalogu, czy poszedł mail, czy firma poprosiła o usunięcie.
 * Uzasadnienie w migracji 0021 i w docs/schemat.md.
 */
export const pozyskania = pgTable(
  "pozyskania",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Klucz strony /podglad/<token>, z której firma przejmuje profil albo prosi o usunięcie. */
    token: text("token").notNull().unique(),
    status: pozyskanieStatus("status").notNull().default("nowe"),

    zrodloUrl: text("zrodlo_url").notNull().unique(),

    nazwaFirmy: text("nazwa_firmy").notNull(),
    /** Slug z `categories`. Sprawdzany przy publikacji, nie kluczem obcym, jak w kreatorze. */
    kategoria: text("kategoria").notNull(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id),
    adres: text("adres"),
    email: text("email"),
    telefon: text("telefon"),
    www: text("www"),
    opisFirmy: text("opis_firmy").notNull().default(""),

    /** Slug z `event_types`. Puste, gdy pozyskanie dotyczy samego lokalu. */
    okazja: text("okazja"),
    imprezaNazwa: text("impreza_nazwa"),
    imprezaData: date("impreza_data"),
    imprezaGodzinaOd: time("impreza_godzina_od"),
    imprezaGodzinaDo: time("impreza_godzina_do"),
    /** W groszach, jak każda kwota w bazie. */
    imprezaCena: integer("impreza_cena"),
    imprezaOpis: text("impreza_opis"),

    /** Adresy zdjęć w źródle, dla moderatora. Nie są kopiowane do katalogu. */
    zdjecia: text("zdjecia").array().notNull().default([]),

    dodalUserId: uuid("dodal_user_id")
      .notNull()
      .references(() => users.id),
    opublikowanoO: timestamp("opublikowano_o", { withTimezone: true }),
    wyslanoO: timestamp("wyslano_o", { withTimezone: true }),
    usunietoO: timestamp("usunieto_o", { withTimezone: true }),
    uwagiFirmy: text("uwagi_firmy"),
    companyId: uuid("company_id").references(() => companies.id),
    eventId: uuid("event_id").references(() => events.id),

    ...znacznikiCzasu,
  },
  (t) => [index("pozyskania_status_created_at_idx").on(t.status, t.createdAt)],
);

export type Pozyskanie = typeof pozyskania.$inferSelect;
export type StatusPozyskania = (typeof pozyskanieStatus.enumValues)[number];
