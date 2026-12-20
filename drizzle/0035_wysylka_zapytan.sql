-- Ślad dostarczenia powiadomienia e-mail o zapytaniu do firmy.
--
-- PO CO. Dotąd `wyslijZapytanieDoFirmy` wołało `Promise.allSettled` w pustym
-- `catch`, więc odmowa z Resend (wyczerpany dzienny limit, błędny adres firmy
-- z pozyskania, awaria sieci) nie zostawiała śladu ani w bazie, ani w logach,
-- a klient widział komunikat „Zapytanie zostało wysłane”.
--
-- Trzy kolumny na `inquiries` odpowiadają wprost:
--   1. `odbiorca_powiadomienia`: na jaki adres próbowaliśmy wysłać,
--   2. `powiadomiono_firme_o`: kiedy Resend przyjął wiadomość do firmy,
--   3. `blad_powiadomienia`: dlaczego ostatnia próba się nie udała.
--
-- Wiersze sprzed migracji mają oba pola puste (`NULL`), a automatyczne
-- ponowienie w opiekunie klienta bierze wyłącznie zapytania z zapisanym
-- błędem (`powiadomiono_firme_o IS NULL AND blad_powiadomienia IS NOT NULL`),
-- żeby nie wysyłać powtórnie historycznych zapytań sprzed migracji.

ALTER TABLE "inquiries"
  ADD COLUMN "odbiorca_powiadomienia" text,
  ADD COLUMN "powiadomiono_firme_o" timestamp with time zone,
  ADD COLUMN "blad_powiadomienia" text,
  ADD CONSTRAINT "inquiries_powiadomienie_wyslane_albo_blad"
    CHECK ("powiadomiono_firme_o" IS NULL OR "blad_powiadomienia" IS NULL);--> statement-breakpoint

CREATE INDEX "inquiries_niepowiadomione_idx"
  ON "inquiries" ("created_at")
  WHERE "blad_powiadomienia" IS NOT NULL;
