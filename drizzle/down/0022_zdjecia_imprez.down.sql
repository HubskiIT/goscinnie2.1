-- Cofnięcie 0022 (zdjęcia imprez).
--
-- Co się traci: wiedzę, które zdjęcie należy do imprezy, i adresy źródłowe
-- plakatów. Zdjęcia imprez są przed cofnięciem archiwizowane: bez kolumny
-- wróciłyby na profil lokalu i zderzyły się z jego pozycjami.

UPDATE "company_photos" SET "archived_at" = now() WHERE "event_id" is not null AND "archived_at" is null;--> statement-breakpoint
DROP INDEX IF EXISTS "company_photos_event_position_uniq";--> statement-breakpoint
DROP INDEX IF EXISTS "company_photos_company_position_uniq";--> statement-breakpoint
CREATE UNIQUE INDEX "company_photos_company_position_uniq" ON "company_photos" USING btree ("company_id","position") WHERE "archived_at" is null;--> statement-breakpoint
ALTER TABLE "company_photos" DROP COLUMN IF EXISTS "event_id";--> statement-breakpoint
ALTER TABLE "pozyskania" DROP COLUMN IF EXISTS "impreza_zdjecia";
