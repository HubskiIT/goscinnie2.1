-- Pozyskania: lokale znalezione w publicznych ogłoszeniach, publikowane od razu.
--
-- PO CO. Szukamy lokali, które ogłaszają Sylwestra i inne imprezy, i od razu
-- dodajemy je do katalogu jako gotową ofertę dla klientów, razem ze zdjęciami
-- z ich stron.
--
-- DLACZEGO OSOBNA TABELA. Pozyskanie pamięta to, czego nie ma w `companies`:
-- skąd wzięliśmy dane i zdjęcia. Firma, impreza i zdjęcia w katalogu powstają
-- przy publikacji przez te same funkcje co ręczne dodanie przez moderatora.
--
-- STATUSY:
--   nowe          zebrane, jeszcze nieopublikowane (np. import --bez-publikacji)
--   opublikowane  firma, impreza i zdjęcia są w katalogu
--   wstrzymane    moderator odłożył wpis (zamiast usuwania, zasada 5)

CREATE TYPE "pozyskanie_status" AS ENUM ('nowe', 'opublikowane', 'wstrzymane');--> statement-breakpoint

CREATE TABLE "pozyskania" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "status" "pozyskanie_status" DEFAULT 'nowe' NOT NULL,

  -- Skąd wzięliśmy dane. Każde pole wpisu ma pochodzić z tego adresu.
  "zrodlo_url" text NOT NULL,

  -- Firma, tak jak przedstawia się w ogłoszeniu.
  "nazwa_firmy" text NOT NULL,
  "kategoria" text NOT NULL,
  "city_id" uuid NOT NULL REFERENCES "cities"("id"),
  "adres" text,
  "email" text,
  "telefon" text,
  "www" text,
  "opis_firmy" text DEFAULT '' NOT NULL,

  -- Impreza z ogłoszenia. Bez niej pozyskanie dotyczy samego lokalu.
  "okazja" text,
  "impreza_nazwa" text,
  "impreza_data" date,
  "impreza_godzina_od" time,
  "impreza_godzina_do" time,
  "impreza_cena" integer,
  "impreza_opis" text,

  -- Adresy zdjęć na stronach lokalu. Przy publikacji kopiujemy je do magazynu.
  "zdjecia" text[] DEFAULT '{}' NOT NULL,
  -- Ile z nich weszło do katalogu. Mniej niż w `zdjecia` znaczy, że część
  -- adresów nie dała się pobrać i warto je podmienić.
  "zdjecia_w_katalogu" integer DEFAULT 0 NOT NULL,

  "dodal_user_id" uuid NOT NULL REFERENCES "users"("id"),
  "opublikowano_o" timestamp with time zone,
  "company_id" uuid REFERENCES "companies"("id"),
  "event_id" uuid REFERENCES "events"("id"),

  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,

  -- Jedno ogłoszenie, jedno pozyskanie. Ponowny import tego samego pliku
  -- niczego nie dubluje i nie wyśle drugiego maila do tej samej firmy.
  CONSTRAINT "pozyskania_zrodlo_url_unique" UNIQUE ("zrodlo_url"),
  CONSTRAINT "pozyskania_zdjecia_nieujemne" CHECK ("zdjecia_w_katalogu" >= 0),
  CONSTRAINT "pozyskania_zrodlo_http" CHECK ("zrodlo_url" ~ '^https?://'),
  CONSTRAINT "pozyskania_cena_nieujemna" CHECK ("impreza_cena" IS NULL OR "impreza_cena" >= 0),
  -- Impreza jest albo cała, albo wcale.
  CONSTRAINT "pozyskania_impreza_kompletna" CHECK (
    ("impreza_nazwa" IS NULL AND "impreza_data" IS NULL AND "okazja" IS NULL)
    OR ("impreza_nazwa" IS NOT NULL AND "impreza_data" IS NOT NULL AND "okazja" IS NOT NULL
        AND "impreza_godzina_od" IS NOT NULL)
  ),
  -- Opublikowane mają firmę. Bez tego panel pokazałby stan bez linku.
  CONSTRAINT "pozyskania_opublikowane_ma_firme" CHECK (
    "status" <> 'opublikowane' OR "company_id" IS NOT NULL
  )
);--> statement-breakpoint

-- Pod listę w panelu: „pokaż wpisy o danym statusie, od najnowszych”.
CREATE INDEX "pozyskania_status_created_at_idx" ON "pozyskania" ("status", "created_at" DESC);--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "pozyskania" ENABLE ROW LEVEL SECURITY;
