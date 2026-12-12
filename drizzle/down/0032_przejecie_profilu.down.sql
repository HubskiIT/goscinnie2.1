-- Cofnięcie migracji 0031 (chwila przejęcia profilu).
--
-- Ten sam wyjątek od zasady 5 co przy 0028: cofnięcie wycofuje strukturę,
-- którą ta sama migracja stworzyła, a nie dane biznesowe zebrane obok niej.
--
-- CO ZOSTAJE, A CO ZNIKA. Sam fakt przejęcia nie przepada: zapisuje go
-- `company_claims` ze statusem `approved` i datą rozpatrzenia, a dla firm
-- z kreatora wystarcza brak wiersza w `pozyskania`. Migracja w przód odtworzy
-- z tego tę kolumnę jeszcze raz i wyjdzie ta sama wartość.
--
-- Znika natomiast dokładna chwila przejęcia dla wpisów, które przeszły na
-- właściciela inną drogą niż wniosek, jeśli taka droga kiedyś powstanie.
-- Dopóki jedynymi drogami są kreator i zatwierdzony wniosek, cofnięcie jest
-- bezstratne.

DROP INDEX "companies_nieprzejete_idx";--> statement-breakpoint

ALTER TABLE "companies" DROP COLUMN "przejety_o";
