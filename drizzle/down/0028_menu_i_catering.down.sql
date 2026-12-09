-- Cofnięcie migracji 0028 (pakiety menu, diety, catering poza obiektem).
--
-- DANE NIE WRACAJĄ. Pakiety wpisane przez firmy przepadają razem z tabelą,
-- a odpowiedzi o diety i catering razem z kolumnami. Nie da się ich odtworzyć
-- z niczego innego: `companies.price_from` jest jedną liczbą na obiekt
-- i nie wie nic o tym, co w tej cenie jest.

DROP TABLE "venue_menu_packages";--> statement-breakpoint

ALTER TABLE "venue_details"
  DROP CONSTRAINT "venue_details_catering_zasieg_dodatni";--> statement-breakpoint

ALTER TABLE "venue_details"
  DROP COLUMN "menu_wegetarianskie",
  DROP COLUMN "menu_weganskie",
  DROP COLUMN "menu_bezglutenowe",
  DROP COLUMN "menu_dla_dzieci",
  DROP COLUMN "wlasny_tort",
  DROP COLUMN "catering_na_zewnatrz",
  DROP COLUMN "catering_zasieg_km";
