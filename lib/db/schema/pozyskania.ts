import {
  boolean,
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
import { serviceTravelCost } from "./szczegoly";
import { users } from "./tozsamosc";
import { znacznikiCzasu } from "./typy";

/**
 * Stan pozyskania. Opis każdej wartości w migracji 0021.
 *
 * `wstrzymane` zastępuje usuwanie: zasada 5 z CLAUDE.md, nic nie znika.
 */
export const pozyskanieStatus = pgEnum("pozyskanie_status", ["nowe", "opublikowane", "wstrzymane"]);

/**
 * Lokal znaleziony w publicznym ogłoszeniu: skąd są dane i zdjęcia
 * oraz czy jest już w katalogu.
 * Uzasadnienie w migracji 0021 i w docs/schemat.md.
 */
export const pozyskania = pgTable(
  "pozyskania",
  {
    id: uuid("id").primaryKey().defaultRandom(),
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

    /** Cena startowa firmy w groszach (trafia do `companies.price_from`). */
    cenaOd: integer("cena_od"),
    /** Szczegóły usługi przenoszone przy publikacji do `service_details` i `service_included_items`. */
    zasiegKm: integer("zasieg_km"),
    dojazd: serviceTravelCost("dojazd"),
    stawkaKm: integer("stawka_km"),
    godzinWPakiecie: integer("godzin_w_pakiecie"),
    dodatkowaGodzina: integer("dodatkowa_godzina"),
    materialPoTygodniach: integer("material_po_tygodniach"),
    fakturaVat: boolean("faktura_vat"),
    wCenie: text("w_cenie").array().notNull().default([]),

    /** Slug z `event_types`. Puste, gdy pozyskanie dotyczy samego lokalu. */
    okazja: text("okazja"),
    imprezaNazwa: text("impreza_nazwa"),
    imprezaData: date("impreza_data"),
    imprezaGodzinaOd: time("impreza_godzina_od"),
    imprezaGodzinaDo: time("impreza_godzina_do"),
    /** W groszach, jak każda kwota w bazie. */
    imprezaCena: integer("impreza_cena"),
    imprezaOpis: text("impreza_opis"),

    /** Adresy zdjęć na stronach lokalu. Kopiowane do magazynu przy publikacji. */
    /** Plakaty i zdjęcia imprezy. Osobno, bo nie pokazują lokalu. */
    imprezaZdjecia: text("impreza_zdjecia").array().notNull().default([]),
    zdjecia: text("zdjecia").array().notNull().default([]),
    /** Ile zdjęć weszło do katalogu. */
    zdjeciaWKatalogu: integer("zdjecia_w_katalogu").notNull().default(0),

    dodalUserId: uuid("dodal_user_id")
      .notNull()
      .references(() => users.id),
    opublikowanoO: timestamp("opublikowano_o", { withTimezone: true }),
    companyId: uuid("company_id").references(() => companies.id),
    eventId: uuid("event_id").references(() => events.id),

    ...znacznikiCzasu,
  },
  (t) => [index("pozyskania_status_created_at_idx").on(t.status, t.createdAt)],
);

export type Pozyskanie = typeof pozyskania.$inferSelect;
export type StatusPozyskania = (typeof pozyskanieStatus.enumValues)[number];
