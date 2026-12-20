-- Cofnięcie migracji 0035 (ślad dostarczenia powiadomienia o zapytaniu).

DROP INDEX IF EXISTS "inquiries_niepowiadomione_idx";--> statement-breakpoint

ALTER TABLE "inquiries"
  DROP CONSTRAINT IF EXISTS "inquiries_powiadomienie_wyslane_albo_blad",
  DROP COLUMN IF EXISTS "blad_powiadomienia",
  DROP COLUMN IF EXISTS "powiadomiono_firme_o",
  DROP COLUMN IF EXISTS "odbiorca_powiadomienia";
