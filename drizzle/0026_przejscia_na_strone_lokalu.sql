-- Licznik przejść z profilu w Gościnnie na stronę lokalu.
--
-- PO CO TO ISTNIEJE. Przy przejściu na model abonamentowy argument brzmi
-- „w listopadzie przysłaliśmy wam 47 osób na stronę i 6 zapytań”. Tych liczb
-- nie da się policzyć wstecz, więc licznik musi ruszyć wcześniej niż cennik.
-- Każdy miesiąc bez niego to miesiąc straconego dowodu.
--
-- DLACZEGO DZIEŃ, A NIE WIERSZ NA KLIKNIĘCIE. Bo do tego, co liczymy,
-- pojedyncze kliknięcie nie jest potrzebne, a wiersz na kliknięcie kusi, żeby
-- dopisać do niego adres IP, nagłówek przeglądarki i identyfikator sesji.
-- Agregat dzienny nie ma gdzie tego trzymać: w tabeli nie ma ani jednej
-- kolumny, z której dałoby się odtworzyć, kto kliknął. To jest własność
-- konstrukcji, nie obietnica w komentarzu.
--
-- DLACZEGO `cel`, A NIE SAMO „KLIKNIĘCIE”. Przejście na stronę, telefon
-- i trasa dojazdu to trzy różne sygnały o różnej sile. Kliknięcie w numer
-- telefonu na komórce jest najmocniejszym sygnałem intencji, jaki ten serwis
-- w ogóle widzi, i dziś przepada bez śladu.

CREATE TABLE "przejscia" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  -- Impreza, z której karty wyszło przejście. Puste znaczy „z profilu lokalu”.
  "event_id" uuid REFERENCES "events"("id"),
  "cel" text NOT NULL,
  -- Dzień kalendarzowy, nie znacznik czasu: to jest kubełek, a nie moment.
  "dzien" date NOT NULL DEFAULT CURRENT_DATE,
  "ile" integer NOT NULL DEFAULT 0,
  CONSTRAINT "przejscia_cel_ze_slownika"
    CHECK ("cel" IN ('strona', 'telefon', 'mapa', 'impreza')),
  -- Licznik rośnie, nigdy nie maleje. Ujemna wartość znaczy błąd w kodzie,
  -- a nie zwrot kliknięcia.
  CONSTRAINT "przejscia_ile_nieujemne" CHECK ("ile" >= 0)
);--> statement-breakpoint

-- Dwa indeksy częściowe zamiast jednego z NULLS NOT DISTINCT, tak samo jak
-- przy `company_photos` w migracji 0012: Postgres liczy każdy NULL w indeksie
-- unikalnym za osobną wartość, więc jeden indeks przepuszczałby dowolnie wiele
-- wierszy „z profilu lokalu” na ten sam dzień i licznik rozsypałby się
-- po cichu na kilkanaście wierszy po jednym kliknięciu.
CREATE UNIQUE INDEX "przejscia_lokal_dzien_uniq"
  ON "przejscia" ("company_id", "cel", "dzien")
  WHERE "event_id" IS NULL;--> statement-breakpoint

CREATE UNIQUE INDEX "przejscia_impreza_dzien_uniq"
  ON "przejscia" ("company_id", "event_id", "cel", "dzien")
  WHERE "event_id" IS NOT NULL;--> statement-breakpoint

-- Pod pytanie panelu firmy „ile przejść miałem w ostatnim miesiącu”.
-- Kolejność kolumn pod zakres dat w obrębie jednej firmy.
CREATE INDEX "przejscia_lokal_dzien_idx" ON "przejscia" ("company_id", "dzien");--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "przejscia" ENABLE ROW LEVEL SECURITY;
