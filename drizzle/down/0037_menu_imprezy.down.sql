-- Cofnięcie migracji 0037 (menu imprezy).
--
-- Usuwa kolumnę razem z wpisanymi menu. Ponowna migracja w przód odtworzy
-- strukturę, ale treści już nie.

ALTER TABLE "events"
  DROP COLUMN IF EXISTS "menu";
