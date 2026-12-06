-- Dziennik wykonanych zdarzeń automatyzacji obsługi klienta.
--
-- Po co: harmonogram (Vercel Cron) uruchamia opiekuna klienta cyklicznie.
-- Unikalny klucz `event_key` gwarantuje pełną idempotencję: żadne przypomnienie
-- o zapytaniu bez odpowiedzi, poszerzenie zasięgu zlecenia ani podsumowanie
-- ofert nie wyśle się do tego samego człowieka drugi raz.

CREATE TABLE "automation_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_key" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "automation_events_event_key_unique" UNIQUE ("event_key")
);--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "automation_events" ENABLE ROW LEVEL SECURITY;
