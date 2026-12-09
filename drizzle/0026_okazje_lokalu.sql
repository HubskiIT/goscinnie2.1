-- Okazje, które lokal przyjmuje.
--
-- PROBLEM. Tabela `event_types` istnieje od początku, a powiązania lokalu
-- z okazją nie było wcale. Katalog nie miał więc jak odpowiedzieć na pytanie
-- „czy ten obiekt robi wesela” i odpowiadał na nie zawsze tak samo: pokazywał
-- każdy lokal w wynikach dla każdej okazji. Klub nocny wychodził na stypę,
-- a obiekt, który wprost pisze „bez wesel”, wychodził na wesele.
--
-- Z drugiej strony nie dało się też powiedzieć „nie przyjmujemy wesel”.
-- To nie jest brak funkcji, tylko brak zdania, którego lokal nie ma gdzie
-- wypowiedzieć, a chce.
--
-- DLACZEGO CENA PRZY OKAZJI. Bo `companies.price_from` jest jedną liczbą na
-- cały obiekt, a wesele kosztuje tam 420 zł od osoby, stypa 90 zł, a wynajem
-- samej sali na konferencję 1200 zł za dzień. Jedna liczba nie opisze tych
-- trzech i w każdym z trzech przypadków wprowadza klienta w błąd. Kolumna
-- jest nullowalna: lokal, który nie chce podawać ceny na okazję, zostaje
-- przy cenie obiektu.
--
-- Usunięcie okazji to `archived_at`, nie skasowanie wiersza (zasada 5):
-- decyduje o tym, gdzie lokal pojawia się w katalogu, a to jest dana
-- biznesowa.

CREATE TABLE "company_event_types" (
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  "event_type_id" uuid NOT NULL REFERENCES "event_types"("id"),
  -- W groszach, od osoby. Puste znaczy „jak cena obiektu”.
  "cena_od" integer,
  "archived_at" timestamp with time zone,
  CONSTRAINT "company_event_types_pkey" PRIMARY KEY ("company_id", "event_type_id"),
  CONSTRAINT "company_event_types_cena_dodatnia" CHECK ("cena_od" IS NULL OR "cena_od" > 0)
);--> statement-breakpoint

-- Kolejność kolumn pod listing „lokale na wesele”, czyli pod stronę okazji.
CREATE INDEX "company_event_types_okazja_lokal_idx"
  ON "company_event_types" ("event_type_id", "company_id")
  WHERE "archived_at" IS NULL;--> statement-breakpoint

ALTER TABLE "company_event_types" ENABLE ROW LEVEL SECURITY;
