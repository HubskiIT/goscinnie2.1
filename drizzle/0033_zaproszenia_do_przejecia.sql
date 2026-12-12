-- Dziennik zaproszeń do przejęcia profilu.
--
-- PO CO. Migracja 0032 rozdzieliła przejęcie profilu od członkostwa
-- moderatora, więc wiadomo już, które wpisy czekają na odbiór przez firmę.
-- Zaproszenie do odbioru trzeba jednak wysłać, a wysyłka bez dziennika
-- kończy się dwoma mailami do tej samej sali albo odwrotnie: niepewnością,
-- czy ktoś już pisał, i w rezultacie niewysłaniem niczego.
--
-- Dziennik odpowiada na trzy pytania, których nie da się odtworzyć skądkolwiek
-- indziej: do kogo poszło, kiedy i z jakim tematem. Ostatnie z nich jest
-- potrzebne, bo szablon w repozytorium będzie się zmieniał, a odbiorca
-- zacytuje w odpowiedzi to, co dostał.
--
-- REZERWACJA, NIE ZAPIS PO FAKCIE. Wiersz powstaje PRZED wysłaniem maila,
-- z pustym `wyslano_o`. Dopiero udana wysyłka wpisuje datę, a nieudana wpisuje
-- powód do `blad`. Taka kolejność jest tu jedyną, która działa:
--
--   zapis po wysyłce  awaria między wysłaniem a zapisem zostawia mail bez
--                     śladu, więc następne kliknięcie wysyła drugi raz,
--   rezerwacja        awaria zostawia ślad bez maila, co widać w panelu
--                     i co wolno ponowić.
--
-- Rezerwacji pilnuje indeks unikalny, nie warunek w kodzie: dwa równoległe
-- żądania (podwójne kliknięcie, odświeżenie w trakcie) sprawdziłyby warunek
-- oba, zanim którekolwiek zapisze. Baza rozstrzyga to raz.
--
-- DLACZEGO INDEKS JEST CZĘŚCIOWY. Zaproszenia mogą się powtarzać:
-- przypomnienie do sali, która nie odpowiedziała, jest zamierzone. Blokujemy
-- więc wyłącznie drugą rezerwację w locie, czyli wiersz bez daty i bez błędu.
-- Odstępu między zaproszeniami i górnej liczby na firmę pilnuje
-- `lib/serwis.ts` razem z zapytaniem, bo to polityka do strojenia,
-- a nie niezmiennik bazy. Indeksu unikalnego po oknie czasowym Postgres
-- i tak nie wyraża.
--
-- ZASADA 5. Nic się tu nie usuwa. Wiersz nieudanej próby zostaje razem
-- z powodem, bo to jedyna odpowiedź na pytanie, dlaczego dana sala nigdy
-- nie dostała zaproszenia.

CREATE TABLE "zaproszenia_do_przejecia" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  -- Adres w chwili wysyłki, przepisany, a nie czytany z `pozyskania`.
  -- Pozyskanie bywa poprawiane, a dziennik ma mówić, gdzie mail poszedł.
  "email" text NOT NULL,
  "temat" text NOT NULL,
  -- Czy to kolejna wiadomość w tej sprawie. Rozstrzyga o pierwszym akapicie
  -- maila: przypomnienie, które wita tak samo jak pierwszy list, czyta się
  -- jak pomyłkę systemu.
  "przypomnienie" boolean NOT NULL DEFAULT false,
  "wyslal_user_id" uuid NOT NULL REFERENCES "users"("id"),
  -- Puste znaczy „zarezerwowane, jeszcze nie wysłane”.
  "wyslano_o" timestamp with time zone,
  -- Puste znaczy „bez błędu”. Wypełnione zwalnia rezerwację do ponowienia.
  "blad" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,

  CONSTRAINT "zaproszenia_email_niepusty" CHECK (length(btrim("email")) > 0),
  CONSTRAINT "zaproszenia_temat_niepusty" CHECK (length(btrim("temat")) > 0),
  -- Wiersz nie może być jednocześnie wysłany i nieudany. Bez tego warunku
  -- „ile zaproszeń doszło” zależałoby od tego, którą kolumnę ktoś przeczyta.
  CONSTRAINT "zaproszenia_wyslane_albo_nieudane"
    CHECK ("wyslano_o" IS NULL OR "blad" IS NULL)
);--> statement-breakpoint

-- Jedna rezerwacja w locie na firmę. Patrz komentarz wyżej.
CREATE UNIQUE INDEX "zaproszenia_rezerwacja_uniq"
  ON "zaproszenia_do_przejecia" ("company_id")
  WHERE "wyslano_o" IS NULL AND "blad" IS NULL;--> statement-breakpoint

-- Pod dwa pytania zadawane przy każdym otwarciu panelu: kiedy ostatnio
-- pisaliśmy do tej firmy i ile razy w sumie. Oba liczone po wysłanych.
CREATE INDEX "zaproszenia_firma_wyslano_idx"
  ON "zaproszenia_do_przejecia" ("company_id", "wyslano_o" DESC)
  WHERE "wyslano_o" IS NOT NULL;--> statement-breakpoint

ALTER TABLE "zaproszenia_do_przejecia" ENABLE ROW LEVEL SECURITY;
