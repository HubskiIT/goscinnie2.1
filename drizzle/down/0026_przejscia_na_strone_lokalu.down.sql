-- Cofnięcie migracji 0024.
--
-- Tabela powstaje w tej migracji i nic poza nią z niej nie korzysta, więc
-- cofnięcie ją zdejmuje. To jedyny dozwolony tu `DROP`: zasada 5 z CLAUDE.md
-- zabrania usuwania danych biznesowych przez kod aplikacji, a cofnięcie
-- migracji wycofuje strukturę, którą ta sama migracja stworzyła.
--
-- DANE NIE WRACAJĄ. Policzone przejścia przepadają razem z tabelą, a są
-- jedynym zapisem ruchu, którego nie da się odtworzyć z niczego innego:
-- licznik nie trzyma wierszy na kliknięcie, więc nie ma skąd go przeliczyć.
-- Cofnięcie tej migracji na produkcji kasuje dowód, na którym stoi rozmowa
-- o abonamencie.

DROP TABLE "przejscia";
