import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { companies } from "./katalog";
import { users } from "./tozsamosc";
import { znacznikiCzasu } from "./typy";

export const inquiries = pgTable(
  "inquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    senderUserId: uuid("sender_user_id")
      .notNull()
      .references(() => users.id),
    senderName: text("sender_name").notNull(),
    senderEmail: text("sender_email").notNull(),
    senderPhone: text("sender_phone"),
    eventDate: date("event_date"),
    guests: integer("guests"),
    message: text("message").notNull(),
    replyText: text("reply_text"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    odbiorcaPowiadomienia: text("odbiorca_powiadomienia"),
    powiadomionoFirmeO: timestamp("powiadomiono_firme_o", { withTimezone: true }),
    bladPowiadomienia: text("blad_powiadomienia"),
    /** Numer listu w Resend. Po nim webhook doręczeń znajduje zapytanie. */
    idWiadomosciPoczty: text("id_wiadomosci_poczty"),
    doreczonoFirmieO: timestamp("doreczono_firmie_o", { withTimezone: true }),
    odbitoO: timestamp("odbito_o", { withTimezone: true }),
    powodOdbicia: text("powod_odbicia"),
    ...znacznikiCzasu,
  },
  (t) => [
    index("inquiries_company_id_idx").on(t.companyId, t.createdAt),
    index("inquiries_sender_user_id_idx").on(t.senderUserId, t.createdAt),
    index("inquiries_niepowiadomione_idx")
      .on(t.createdAt)
      .where(sql`${t.bladPowiadomienia} is not null`),
    uniqueIndex("inquiries_id_wiadomosci_poczty_idx")
      .on(t.idWiadomosciPoczty)
      .where(sql`${t.idWiadomosciPoczty} is not null`),
  ],
);

export type Inquiry = typeof inquiries.$inferSelect;

/**
 * Wiadomości w wątku czatu pod zapytaniem do firmy.
 *
 * Osobna tabela, żeby klient i firma mogli prowadzić pełną, wielokrotną
 * rozmowę zapisywaną w bazie, zamiast jednej odpowiedzi w kolumnie `reply_text`.
 */
export const inquiryMessages = pgTable(
  "inquiry_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    inquiryId: uuid("inquiry_id")
      .notNull()
      .references(() => inquiries.id, { onDelete: "cascade" }),
    senderUserId: uuid("sender_user_id")
      .notNull()
      .references(() => users.id),
    fromCompany: boolean("from_company").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("inquiry_messages_inquiry_created_idx").on(t.inquiryId, t.createdAt)],
);

export type InquiryMessage = typeof inquiryMessages.$inferSelect;
