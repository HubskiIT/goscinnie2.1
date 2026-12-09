-- Cofnięcie migracji 0026 (okazje przyjmowane przez lokal).
--
-- Ten sam wyjątek co przy 0024 i 0025: cofnięcie wycofuje strukturę, którą
-- ta sama migracja stworzyła.
--
-- DANE NIE WRACAJĄ. Deklaracje lokali, w tym świadome „nie przyjmujemy
-- wesel”, przepadają razem z tabelą i nie da się ich odtworzyć z niczego
-- innego: `companies` nie ma o okazjach ani słowa.

DROP TABLE "company_event_types";
