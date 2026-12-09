-- Cena początkowa i szczegóły usługi usługodawcy w tabeli `pozyskania`.
--
-- Dotychczas import z ogłoszeń przekazywał `cenaOd: null` i nie wypełniał
-- `service_details` ani `service_included_items`, mimo że oficjalne strony
-- firm podają stawkę startową, zasięg dojazdu, liczbę godzin w pakiecie
-- czy zawartość oferty.

ALTER TABLE "pozyskania"
  ADD COLUMN IF NOT EXISTS "cena_od" integer,
  ADD COLUMN IF NOT EXISTS "zasieg_km" integer,
  ADD COLUMN IF NOT EXISTS "dojazd" "service_travel_cost",
  ADD COLUMN IF NOT EXISTS "stawka_km" integer,
  ADD COLUMN IF NOT EXISTS "godzin_w_pakiecie" integer,
  ADD COLUMN IF NOT EXISTS "dodatkowa_godzina" integer,
  ADD COLUMN IF NOT EXISTS "material_po_tygodniach" integer,
  ADD COLUMN IF NOT EXISTS "faktura_vat" boolean,
  ADD COLUMN IF NOT EXISTS "w_cenie" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint

ALTER TABLE "pozyskania"
  ADD CONSTRAINT "pozyskania_usluga_liczby_dodatnie" CHECK (
    ("cena_od" IS NULL OR "cena_od" > 0)
    AND ("zasieg_km" IS NULL OR "zasieg_km" > 0)
    AND ("stawka_km" IS NULL OR "stawka_km" >= 0)
    AND ("godzin_w_pakiecie" IS NULL OR "godzin_w_pakiecie" > 0)
    AND ("dodatkowa_godzina" IS NULL OR "dodatkowa_godzina" >= 0)
    AND ("material_po_tygodniach" IS NULL OR "material_po_tygodniach" > 0)
  );--> statement-breakpoint

ALTER TABLE "pozyskania"
  ADD CONSTRAINT "pozyskania_usluga_stawka_tylko_platny"
  CHECK ("stawka_km" IS NULL OR "dojazd" = 'platny');
