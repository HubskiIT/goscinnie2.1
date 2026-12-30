-- Co stało się z listem do firmy po przyjęciu go przez Resend.
--
-- PO CO. Migracja 0035 zapisuje, że Resend przyjął wiadomość. To jeszcze nie
-- znaczy, że lokal ją dostał: skrzynka może nie istnieć albo odrzucić list.
-- Zapytanie wyglądało wtedy na dostarczone, a klient czekał bez skutku.
--
-- Cztery kolumny na `inquiries`:
--   1. `id_wiadomosci_poczty`: numer nadany przez Resend, po nim webhook
--      rozpoznaje, którego zapytania dotyczy zdarzenie,
--   2. `doreczono_firmie_o`: kiedy serwer poczty lokalu przyjął list,
--   3. `odbito_o`: kiedy serwer poczty lokalu odrzucił list na stałe,
--   4. `powod_odbicia`: co odpowiedział.
--
-- Odbicie stoi obok `blad_powiadomienia`, a nie w nim. Błąd wysyłki opiekun
-- klienta ponawia codziennie, a list na nieistniejący adres odbije się za
-- każdym razem i psuje reputację naszej domeny.

ALTER TABLE "inquiries"
  ADD COLUMN "id_wiadomosci_poczty" text,
  ADD COLUMN "doreczono_firmie_o" timestamp with time zone,
  ADD COLUMN "odbito_o" timestamp with time zone,
  ADD COLUMN "powod_odbicia" text,
  ADD CONSTRAINT "inquiries_doreczone_albo_odbite"
    CHECK ("doreczono_firmie_o" IS NULL OR "odbito_o" IS NULL);--> statement-breakpoint

CREATE UNIQUE INDEX "inquiries_id_wiadomosci_poczty_idx"
  ON "inquiries" ("id_wiadomosci_poczty")
  WHERE "id_wiadomosci_poczty" IS NOT NULL;
