-- Zdjęcia imprez osobno od zdjęć lokalu.
--
-- Po co: plakat imprezy wchodził jako zwykłe zdjęcie firmy, więc katalog
-- lokali pokazywał ogłoszenie sylwestrowe zamiast lokalu. Zdjęcie z wypełnionym
-- `event_id` należy do imprezy i na profil lokalu ani do katalogu nie wchodzi.
--
-- `null` znaczy zdjęcie lokalu, więc istniejące wiersze nie zmieniają znaczenia.
-- Pozycje liczą się osobno dla lokalu i dla każdej imprezy.

ALTER TABLE "company_photos" ADD COLUMN "event_id" uuid REFERENCES "events"("id");--> statement-breakpoint
DROP INDEX "company_photos_company_position_uniq";--> statement-breakpoint
CREATE UNIQUE INDEX "company_photos_company_position_uniq" ON "company_photos" USING btree ("company_id","position") WHERE "archived_at" is null and "event_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "company_photos_event_position_uniq" ON "company_photos" USING btree ("event_id","position") WHERE "archived_at" is null and "event_id" is not null;--> statement-breakpoint
ALTER TABLE "pozyskania" ADD COLUMN "impreza_zdjecia" text[] DEFAULT '{}' NOT NULL;
