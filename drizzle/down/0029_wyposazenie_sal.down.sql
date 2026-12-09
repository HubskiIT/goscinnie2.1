-- Cofnięcie migracji 0027 (wyposażenie techniczne sali).
--
-- Zdejmuje kolumny dodane w tej migracji. DANE NIE WRACAJĄ: odpowiedzi firm
-- o rzutnik, wi-fi i zaciemnienie przepadają razem z kolumnami i nie da się
-- ich odtworzyć z niczego innego.
--
-- Indeksy znikają razem z kolumnami, więc nie ma ich tu osobno.

ALTER TABLE "venue_spaces"
  DROP COLUMN "rzutnik",
  DROP COLUMN "ekran",
  DROP COLUMN "naglosnienie",
  DROP COLUMN "mikrofon_bezprzewodowy",
  DROP COLUMN "flipchart",
  DROP COLUMN "wifi",
  DROP COLUMN "zaciemnienie",
  DROP COLUMN "oswietlenie_sceniczne";
