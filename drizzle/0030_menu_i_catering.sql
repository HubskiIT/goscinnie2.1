-- Wyżywienie: pakiety menu, diety i catering poza obiektem.
--
-- PO CO PAKIETY. W polskich salach weselnych cena jest od osoby i zawiera
-- menu. `companies.price_from` jest jedną liczbą na cały obiekt, a wesele
-- kosztuje tam 420 zł od osoby, stypa 90 zł, a wynajem samej sali 1200 zł
-- za dzień. Migracja 0026 dała cenę przy okazji, ale nie mówi, co w tej cenie
-- jest. Pakiet to jest ta odpowiedź: nazwa, cena od osoby, minimum osób
-- i krótki skład.
--
-- DLACZEGO OSOBNA TABELA, A NIE KOLUMNY. Bo pakietów jest kilka i będzie ich
-- przybywać, a to jest lista pokazywana jako lista. Tym różni się od
-- wyposażenia sali, które jest zamkniętym zestawem pytań tak lub nie.
--
-- DIETY I TORT przy `venue_details`, bo dotyczą obiektu, nie pojedynczego
-- pakietu: kuchnia albo umie zrobić danie wegańskie, albo nie umie, i nie
-- zmienia się to między pakietem srebrnym a złotym.
--
-- CATERING POZA OBIEKTEM to flaga, nie nowa firma. `companies.kind` jest
-- enumem venue albo service, a `czyRodzajLokalu` rozstrzyga przynależność
-- po samym slugu kategorii, zakładając, że zbiory są rozłączne. Hotel, który
-- obsługuje imprezy u klienta, nie ma dziś jak pojawić się w katalogu
-- usługodawców. Flaga jest tańsza niż łamanie tej dychotomii, która siedzi
-- w kreatorze, w moderacji i w cenniku. Przebudowa `kind` na dwie niezależne
-- flagi zostaje do osobnego zadania.

CREATE TABLE "venue_menu_packages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  "pozycja" integer NOT NULL,
  "nazwa" text NOT NULL,
  -- W groszach, od osoby. Pakiet bez ceny nie ma czego obiecywać.
  "cena_od_osoby" integer NOT NULL,
  "min_osob" integer,
  "sklad" text NOT NULL DEFAULT '',
  -- Okazja, dla której pakiet jest przeznaczony. Puste znaczy „na każdą”.
  "event_type_id" uuid REFERENCES "event_types"("id"),
  -- Zasada 5: pakiet zdjęty z oferty zostaje, bo bywa wymieniony
  -- w wysłanych już zapytaniach klientów.
  "archived_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,

  CONSTRAINT "venue_menu_packages_nazwa_niepusta" CHECK (length(btrim("nazwa")) > 0),
  CONSTRAINT "venue_menu_packages_cena_dodatnia" CHECK ("cena_od_osoby" > 0),
  CONSTRAINT "venue_menu_packages_min_osob_dodatnie"
    CHECK ("min_osob" IS NULL OR "min_osob" > 0)
);--> statement-breakpoint

CREATE UNIQUE INDEX "venue_menu_packages_company_pozycja_uniq"
  ON "venue_menu_packages" ("company_id", "pozycja")
  WHERE "archived_at" IS NULL;--> statement-breakpoint

CREATE INDEX "venue_menu_packages_company_idx" ON "venue_menu_packages" ("company_id");--> statement-breakpoint

ALTER TABLE "venue_menu_packages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Diety i tort przy obiekcie. Nullowalne: puste znaczy „nie odpowiedziano”.
ALTER TABLE "venue_details"
  ADD COLUMN "menu_wegetarianskie" boolean,
  ADD COLUMN "menu_weganskie" boolean,
  ADD COLUMN "menu_bezglutenowe" boolean,
  ADD COLUMN "menu_dla_dzieci" boolean,
  -- Czy wolno przywieźć własny tort. To jest jedno z najczęstszych pytań
  -- przy weselu i komunii, a dziś nie ma na nie miejsca w bazie.
  ADD COLUMN "wlasny_tort" boolean,
  ADD COLUMN "catering_na_zewnatrz" boolean,
  -- Ile kilometrów od obiektu dowożą. Ma sens wyłącznie przy fladze wyżej.
  ADD COLUMN "catering_zasieg_km" integer;--> statement-breakpoint

ALTER TABLE "venue_details"
  ADD CONSTRAINT "venue_details_catering_zasieg_dodatni"
    CHECK ("catering_zasieg_km" IS NULL OR "catering_zasieg_km" > 0);--> statement-breakpoint

-- Pod filtry zatwierdzone do katalogu: menu dla dzieci i catering na zewnątrz.
CREATE INDEX "venue_details_menu_dla_dzieci_idx"
  ON "venue_details" ("menu_dla_dzieci") WHERE "menu_dla_dzieci" IS TRUE;--> statement-breakpoint

CREATE INDEX "venue_details_catering_na_zewnatrz_idx"
  ON "venue_details" ("catering_na_zewnatrz") WHERE "catering_na_zewnatrz" IS TRUE;
