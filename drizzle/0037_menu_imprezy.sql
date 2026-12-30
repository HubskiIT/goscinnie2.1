-- Menu imprezy: co goście dostaną do jedzenia i picia tego wieczoru.
--
-- Osobna kolumna, a nie dalszy ciąg opisu, bo opis pokazujemy też na
-- kafelkach zapowiedzi i na profilu lokalu. Lista dwudziestu dań
-- w kafelku zasłoniłaby resztę strony.
--
-- Pusta, gdy organizator menu nie podał. Istniejące imprezy zostają bez zmian.
-- Bez indeksu: po menu nikt nie filtruje ani nie sortuje.

ALTER TABLE "events"
  ADD COLUMN "menu" text;
