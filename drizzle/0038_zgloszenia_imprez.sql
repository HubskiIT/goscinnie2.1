-- Zgłoszenia imprez bez zakładania konta.
--
-- PO CO. Kierownik lokalu, który chciał dodać Sylwestra cztery dni przed
-- imprezą, musiałby założyć konto i przejść sześć kroków kreatora firmy.
-- Napisał więc maila, a wpis powstał ręcznie. Ta tabela zbiera to samo
-- jednym formularzem, a publikuje moderator jednym kliknięciem.
--
-- Osobna tabela, a nie wiersz w `events`, bo impreza musi należeć do lokalu
-- z katalogu, a zgłaszający podaje go własnymi słowami. Lokal wskazuje
-- moderator przy publikacji.
--
-- Dane kontaktowe zgłaszającego widzi wyłącznie moderator.

CREATE TABLE "zgloszenia_imprez" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "status" text DEFAULT 'nowe' NOT NULL,
  "nazwa_lokalu" text NOT NULL,
  "city_id" uuid NOT NULL REFERENCES "cities"("id"),
  "email" text NOT NULL,
  "telefon" text,
  "nazwa" text NOT NULL,
  "okazja" text NOT NULL,
  "inna_okazja" text,
  "data" date NOT NULL,
  "godzina_od" time NOT NULL,
  "godzina_do" time,
  "cena_biletu" integer,
  "opis" text NOT NULL,
  "menu" text,
  "dla_doroslych" boolean DEFAULT false NOT NULL,
  "plakat_sciezka" text,
  "plakat_szerokosc" integer,
  "plakat_wysokosc" integer,
  "event_id" uuid REFERENCES "events"("id"),
  "rozpatrzyl_user_id" uuid REFERENCES "users"("id"),
  "rozpatrzono_o" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "zgloszenia_imprez_status_znany"
    CHECK ("status" IN ('nowe', 'opublikowane', 'odrzucone')),
  CONSTRAINT "zgloszenia_imprez_plakat_w_komplecie"
    CHECK (num_nonnulls("plakat_sciezka", "plakat_szerokosc", "plakat_wysokosc") IN (0, 3))
);--> statement-breakpoint

CREATE INDEX "zgloszenia_imprez_status_created_at_idx"
  ON "zgloszenia_imprez" ("status", "created_at");--> statement-breakpoint

ALTER TABLE "zgloszenia_imprez" ENABLE ROW LEVEL SECURITY;
