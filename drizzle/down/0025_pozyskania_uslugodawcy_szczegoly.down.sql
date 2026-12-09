ALTER TABLE "pozyskania"
  DROP CONSTRAINT IF EXISTS "pozyskania_usluga_stawka_tylko_platny",
  DROP CONSTRAINT IF EXISTS "pozyskania_usluga_liczby_dodatnie",
  DROP COLUMN IF EXISTS "w_cenie",
  DROP COLUMN IF EXISTS "faktura_vat",
  DROP COLUMN IF EXISTS "material_po_tygodniach",
  DROP COLUMN IF EXISTS "dodatkowa_godzina",
  DROP COLUMN IF EXISTS "godzin_w_pakiecie",
  DROP COLUMN IF EXISTS "stawka_km",
  DROP COLUMN IF EXISTS "dojazd",
  DROP COLUMN IF EXISTS "zasieg_km",
  DROP COLUMN IF EXISTS "cena_od";
