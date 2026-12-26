import { sql } from "drizzle-orm";
import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { companies } from "./katalog";
import { users } from "./tozsamosc";
import { znacznikiCzasu } from "./typy";

/**
 * Zaproszenia do przejęcia profilu, wysyłane pojedynczo z panelu moderacji.
 * Pełne uzasadnienie stoi w migracji 0033, tu skrót najważniejszego.
 *
 * WIERSZ POWSTAJE PRZED WYSŁANIEM MAILA, z pustym `wyslanoO`. Udana wysyłka
 * wpisuje datę, nieudana wpisuje `blad`. Odwrotna kolejność gubiłaby maile
 * wysłane w chwili awarii i wysyłała je drugi raz przy następnym kliknięciu.
 *
 * Indeks `zaproszenia_rezerwacja_uniq` przepuszcza jedną rezerwację w locie
 * na firmę, więc podwójne kliknięcie nie wyśle dwóch wiadomości. Przypomnienia
 * są dozwolone: ich odstępu i górnej liczby pilnuje `lib/serwis.ts` razem
 * z zapytaniem, bo to polityka do strojenia, a nie niezmiennik bazy.
 */
export const zaproszeniaDoPrzejecia = pgTable(
  "zaproszenia_do_przejecia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    /** Adres w chwili wysyłki, przepisany z pozyskania, nie czytany z niego na bieżąco. */
    email: text("email").notNull(),
    temat: text("temat").notNull(),
    /** Czy to kolejna wiadomość w tej sprawie. Rozstrzyga o pierwszym akapicie maila. */
    przypomnienie: boolean("przypomnienie").notNull().default(false),
    /** Skąd i kiedy mamy zgodę na tę wiadomość. Puste tylko w starych wierszach. */
    zgoda: text("zgoda"),
    wyslalUserId: uuid("wyslal_user_id")
      .notNull()
      .references(() => users.id),
    /** Puste znaczy „zarezerwowane, jeszcze nie wysłane”. */
    wyslanoO: timestamp("wyslano_o", { withTimezone: true }),
    /** Puste znaczy „bez błędu”. Wypełnione zwalnia rezerwację do ponowienia. */
    blad: text("blad"),
    ...znacznikiCzasu,
  },
  (t) => [
    uniqueIndex("zaproszenia_rezerwacja_uniq")
      .on(t.companyId)
      .where(sql`${t.wyslanoO} is null and ${t.blad} is null`),
    index("zaproszenia_firma_wyslano_idx")
      .on(t.companyId, t.wyslanoO.desc())
      .where(sql`${t.wyslanoO} is not null`),
  ],
);

export type ZaproszenieDoPrzejecia = typeof zaproszeniaDoPrzejecia.$inferSelect;
