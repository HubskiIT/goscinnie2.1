-- Cofnięcie migracji 0037 (doręczenie i odbicie powiadomienia o zapytaniu).

DROP INDEX IF EXISTS "inquiries_id_wiadomosci_poczty_idx";--> statement-breakpoint

ALTER TABLE "inquiries"
  DROP CONSTRAINT IF EXISTS "inquiries_doreczone_albo_odbite",
  DROP COLUMN IF EXISTS "powod_odbicia",
  DROP COLUMN IF EXISTS "odbito_o",
  DROP COLUMN IF EXISTS "doreczono_firmie_o",
  DROP COLUMN IF EXISTS "id_wiadomosci_poczty";
