import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { Okres, Plan } from "@/content/cennik";
import type { KlasaCenowa } from "@/content/kategorie";
import { companies } from "./katalog";
import { znacznikiCzasu } from "./typy";

/**
 * Zamówienia abonamentu z formularza na /cennik.
 *
 * NIE JEST TO SUBSKRYPCJA. `subscriptions` mówi, że firma ma opłacony
 * abonament i od kiedy do kiedy. Ten wiersz mówi tylko, że ktoś wypełnił
 * formularz i chce zapłacić. Jedno nie przechodzi w drugie automatycznie
 * i nie ma tu klucza obcego, który by to sugerował. Pełne uzasadnienie
 * podziału siedzi w nagłówku migracji 0031.
 *
 * Kolumny słownikowe są typu `text` z ograniczeniem `CHECK` w bazie, a nie
 * typami wyliczeniowymi Postgresa. `$type<…>()` przypina do nich typy
 * z `content/cennik.ts`, więc TypeScript pilnuje zgodności ze słownikiem,
 * a baza pilnuje zgodności z tym samym zbiorem wartości.
 */

/** Stan obsługi zamówienia. Odpowiada `subscription_orders_status_znany`. */
export type StanZamowienia = "nowe" | "kontakt" | "oplacone" | "odpadlo";

export const subscriptionOrders = pgTable(
  "subscription_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    /**
     * Puste, gdy zamawiał ktoś niezalogowany, czyli zwykle.
     *
     * Formularz na /cennik jest publiczny i taki ma zostać: firma, która
     * pierwszy raz trafia na cennik, ma móc powiedzieć „chcę”, zanim
     * założy konto.
     */
    companyId: uuid("company_id").references(() => companies.id),

    klasa: text("klasa").$type<KlasaCenowa>().notNull(),
    plan: text("plan").$type<Plan>().notNull(),
    okres: text("okres").$type<Okres>().notNull(),

    /**
     * Cena netto w groszach, zamrożona w chwili złożenia zamówienia.
     *
     * Nie wyliczamy jej przy odczycie z `content/cennik.ts`, bo wtedy każda
     * zmiana cennika przepisywałaby wstecz kwoty w zamówieniach złożonych
     * przed nią, a zamówienie ma mówić, na co ktoś się wtedy zgodził.
     */
    amountNetGrosze: integer("amount_net_grosze").notNull(),

    nazwa: text("nazwa").notNull(),
    nip: text("nip").notNull(),
    ulica: text("ulica").notNull(),
    kodMiasto: text("kod_miasto").notNull(),
    email: text("email").notNull(),

    status: text("status").$type<StanZamowienia>().notNull().default("nowe"),

    ...znacznikiCzasu,
  },
  (t) => [
    // „Co czeka, od najnowszego”. Jedyne zapytanie, jakie panel tu zada.
    index("subscription_orders_status_created_at_idx").on(t.status, t.createdAt.desc()),

    // „Czy ta firma już u nas zamawiała”. Częściowy, bo wiersze bez firmy
    // to większość i nie ma po nich czego szukać.
    index("subscription_orders_company_id_idx")
      .on(t.companyId)
      .where(sql`${t.companyId} is not null`),
  ],
);

export type SubscriptionOrder = typeof subscriptionOrders.$inferSelect;
