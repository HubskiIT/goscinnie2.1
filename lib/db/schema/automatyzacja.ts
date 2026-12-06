import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Rejestr jednorazowych reakcji automatycznych (przypomnienia o zapytaniach,
 * poszerzanie promienia zleceń bez ofert, podsumowania czekających wycen).
 * Unikalny `event_key` zapewnia idempotencję przy wielokrotnym wywołaniu crona.
 */
export const automationEvents = pgTable("automation_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventKey: text("event_key").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AutomationEvent = typeof automationEvents.$inferSelect;
