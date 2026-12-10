-- Cofnięcie migracji 0031 (zamówienia abonamentu).
--
-- CO SIĘ TRACI. Wszystkie zamówienia abonamentu: kto chciał kupić, jaki plan
-- i za ile. Dane nie wracają i nie ma ich skąd odtworzyć, bo to jedyne
-- miejsce, w którym leżą. Przed cofnięciem na bazie z ruchem zrób zrzut tej
-- tabeli: cofasz rejestr leadów sprzedażowych.
--
-- Pozwolenie na `DROP TABLE` przy zasadzie 5, która zabrania twardego
-- usuwania danych biznesowych: zasada mówi o kodzie aplikacji i o tym, co
-- robi system w normalnej pracy. Cofnięcie migracji jest narzędziem
-- wdrożeniowym, uruchamianym ręcznie, i jedynym sposobem usunięcia tabeli
-- dodanej w przód. Bez tego migracja nie ma cofnięcia, czego zakazuje
-- zasada 2, a CI uruchamia sekwencję w przód, w tył i w przód przy każdym PR.
--
-- CO SIĘ DZIEJE Z FORMULARZEM. Wraca do zachowania sprzed migracji, bo kod,
-- który do tej tabeli pisze, jest cofany razem z nią: walidacja Zodem
-- i komunikat „serwis jest w budowie”.

DROP TABLE IF EXISTS "subscription_orders";
