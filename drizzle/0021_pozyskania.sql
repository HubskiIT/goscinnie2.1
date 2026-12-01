-- Pozyskania: firmy znalezione w publicznych ogłoszeniach, zanim się zgodzą.
--
-- PO CO. Szukamy lokali, które ogłaszają Sylwestra i inne imprezy, i chcemy
-- pokazać im gotowy wpis w Gościnnie. Wpis składamy z ich własnego ogłoszenia,
-- więc nie wolno go opublikować bez ich zgody: zdjęcia i opis należą do nich.
--
-- DLACZEGO OSOBNA TABELA, A NIE `companies` ZE STATUSEM `draft`. Status
-- `draft` jest publiczny (profil zaimportowany z wezwaniem do przejęcia,
-- lib/permissions.ts). Wpis bez zgody nie może być publiczny ani przez
-- chwilę. Osobna tabela trzyma go poza katalogiem, poza wyszukiwarką i poza
-- mapą strony z samej konstrukcji, bez dopisywania wyjątku w każdym zapytaniu
-- katalogu. Do `companies` i `events` wpis trafia dopiero po zgodzie.
--
-- STATUSY idą w jedną stronę, poza `wstrzymane`:
--   nowe          zebrane, moderator jeszcze nie wysłał maila
--   wyslane       mail z linkiem do podglądu poszedł
--   zgoda         firma kliknęła zgodę na stronie podglądu
--   opublikowane  moderator utworzył firmę i imprezę w katalogu
--   odmowa        firma nie chce wpisu; nie piszemy do niej ponownie
--   wstrzymane    moderator odłożył wpis (zamiast usuwania, zasada 5)
--
-- TOKEN jest jedynym kluczem do strony podglądu. Ma 32 losowe bajty, więc nie
-- da się go zgadnąć, a strona podglądu nie zdradza niczego poza tym jednym
-- wpisem.

CREATE TYPE "pozyskanie_status" AS ENUM (
  'nowe', 'wyslane', 'zgoda', 'opublikowane', 'odmowa', 'wstrzymane'
);--> statement-breakpoint

CREATE TABLE "pozyskania" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "token" text NOT NULL,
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

  -- Adresy zdjęć w źródle. Kopiujemy je do naszego magazynu dopiero po zgodzie.
  "zdjecia" text[] DEFAULT '{}' NOT NULL,

  "dodal_user_id" uuid NOT NULL REFERENCES "users"("id"),
  "wyslano_o" timestamp with time zone,
  "zgoda_o" timestamp with time zone,
  "zgoda_uwagi" text,
  "odmowa_o" timestamp with time zone,
  "opublikowano_o" timestamp with time zone,
  "company_id" uuid REFERENCES "companies"("id"),
  "event_id" uuid REFERENCES "events"("id"),

  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,

  CONSTRAINT "pozyskania_token_unique" UNIQUE ("token"),
  -- Jedno ogłoszenie, jedno pozyskanie. Ponowny import tego samego pliku
  -- niczego nie dubluje i nie wyśle drugiego maila do tej samej firmy.
  CONSTRAINT "pozyskania_zrodlo_url_unique" UNIQUE ("zrodlo_url"),
  CONSTRAINT "pozyskania_token_dlugi" CHECK (char_length("token") >= 32),
  CONSTRAINT "pozyskania_zrodlo_http" CHECK ("zrodlo_url" ~ '^https?://'),
  CONSTRAINT "pozyskania_cena_nieujemna" CHECK ("impreza_cena" IS NULL OR "impreza_cena" >= 0),
  -- Impreza jest albo cała, albo wcale: nazwa, okazja i data razem.
  CONSTRAINT "pozyskania_impreza_kompletna" CHECK (
    ("impreza_nazwa" IS NULL AND "impreza_data" IS NULL AND "okazja" IS NULL)
    OR ("impreza_nazwa" IS NOT NULL AND "impreza_data" IS NOT NULL AND "okazja" IS NOT NULL
        AND "impreza_godzina_od" IS NOT NULL)
  ),
  -- Opublikowane ma firmę. Bez tego panel pokazałby „opublikowane” bez linku.
  CONSTRAINT "pozyskania_opublikowane_ma_firme" CHECK (
    "status" <> 'opublikowane' OR "company_id" IS NOT NULL
  ),
  -- Zgoda i publikacja wymagają zapisanej chwili zgody.
  CONSTRAINT "pozyskania_zgoda_ma_date" CHECK (
    "status" NOT IN ('zgoda', 'opublikowane') OR "zgoda_o" IS NOT NULL
  )
);--> statement-breakpoint

-- Pod listę w panelu: „pokaż wpisy o danym statusie, od najnowszych”.
CREATE INDEX "pozyskania_status_created_at_idx" ON "pozyskania" ("status", "created_at" DESC);--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "pozyskania" ENABLE ROW LEVEL SECURITY;
