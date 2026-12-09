-- Cofnięcie migracji 0025 (sale i przestrzenie obiektu).
--
-- Tabela powstaje w tej migracji i nic poza nią z niej nie korzysta, więc
-- cofnięcie ją zdejmuje. To ten sam wyjątek co przy 0024: zasada 5 z CLAUDE.md
-- zabrania usuwania danych biznesowych przez kod aplikacji, a cofnięcie
-- migracji wycofuje strukturę, którą ta sama migracja stworzyła.
--
-- DANE NIE WRACAJĄ. Opisy sal wpisane przez firmy przepadają razem z tabelą
-- i nie da się ich odtworzyć z `companies`: tam jest jedna pojemność na cały
-- obiekt, a tu było ich kilka na kilka sal. Cofnięcie na produkcji po tym,
-- jak firmy zaczną uzupełniać sale, kasuje ich pracę.

DROP TABLE "venue_spaces";
