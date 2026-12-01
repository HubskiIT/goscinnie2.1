-- Pozyskania: firmy znalezione w publicznych ogłoszeniach, publikowane od razu.
--
-- PO CO. Szukamy lokali, które ogłaszają Sylwestra i inne imprezy, i od razu
-- dodajemy je do katalogu jako gotową ofertę dla klientów. Potem piszemy do
-- firmy, że wpis już jest, z linkiem do profilu, do przejęcia go i do prośby
-- o usunięcie.
--
-- DLACZEGO OSOBNA TABELA. Pozyskanie pamięta to, czego nie ma w `companies`:
-- skąd wzięliśmy dane, czy i kiedy poszedł mail, czy firma poprosiła
-- o usunięcie. Firma i impreza w katalogu powstają przy publikacji przez te
-- same funkcje co ręczne dodanie przez moderatora.
--
-- STATUSY:
--   nowe          zebrane, jeszcze nieopublikowane (moderator sprawdza dane)
--   opublikowane  firma i impreza są w katalogu
--   usuniete      firma poprosiła z linku o usunięcie; profil jest zawieszony
--   wstrzymane    moderator odłożył wpis (zamiast usuwania, zasada 5)
--
-- TOKEN jest kluczem strony /podglad/<token>, z której firma przejmuje profil
-- albo prosi o usunięcie. Ma 32 losowe bajty, więc nie da się go zgadnąć.

CREATE TYPE "pozyskanie_status" AS ENUM ('nowe', 'opublikowane', 'usuniete', 'wstrzymane');--> statement-breakpoint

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

  -- Adresy zdjęć w źródle, dla moderatora. Nie trafiają do katalogu same.
  "zdjecia" text[] DEFAULT '{}' NOT NULL,

  "dodal_user_id" uuid NOT NULL REFERENCES "users"("id"),
  "opublikowano_o" timestamp with time zone,
  "wyslano_o" timestamp with time zone,
  "usunieto_o" timestamp with time zone,
  "uwagi_firmy" text,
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
  -- Impreza jest albo cała, albo wcale.
  CONSTRAINT "pozyskania_impreza_kompletna" CHECK (
    ("impreza_nazwa" IS NULL AND "impreza_data" IS NULL AND "okazja" IS NULL)
    OR ("impreza_nazwa" IS NOT NULL AND "impreza_data" IS NOT NULL AND "okazja" IS NOT NULL
        AND "impreza_godzina_od" IS NOT NULL)
  ),
  -- Opublikowane i usunięte mają firmę. Bez tego panel pokazałby stan bez linku.
  CONSTRAINT "pozyskania_opublikowane_ma_firme" CHECK (
    "status" NOT IN ('opublikowane', 'usuniete') OR "company_id" IS NOT NULL
  ),
  -- Mail o wpisie idzie dopiero po publikacji: nie piszemy o wpisie, którego nie ma.
  CONSTRAINT "pozyskania_mail_po_publikacji" CHECK (
    "wyslano_o" IS NULL OR "opublikowano_o" IS NOT NULL
  )
);--> statement-breakpoint

-- Pod listę w panelu: „pokaż wpisy o danym statusie, od najnowszych”.
CREATE INDEX "pozyskania_status_created_at_idx" ON "pozyskania" ("status", "created_at" DESC);--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "pozyskania" ENABLE ROW LEVEL SECURITY;
