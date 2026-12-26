-- Cofnięcie migracji 0037. Znikają wyłącznie dwie kolumny przez nią dodane.

ALTER TABLE "events" DROP COLUMN "withdrawn_at";--> statement-breakpoint

ALTER TABLE "zaproszenia_do_przejecia" DROP COLUMN "zgoda";
