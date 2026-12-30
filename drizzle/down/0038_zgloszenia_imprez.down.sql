-- Cofnięcie migracji 0038 (zgłoszenia imprez bez konta).
--
-- Usuwa tabelę razem ze zgłoszeniami. Ponowna migracja w przód odtworzy
-- strukturę, ale zgłoszeń już nie. Opublikowane imprezy zostają w `events`.

DROP TABLE IF EXISTS "zgloszenia_imprez";
