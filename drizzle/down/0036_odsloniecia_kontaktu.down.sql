-- Cofnięcie migracji 0036: słownik celów wraca do czterech wartości.
--
-- `NOT VALID`, bo w tabeli mogą już stać odsłonięcia. Zwykłe ograniczenie
-- odmówiłoby cofnięcia, a skasowanie wierszy złamałoby zasadę 5. W tej postaci
-- policzone odsłonięcia zostają, a nowych baza już nie przyjmie.

ALTER TABLE "przejscia" DROP CONSTRAINT "przejscia_cel_ze_slownika";--> statement-breakpoint

ALTER TABLE "przejscia" ADD CONSTRAINT "przejscia_cel_ze_slownika"
  CHECK ("cel" IN ('strona', 'telefon', 'mapa', 'impreza')) NOT VALID;
