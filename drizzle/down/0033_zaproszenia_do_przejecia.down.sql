-- Cofnięcie migracji 0033 (dziennik zaproszeń do przejęcia profilu).
--
-- DANE NIE WRACAJĄ. Razem z tabelą przepada odpowiedź na pytanie, do kogo
-- i kiedy wysłaliśmy zaproszenie. Nie da się jej odtworzyć z niczego innego:
-- `companies.przejety_o` mówi tylko o tych, którzy profil odebrali, a o tych,
-- którzy dostali list i nie odpowiedzieli, nie wie nic.
--
-- Przed cofnięciem na bazie z prawdziwymi wysyłkami warto wyeksportować tę
-- tabelę, bo po cofnięciu kolejna tura zaproszeń pójdzie do wszystkich
-- od nowa, łącznie z tymi, którzy już raz odmówili.
--
-- Indeksy i ograniczenia znikają razem z tabelą, więc nie ma ich tu osobno.

DROP TABLE "zaproszenia_do_przejecia";
