-- Wyposażenie techniczne sali.
--
-- PO CO. Migracja 0025 dała salom metraż i pojemność w ustawieniach, więc
-- organizator konferencji może już znaleźć salę na sześćdziesiąt osób
-- w układzie teatralnym. Dalej pyta o rzeczy, których nadal nie ma w bazie:
-- czy jest rzutnik, czy jest wi-fi dla gości, czy da się zaciemnić salę
-- i czy jest światło dzienne. Bez nich odpowiedź brzmi „zadzwoń i zapytaj”,
-- czyli tak, jakby serwisu nie było.
--
-- To jest najbardziej niedoceniony segment w katalogu: konferencje odbywają
-- się w tygodniu, czyli wtedy, gdy sale i tak stoją puste, a klient wraca
-- co kwartał.
--
-- DLACZEGO KOLUMNY, A NIE TABELA POZYCJI. To samo uzasadnienie co
-- w `venue_details`: lista jest zamknięta i zatwierdzona, a nie dowolna.
-- Tabela pozycji kupuje swobodę, której tu nie potrzebujemy, i płaci za nią
-- filtrami, których nie da się zaindeksować bez osobnej pracy. Wyposażenie
-- wpisywane własnymi słowami („nagłośnienie Bose”) nie jest kryterium
-- wyszukiwania, tylko zdaniem do opisu sali.
--
-- WSZYSTKO NULLOWALNE, bo puste pole znaczy „nie odpowiedziano”, a nie
-- „nie ma”. Przy filtrach rozstrzyga o tym samo rozróżnienie co przy
-- udogodnieniach: sala bez odpowiedzi nie wypada z wyników, tylko schodzi
-- pod nie.

ALTER TABLE "venue_spaces"
  ADD COLUMN "rzutnik" boolean,
  ADD COLUMN "ekran" boolean,
  ADD COLUMN "naglosnienie" boolean,
  ADD COLUMN "mikrofon_bezprzewodowy" boolean,
  ADD COLUMN "flipchart" boolean,
  ADD COLUMN "wifi" boolean,
  ADD COLUMN "zaciemnienie" boolean,
  ADD COLUMN "oswietlenie_sceniczne" boolean;--> statement-breakpoint

-- Indeksy wyłącznie pod filtry zatwierdzone do katalogu: rzutnik i wi-fi.
-- Reszta odpowiedzi jest do czytania na profilu i indeks by się przy nich
-- tylko utrzymywał, tak samo jak przy `venue_details`.
CREATE INDEX "venue_spaces_rzutnik_idx"
  ON "venue_spaces" ("rzutnik")
  WHERE "archived_at" IS NULL AND "rzutnik" IS TRUE;--> statement-breakpoint

CREATE INDEX "venue_spaces_wifi_idx"
  ON "venue_spaces" ("wifi")
  WHERE "archived_at" IS NULL AND "wifi" IS TRUE;
