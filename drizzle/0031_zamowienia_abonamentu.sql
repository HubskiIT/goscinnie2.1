-- Zamówienia abonamentu: firma mówi „chcę zapłacić”, a my to zapisujemy.
--
-- PO CO. Do dziś formularz na /cennik sprawdzał dane Zodem i zwracał „serwis
-- jest w budowie”. Nic nie trafiało do bazy i nikt nie dostawał maila, więc
-- firma, która chciała kupić abonament, odbijała się od atrapy, a my nawet
-- nie wiedzieliśmy, że przyszła. Katalog jest w tym czasie otwarty dla Google
-- i przyjmuje ruch: w pierwszym tygodniu grudnia 2026 strony imprez miały
-- 5 540 wyświetleń. Cała wartość tego ruchu kończyła się na tym ekranie.
--
-- CO TO NIE JEST. To nie jest subskrypcja. `subscriptions` mówi, że firma ma
-- opłacony abonament i od kiedy do kiedy. Wiersz tutaj mówi tylko, że ktoś
-- wypełnił formularz. Jedno nie przechodzi w drugie automatycznie i nie ma
-- tu klucza obcego, który by to sugerował: abonament włącza się po wpływie
-- pieniędzy, ręcznie.
--
-- Gdyby te dwie rzeczy dzieliły tabelę, każde pytanie „czy ta firma ma
-- abonament” musiałoby odróżniać opłacone od zamówionych, a pomyłka w tym
-- miejscu daje darmowy dostęp do treści za abonamentem, czyli kasuje model
-- przychodowy. Osobna tabela sprawia, że ta pomyłka nie ma jak powstać.
--
-- DLACZEGO `text` Z `CHECK`, A NIE TYPY WYLICZENIOWE. Klasa, plan i okres
-- pochodzą z `content/cennik.ts`, czyli ze słownika, który zmienia się razem
-- z ofertą. Dopisanie wartości do typu wyliczeniowego w Postgresie jest tanie,
-- ale jej wycofanie wymaga odtworzenia typu razem z kolumnami. W tej bazie
-- taki rozjazd już jest: typ `plan_code` ma wartości ('start', 'pro'),
-- a `Plan` w cenniku ('start', 'pelny', 'wyrozniony'). Dwa źródła prawdy
-- o tym samym rozeszły się po cichu, bo nic nie pyta obu naraz.

CREATE TABLE "subscription_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,

  -- Firma, jeśli zamawiała zalogowana. Formularz na /cennik jest publiczny
  -- i taki ma zostać: firma, która pierwszy raz trafia na cennik, ma móc
  -- powiedzieć „chcę”, zanim założy konto. Dowiązanie robi się przy obsłudze.
  "company_id" uuid,

  "klasa" text NOT NULL,
  "plan" text NOT NULL,
  "okres" text NOT NULL,

  -- Kwota netto w groszach, ZAMROŻONA w chwili złożenia zamówienia.
  --
  -- Nie wyliczana przy odczycie z `content/cennik.ts`, bo wtedy każda zmiana
  -- cennika przepisywałaby wstecz kwoty w zamówieniach złożonych przed nią,
  -- a zamówienie ma mówić, na co ktoś się wtedy zgodził.
  --
  -- W groszach i jako `integer`, tak jak `payment_intents.amount`: jedna
  -- konwencja na kwoty w całej bazie.
  "amount_net_grosze" integer NOT NULL,

  -- Dane do faktury, przepisane z formularza. Celowo jako tekst, bez prób
  -- rozbijania adresu na pola: to jest to, co człowiek wpisał, a przy
  -- wystawianiu faktury liczy się dokładnie to.
  "nazwa" text NOT NULL,
  "nip" text NOT NULL,
  "ulica" text NOT NULL,
  "kod_miasto" text NOT NULL,
  "email" text NOT NULL,

  "status" text DEFAULT 'nowe' NOT NULL,

  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_company_id_companies_id_fk"
  FOREIGN KEY ("company_id") REFERENCES "companies"("id");--> statement-breakpoint

ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_klasa_z_cennika"
  CHECK ("klasa" IN ('A', 'B', 'C'));--> statement-breakpoint

ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_plan_z_cennika"
  CHECK ("plan" IN ('start', 'pelny', 'wyrozniony'));--> statement-breakpoint

ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_okres_z_cennika"
  CHECK ("okres" IN ('miesiac', 'pol_roku', 'rok'));--> statement-breakpoint

-- Zamówienie na zero złotych znaczyłoby, że cennik zwrócił brak ceny, a kod
-- zapisał to jako darmowy abonament. Lepiej, żeby odmówiła baza.
ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_kwota_dodatnia"
  CHECK ("amount_net_grosze" > 0);--> statement-breakpoint

-- Cykl życia zamówienia:
--
--   nowe      przyszło, nikt tego nie tknął
--   kontakt   odezwaliśmy się, czekamy na decyzję
--   oplacone  pieniądze są, abonament włączony ręcznie
--   odpadlo   nie doszło do umowy
--
-- `odpadlo` jest stanem, a nie usunięciem wiersza: zasada 5 z CLAUDE.md,
-- a przy okazji to najcenniejszy stan ze wszystkich, bo lista zamówień,
-- które się nie zamknęły, mówi o cenniku więcej niż lista tych udanych.
ALTER TABLE "subscription_orders"
  ADD CONSTRAINT "subscription_orders_status_znany"
  CHECK ("status" IN ('nowe', 'kontakt', 'oplacone', 'odpadlo'));--> statement-breakpoint

-- Pod jedyne zapytanie, jakie ta tabela obsłuży w panelu: „co czeka, od
-- najnowszego”. Najnowsze, nie najstarsze, bo zamówienie starzeje się inaczej
-- niż wpis w kolejce moderacji: po tygodniu przestaje być leadem.
CREATE INDEX "subscription_orders_status_created_at_idx"
  ON "subscription_orders" ("status", "created_at" DESC);--> statement-breakpoint

-- Pod pytanie „czy ta firma już u nas zamawiała”, zadawane przy obsłudze.
-- Częściowy, bo wiersze bez firmy to większość i nie ma po nich czego szukać.
CREATE INDEX "subscription_orders_company_id_idx"
  ON "subscription_orders" ("company_id")
  WHERE "company_id" IS NOT NULL;--> statement-breakpoint

-- RLS, tak jak na każdej tabeli w `public`. Patrz migracja 0020 i test
-- tests/rls.test.ts, który tego pilnuje.
--
-- Tutaj zamek jest szczególnie na miejscu, bo ta tabela trzyma nazwę firmy,
-- NIP, adres i adres e-mail kogoś, kto dopiero chce z nami rozmawiać.
-- Supabase wystawia schemat `public` pod jawnym kluczem `anon`, więc bez RLS
-- lista leadów sprzedażowych razem z danymi do faktury byłaby do odczytania
-- z przeglądarki przez każdego, kto zajrzy w kod strony.
--
-- Aplikacja łączy się jako właściciel tabel i RLS ją omija, więc po stronie
-- zapytań nie trzeba nic dodawać.
ALTER TABLE "subscription_orders" ENABLE ROW LEVEL SECURITY;
