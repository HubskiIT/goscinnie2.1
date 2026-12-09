-- Sale i przestrzenie obiektu: to, co się naprawdę wynajmuje.
--
-- PROBLEM, KTÓRY TO ROZWIĄZUJE. Do tej pory jeden wiersz w `companies`
-- opisywał naraz miejsce i to, co się w nim wynajmuje. Przy sali weselnej
-- to się zgadza, bo sala weselna to jedna sala. Przy hotelu przestaje się
-- zgadzać natychmiast: The Bridge we Wrocławiu ma salę Concertum 490 m²
-- na 450 osób, dzielącą się na trzy części, a obok restaurację, SPA, taras
-- i pokoje. Katalog sprowadzał to wszystko do jednej liczby 450.
--
-- Skutek był taki, że organizator konferencji na 40 osób tego hotelu nie
-- znajdował, bo filtr pojemności celował w jedną wartość, a zdanie
-- o podzielności sali leżało w opisie, gdzie nie da się po nim szukać.
--
-- CO SIĘ ZMIENIA. Obiekt zostaje w `companies` i opisuje miejsce: położenie,
-- parking, nocleg, teren. Przestrzeń dostaje własny wiersz i opisuje to, co
-- się wynajmuje: metraż, pojemność w różnych ustawieniach, światło dzienne,
-- parkiet, podzielność. Sala weselna ma jedną przestrzeń i formularz nie pyta
-- jej o nic więcej. Hotel ma pięć i każda ma własną kartę.
--
-- Filtr liczby gości pyta od tej migracji, czy **którakolwiek** przestrzeń
-- obiektu przyjmie tylu gości. To jest inne pytanie niż „jaka jest pojemność
-- obiektu” i dotąd oba miały tę samą, błędną odpowiedź.
--
-- CZEGO TU JESZCZE NIE MA. Wyposażenia technicznego (rzutnik, nagłośnienie,
-- mikrofony, wi-fi) jako listy pozycji przy przestrzeni. To jest osobna
-- tabela i osobne zadanie: bez niej segment konferencyjny nadal jest
-- nieobsłużony, choć pojemności w ustawieniach już są.

CREATE TABLE "venue_spaces" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  "nazwa" text NOT NULL,
  -- Kolejność na profilu, ustawiana przez firmę. Numeracja, nie flaga
  -- „główna”: flaga pozwala zaznaczyć dwie naraz albo żadną.
  "pozycja" integer NOT NULL,

  "metraz" integer,
  "miejsc_przy_stolach" integer,
  "miejsc_na_stojaco" integer,
  -- Ustawienia konferencyjne. Osobne kolumny, nie jedna „pojemność”, bo ta
  -- sama sala mieści 120 osób przy stołach i 200 w ustawieniu teatralnym,
  -- a organizator konferencji pyta wyłącznie o to drugie.
  "miejsc_teatralnie" integer,
  "miejsc_szkolnie" integer,
  "miejsc_podkowa" integer,

  -- Na ile części da się podzielić. Puste znaczy „nie dzieli się”.
  "dzieli_sie_na" integer,
  "swiatlo_dzienne" boolean,
  "klimatyzacja" boolean,
  "parkiet" boolean,
  "scena" boolean,
  "osobne_wejscie" boolean,
  -- Wysokość w centymetrach, nie w metrach: liczba całkowita bez
  -- zaokrąglania. Sala o wysokości 3,2 m to 320.
  "wysokosc_cm" integer,

  -- Zasada 5 z CLAUDE.md: sala nie znika z bazy, tylko dostaje datę.
  -- Usunięta sala była wymieniona w wysłanych zapytaniach klientów.
  "archived_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,

  CONSTRAINT "venue_spaces_nazwa_niepusta" CHECK (length(btrim("nazwa")) > 0),
  -- Pojemność zero znaczy „sala, do której nikt nie wejdzie”, czyli błąd
  -- wpisu. Puste pole znaczy „nie podano” i jest dozwolone.
  CONSTRAINT "venue_spaces_pojemnosci_dodatnie" CHECK (
    ("miejsc_przy_stolach" IS NULL OR "miejsc_przy_stolach" > 0)
    AND ("miejsc_na_stojaco" IS NULL OR "miejsc_na_stojaco" > 0)
    AND ("miejsc_teatralnie" IS NULL OR "miejsc_teatralnie" > 0)
    AND ("miejsc_szkolnie" IS NULL OR "miejsc_szkolnie" > 0)
    AND ("miejsc_podkowa" IS NULL OR "miejsc_podkowa" > 0)
  ),
  CONSTRAINT "venue_spaces_metraz_dodatni" CHECK ("metraz" IS NULL OR "metraz" > 0),
  -- Podział na jedną część to brak podziału, a nie podział.
  CONSTRAINT "venue_spaces_podzial_sensowny" CHECK (
    "dzieli_sie_na" IS NULL OR "dzieli_sie_na" >= 2
  )
);--> statement-breakpoint

-- Jedna sala na pozycji, licząc tylko nieusunięte. Warunek na `archived_at`
-- jest konieczny: bez niego usunięta sala blokowałaby swoją pozycję na zawsze.
CREATE UNIQUE INDEX "venue_spaces_company_pozycja_uniq"
  ON "venue_spaces" ("company_id", "pozycja")
  WHERE "archived_at" IS NULL;--> statement-breakpoint

CREATE INDEX "venue_spaces_company_idx" ON "venue_spaces" ("company_id");--> statement-breakpoint

-- Pod filtr „sala na N osób”. Indeks częściowy, bo sale usunięte i sale bez
-- podanej pojemności nigdy nie są odpowiedzią na to pytanie, a trzymanie ich
-- w indeksie kosztuje przy każdym zapisie.
CREATE INDEX "venue_spaces_miejsc_przy_stolach_idx"
  ON "venue_spaces" ("miejsc_przy_stolach")
  WHERE "archived_at" IS NULL AND "miejsc_przy_stolach" IS NOT NULL;--> statement-breakpoint

CREATE INDEX "venue_spaces_miejsc_teatralnie_idx"
  ON "venue_spaces" ("miejsc_teatralnie")
  WHERE "archived_at" IS NULL AND "miejsc_teatralnie" IS NOT NULL;--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "venue_spaces" ENABLE ROW LEVEL SECURITY;
