-- Dwie kolumny, obie bez wartości domyślnej i bez wpływu na istniejące wiersze.
--
-- events.withdrawn_at: lokal wycofuje zapowiedź. Wiersz zostaje (zasada 5),
-- znika tylko z publicznych list i z panelu firmy.
--
-- zaproszenia_do_przejecia.zgoda: skąd i kiedy mamy zgodę na maila. Art. 398
-- Prawa komunikacji elektronicznej wymaga jej przed informacją handlową,
-- a nadawca ma umieć ją wykazać. Puste tylko w wierszach sprzed tej migracji.

ALTER TABLE "events" ADD COLUMN "withdrawn_at" timestamp with time zone;--> statement-breakpoint

ALTER TABLE "zaproszenia_do_przejecia" ADD COLUMN "zgoda" text;
