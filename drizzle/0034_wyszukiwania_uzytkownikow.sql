-- Dzienne agregaty zapytań wpisywanych przez odwiedzających w wyszukiwarkach katalogu.
--
-- PO CO TO ISTNIEJE. Pokazuje, jakich usług, miejscowości i okazji szukają
-- klienci bezpośrednio w serwisie oraz gdzie wyszukiwarka zwraca zero wyników
-- (`ma_wyniki = false`), co wyznacza kierunek kolejnych pozyskań i treści.
--
-- TAK SAMO JAK W `przejscia`. Jeden wiersz na unikalny zestaw kryteriów
-- i dzień kalendarzowy, bez IP, identyfikatora sesji ani użytkownika.

CREATE TABLE "wyszukiwania" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "sekcja" text NOT NULL,
  "fraza" text NOT NULL DEFAULT '',
  "kategoria" text NOT NULL DEFAULT '',
  "okazja" text NOT NULL DEFAULT '',
  "miejscowosc" text NOT NULL DEFAULT '',
  "ma_wyniki" boolean NOT NULL,
  "dzien" date NOT NULL DEFAULT CURRENT_DATE,
  "ile" integer NOT NULL DEFAULT 0,
  CONSTRAINT "wyszukiwania_sekcja_ze_slownika"
    CHECK ("sekcja" IN ('lokale', 'uslugodawcy')),
  CONSTRAINT "wyszukiwania_ile_nieujemne" CHECK ("ile" >= 0)
);--> statement-breakpoint

CREATE UNIQUE INDEX "wyszukiwania_klucz_dzien_uniq"
  ON "wyszukiwania" ("sekcja", "fraza", "kategoria", "okazja", "miejscowosc", "ma_wyniki", "dzien");--> statement-breakpoint

CREATE INDEX "wyszukiwania_dzien_ile_idx" ON "wyszukiwania" ("dzien", "ile");--> statement-breakpoint

ALTER TABLE "wyszukiwania" ENABLE ROW LEVEL SECURITY;
