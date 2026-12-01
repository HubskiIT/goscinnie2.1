-- Cofnięcie 0021. Usuwa tabelę pozyskań i jej typ.
--
-- DANE NIE WRÓCĄ: zebrane pozyskania i prośby o usunięcie znikają razem z tabelą.
-- Firmy i imprezy utworzone z pozyskań zostają w `companies` i `events`,
-- bo klucze obce wskazują stąd tam, a nie odwrotnie.

DROP TABLE IF EXISTS "pozyskania";--> statement-breakpoint
DROP TYPE IF EXISTS "pozyskanie_status";
