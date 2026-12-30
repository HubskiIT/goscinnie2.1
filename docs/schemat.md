# Model danych

Pełny model z uzasadnieniami. Aktualizowany przy każdej migracji — tak mówi
skill `migracja-bazy` i to jest twardy wymóg, nie zalecenie.

Zasady przekrojowe, obowiązujące każdą tabelę:

- Klucz główny: `uuid`, generowany w bazie przez `gen_random_uuid()`.
- Znaczniki czasu: **zawsze** `timestamptz`. Data kalendarzowa bez godziny
  (data wydarzenia, dzień dostępności) jako `date`. Polska ma zmianę czasu
  i mieszanie tych typów daje błąd raz na pół roku.
- Każda tabela ma `created_at` i `updated_at`.
- **Nic nie znika.** Zamiast `DELETE` jest zmiana `status` albo `archived_at`.
  Usunięcie konta z RODO to anonimizacja (`users.anonymized_at`), nie kaskada.
- Nazwy kolumn w bazie: `snake_case`. Drizzle robi to automatycznie (`casing`).

---

## Obszar: tożsamość

### `users`

Konto człowieka. Jedno konto może być klientem i jednocześnie właścicielem firmy,
dlatego rola nie jest tu jedynym wyznacznikiem uprawnień.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `id` | uuid PK | |
| `email` | text | unikalny, niepusty |
| `name` | text | |
| `phone` | text | null dopóki nie poda |
| `role` | enum `user_role` | `client`, `company_owner`, `moderator` |
| `status` | enum `user_status` | `active`, `suspended`, `anonymized` |
| `anonymized_at` | timestamptz | ustawione = konto wyczyszczone z danych osobowych |

Dodatkowo, wymagane przez better-auth: `email_verified` (boolean, domyślnie
fałsz) i `image`. Potwierdzanie adresu wejdzie razem z wysyłką poczty.

Hasła i sesje **nie są** przechowywane w tej tabeli. Obsługuje je `better-auth`
w tabelach opisanych niżej. Nie piszemy własnego haszowania ani obsługi sesji.

### `sessions`, `accounts`, `verifications`

Tabele better-auth, nazwane po naszemu w liczbie mnogiej. Kolumny narzuca
biblioteka i nie zmieniamy ich nazw.

| Tabela | Po co |
| --- | --- |
| `sessions` | aktywne sesje: `token` unikalny, `expires_at`, adres IP, przeglądarka |
| `accounts` | poświadczenia; przy logowaniu mailem `password` trzyma **skrót argon2id** |
| `verifications` | tokeny jednorazowe: reset hasła, w przyszłości potwierdzenie adresu |

Tożsamość człowieka żyje dalej w `users`. Nie zakładamy drugiej tabeli
użytkowników obok istniejącej: dwie tożsamości tego samego człowieka rozjeżdżają
się prędzej czy później, a rozjazd w tabeli kont kończy się utratą dostępu.

Parametry argon2id (19 MiB pamięci, dwa przebiegi, równoległość 1) siedzą
w `lib/auth/index.ts`. Pamięć jest tam ważniejsza od liczby przebiegów, bo to
ona psuje opłacalność łamania na kartach graficznych.

### `rate_limits`

Licznik prób w oknie czasowym, wspólny dla obu limitów logowania.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `key` | text | **UNIQUE**, np. `logowanie:ip:203.0.113.7`, `logowanie:konto:ktos@...` |
| `count` | integer | liczba prób w bieżącym oknie |
| `window_start` | timestamptz | początek okna, przesuwany przy pierwszej próbie po wygaśnięciu |

Dwa limity, bo chronią przed dwiema różnymi rzeczami. Limit po IP zatrzymuje
kogoś, kto próbuje wielu haseł z jednej maszyny. Limit po koncie zatrzymuje atak
rozproszony na jedno konto, gdzie każde żądanie idzie z innego adresu. Sam limit
po IP tego drugiego nie łapie.

Zliczanie dzieje się jedną instrukcją z `on conflict`, więc równoległe żądania
nie potrafią się nawzajem zgubić. Wierszy nie kasujemy: okno przesuwa się przez
nadpisanie `window_start`, a nie przez zniknięcie wiersza.

---

## Obszar: geografia

### `cities`

Miejscowości ze słownika. Powiat jest kolumną, nie osobną tabelą, bo do niczego
poza wyświetleniem i grupowaniem go nie potrzebujemy.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `id` | uuid PK | |
| `name` | text | np. „Żyrardów” |
| `slug` | text | unikalny, np. `zyrardow` |
| `powiat` | text | **kluczowe dla reguły „co kto widzi”** |
| `wojewodztwo` | text | |
| `point` | geography(Point,4326) | środek miejscowości |

Powiat jest tu, bo anonim i firma bez abonamentu widzą lokalizację zlecenia
**wyłącznie** z dokładnością do powiatu. To pole robi robotę biznesową.

Indeksy: GiST na `point`, GIN `pg_trgm` na `name` pod podpowiedzi w wyszukiwarce.

---

## Obszar: katalog

### `categories`

Rodzaj usługodawcy: sala, catering, fotograf, DJ, dekoracje, tort, transport.
Osobna tabela, bo do kategorii przypięta jest **cena planu** — nie ma jednego
cennika dla sali weselnej i dla DJ-a.

### `event_types`

Rodzaj okazji: wesele, komunia, chrzciny, urodziny, osiemnastka, stypa, event
firmowy, plener. Tabela, nie enum, bo decyzja 001 czyni z tego pierwszorzędny
wymiar produktu, a lista będzie rosła bez migracji schematu.

### `companies`

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `id` | uuid PK | |
| `owner_user_id` | uuid FK → users | |
| `name` | text | |
| `slug` | text | unikalny |
| `city_id` | uuid FK → cities | |
| `point` | geography(Point,4326) | dokładna lokalizacja firmy, jawna |
| `description` | text | |
| `price_from` | integer | grosze; **wymagane do publikacji** |
| `capacity_min` / `capacity_max` | integer | null dla usług bez pojemności |
| `status` | enum `company_status` | `draft`, `active`, `visitcard`, `suspended` |
| `przejety_o` | timestamptz | null znaczy: nikt z firmy jeszcze nie odebrał profilu |

`visitcard` to stan po wygaśnięciu abonamentu: profil zostaje widoczny, ale
schodzi do wizytówki. Firma nie znika z katalogu — zgodnie z zakazem usuwania.

`price_from` jest `NOT NULL` dla statusu `active`, bo `docs/tokeny.md` zasada 2
mówi wprost: karta lokalu bez ceny nie przechodzi moderacji.

**`przejety_o` (migracja 0032) jest jedynym rozstrzygnięciem o tym, czy za
profilem stoi człowiek z firmy.** Nie `status` i nie obecność wiersza
w `company_members`. Powód jest konkretny: publikacja pozyskania zakłada firmę
od razu jako `active`, z darmowym abonamentem i z moderatorem w członkostwie,
więc oba tamte sygnały mówiły „przejęty” o wpisie, którego nikt z firmy nie
widział. Przez to zapytania klientów o takie wpisy szły na konto techniczne
moderacji, a wezwanie do przejęcia profilu nie pokazywało się na żadnej
z dwustu kilkudziesięciu stron z pozyskań. Kolumnę ustawia kreator firmy
(właściciel zakłada profil sam) i zatwierdzony wniosek o przejęcie.

Indeksy wymagane: GiST na `point` (bez niego wyszukiwanie po promieniu zabije
bazę), `companies(city_id, status)` pod strony kategoria plus miasto, GIN
`pg_trgm` na `name`.

### `company_members`

Kto pracuje w której firmie. Osobna tabela, a nie kolumna w `users`, bo jeden
człowiek bywa w dwóch firmach: prowadzi salę i dorabia jako fotograf. Przy
kolumnie w `users` taki przypadek wymagałby drugiego konta, czyli drugiego hasła
i drugiej skrzynki na ten sam adres.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `company_id` | uuid FK → companies | |
| `user_id` | uuid FK → users | |
| `role` | enum `company_member_role` | `owner`, `member` |

Indeksy: unikalny `(company_id, user_id)` oraz `(user_id)` pod pytanie „do jakich
firm należy ten człowiek”, zadawane przy każdym żądaniu z sesją firmową.

`companies.owner_user_id` zostaje jako właściciel rozliczeniowy, ale **o dostępie
rozstrzyga ta tabela**, nie tamta kolumna i nie `users.role`.

#### Wybór firmy, gdy człowiek należy do kilku

Przełącznika firm w panelu jeszcze nie ma, więc `lib/auth/firma.ts` wybiera
za użytkownika, w tej kolejności: firma z aktywnym abonamentem, firma, w której
jest właścicielem, najstarsze członkostwo, identyfikator jako remis.

Pierwszy punkt nie jest kosmetyką. Bez niego człowiek zapisany dawniej do firmy
kolegi dostawał zajawkę zamiast pełnego opisu, mimo że jego druga firma ma
opłacony abonament. Płacił i nie widział, za co.

### `company_categories`

Tabela łącząca, klucz złożony `(company_id, category_id)`. Indeks
`(category_id, company_id)` pod listing kategorii — kolejność kolumn ma znaczenie.

Kolumna `archived_at`: zdjęcie kategorii z firmy ustawia tę datę, nie usuwa
wiersza. Przypisanie do kategorii jest daną biznesową, bo decyduje, gdzie firma
pojawia się w katalogu, więc obejmuje je zasada 5. Ponowne dodanie tej samej
kategorii zeruje datę (`on conflict do update`), a nie wstawia drugiego wiersza.

Podmiana zestawu kategorii dzieje się w jednej transakcji: najpierw archiwizacja
wszystkich, potem przywrócenie wybranych. Poza transakcją firma na moment
zniknęłaby z katalogu albo została w dwóch kategoriach naraz, a jedno i drugie
widać od razu w wyszukiwarce.

### `company_claims`

Wnioski o przejęcie profilu firmy.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `company_id` | uuid FK → companies | |
| `user_id` | uuid FK → users | |
| `status` | enum `claim_status` | `pending`, `approved`, `rejected` |
| `uzasadnienie` | text | czyta to człowiek przed decyzją |
| `rozpatrzono_o` | timestamptz | |

**Brak indeksu unikalnego na `(company_id, user_id)` jest zamierzony.** Dwa
zgłoszenia do tej samej firmy od różnych osób mają się zapisać, bo to sygnał
do sprawdzenia, a nie błąd. Odrzucony wnioskodawca też ma móc spróbować
ponownie, gdy dośle dowody.

Zgłoszenie **nie daje żadnego dostępu**. Dopiero zatwierdzenie przez
`scripts/przejecia.ts` zakłada członkostwo i wyprowadza firmę ze stanu `draft`,
wszystko w jednej transakcji. Do czasu weryfikacji po numerze NIP ręczne
zatwierdzanie jest jedyną rzeczą, która stoi między konkurencją zza rogu
a cudzym profilem.

### `availability`

`(company_id, date, status)`, unikalny indeks na `(company_id, date)`.
`date`, nie `timestamptz`: dostępność to dzień kalendarzowy.

---

## Obszar: abonament

### `plans`

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `category_id` | uuid FK → categories | cena zależy od kategorii |
| `code` | enum `plan_code` | `start`, `pro` |
| `price_annual` | integer | grosze, rocznie |
| `bids_limit` | integer | null = bez limitu (`pro`) |

`bids_limit` w planie `start` jest źródłem kodu **429**. Piętnaście ofert
w okresie rozliczeniowym, szesnasta dostaje 429 i ekran podniesienia planu.

### `subscriptions`

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `company_id` | uuid FK → companies | |
| `plan_id` | uuid FK → plans | |
| `status` | enum `subscription_status` | `active`, `expired`, `cancelled` |
| `starts_at` / `expires_at` | timestamptz | |

Abonament uznajemy za aktywny, gdy `status = 'active'` **i** `expires_at > now()`.
Oba warunki, zawsze.

Porównanie daty dzieje się **przy każdym żądaniu**, w `maAktywnyAbonament`,
a nie w zadaniu cyklicznym przestawiającym status. To jest świadoma decyzja:
zadanie cykliczne, które nie zadziała, zostawia firmę z dostępem, za który nie
płaci, i nikt się o tym nie dowie, dopóki ktoś nie porówna tabel ręcznie.
Porównanie daty przy żądaniu nie ma jak nie zadziałać.

`now()` liczy baza, nie Node, żeby moment wygaśnięcia nie zależał od tego,
który proces obsłużył żądanie.

Stan abonamentu jest celowo **oddzielony od płatności**. Warstwa uprawnień pyta
wyłącznie „aktywny czy nie”. Skąd ten stan się wziął, czy z przelewu, z okresu
próbnego, czy z ręcznego wpisu przez `scripts/abonament.ts`, jest jej obojętne.
Dzięki temu reguła „co kto widzi” nie czeka na operatora płatności.

### `payment_events`

Idempotencja webhooków. Sedno: `provider_event_id` ma **ograniczenie unikalności**.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `provider_event_id` | text | **UNIQUE**, identyfikator od operatora |
| `payload` | jsonb | surowe zdarzenie, do wglądu przy sporze |
| `processed_at` | timestamptz | |

Cała obsługa w jednej transakcji. Duplikat kończy się bez efektu i zwraca 200.
Trzy dostarczenia tego samego zdarzenia nie mogą dać trzech lat abonamentu.

---

## Obszar: giełda zleceń

To jest obszar, w którym mieszka cała wartość abonamentu. Każda kolumna tutaj
ma przypisany wiersz w tabeli widoczności w `docs/uprawnienia.md`.

### `requests`

| Kolumna | Typ | Widoczność |
| --- | --- | --- |
| `id` | uuid PK | |
| `author_user_id` | uuid FK → users | tylko autor |
| `event_type_id` | uuid FK → event_types | **wszyscy** |
| `event_date` | date | **wszyscy** |
| `guests` | integer | **wszyscy** |
| `city_id` | uuid FK → cities | dokładna: autor. Powiat: reszta |
| `point` | geography(Point,4326) | dokładna: autor. Promień: abonent |
| `description` | text | nie: anonim. 120 znaków: firma bez. Cały: abonent |
| `budget_min` / `budget_max` | integer | grosze; **tylko abonent i autor** |
| `status` | enum `request_status` | `open`, `closed`, `expired`, `archived` |
| `expires_at` | timestamptz | |

Liczby ofert **nie ma w tej tabeli jako kolumny licznika**. Jest wyliczana
zapytaniem i zwracana wyłącznie autorowi. Gdyby stała się kolumną, wyciekłaby
pierwszym `select *`.

### `bids`

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `request_id` | uuid FK → requests | |
| `company_id` | uuid FK → companies | |
| `price` | integer | grosze |
| `message` | text | |
| `status` | enum `bid_status` | `sent`, `shortlisted`, `rejected`, `withdrawn` |

**Unikalny indeks `(request_id, company_id)`** — jedna firma, jedna oferta.
To ograniczenie w bazie jest źródłem kodu **409**. Nie sprawdzamy tego tylko
w kodzie aplikacji, bo dwa równoległe żądania przejdą taki warunek.

Wycofanie oferty to `status = 'withdrawn'`, nie usunięcie wiersza. Możliwe do
momentu, w którym klient doda ofertę do krótkiej listy: potem klient podjął już
decyzję i zaczął rozmowę, a znikająca oferta zostawiłaby go z rozmową bez treści.

Indeks `bids(company_id, created_at)` obsługuje liczenie ofert firmy w bieżącym
okresie abonamentowym. **Licznik wyliczamy z wierszy przy każdym żądaniu,
nie trzymamy go w kolumnie.** Kolumna `bids_used` rozjechałaby się
z rzeczywistością przy pierwszym wycofaniu oferty albo przerwanej transakcji.
Wiersze są prawdą, licznik byłby jej kopią.

Okres liczy się od `subscriptions.starts_at`, nie od stycznia. Odnowienie
abonamentu zeruje licznik, bo firma kupiła nowy okres. Oferty wycofane nie liczą
się do limitu: firma, która się rozmyśliła, nie powinna płacić za to miejscem
w planie.

Sprawdzenie limitu i zapis oferty dzieją się w jednej transakcji, z blokadą
wiersza subskrypcji (`select ... for update`). Bez niej dwie oferty złożone
w tej samej sekundzie przy stanie 14 z 15 obie przeszłyby sprawdzenie i obie
by się zapisały. To ta sama klasa błędu co przy idempotencji webhooków.

Maksymalnie **dziesięć** ofert na jedno zlecenie. Limit jest po stronie klienta,
nie firmy: tyle człowiek jest w stanie porównać.

### `shortlist`

Wpis powstaje, gdy **klient** doda ofertę do krótkiej listy. Dopiero istnienie
tego wiersza odsłania firmie dane kontaktowe klienta. Jest to działanie klienta,
nigdy firmy — i dlatego to osobna tabela, a nie flaga na `bids`, którą łatwo
ustawić niechcący w akcji po stronie firmy.

### `messages`

Rozmowa klient–firma w obrębie zlecenia. Kolumna `body` trzyma treść oryginalną,
`body_masked` treść z zamaskowanymi numerami telefonu, adresami e-mail i linkami.
Przed `shortlist` firma dostaje `body_masked`.

Maskujemy, nie blokujemy: wiadomość dochodzi, tylko bez danych kontaktowych,
z komunikatem wyjaśniającym dlaczego.

---

## Obszar: pozyskania

`pozyskania` trzyma lokale i firmy znalezione w publicznych ogłoszeniach
(np. Sylwester w lokalu). Moderator dodaje je i publikuje od razu jako gotową
ofertę, a zdjęcia ze strony lokalu są kopiowane do naszego magazynu i trafiają
na profil. Kontakt z firmą prowadzi się poza serwisem. Migracja 0021.

Osobna tabela, bo pozyskanie pamięta to, czego nie ma w `companies`: źródło
danych i adresy zdjęć w źródle. Firma i impreza powstają przez
`utworzOgloszenieModeratora` i `utworzImprezeModeratora`, a zdjęcia przez
`dodajZdjecieModeratora`, więc reguły katalogu obowiązują bez kopii.

| Kolumna | Typ | Uwagi |
| --- | --- | --- |
| `status` | enum `pozyskanie_status` | `nowe`, `opublikowane`, `wstrzymane` |
| `zrodlo_url` | text, unikalny | ogłoszenie, z którego pochodzą dane; drugi import tego samego nie wchodzi |
| `kategoria`, `okazja` | text | slugi z `categories` i `event_types`, sprawdzane przy zapisie |
| `zdjecia` | text[] | adresy zdjęć na stronie lokalu, tylko https, najwyżej `MAKS_ZDJEC` |
| `impreza_zdjecia` | text[] | adresy plakatów; kopiowane do `company_photos` z `event_id` imprezy, więc widać je tylko przy imprezie (migracja 0022) |
| `zdjecia_w_katalogu` | integer, domyślnie 0 | ile z nich udało się skopiować na profil |
| `opublikowano_o` | timestamptz | kiedy wpis trafił do katalogu |
| `company_id`, `event_id` | uuid | co powstało przy publikacji; ponowienie dokańcza zamiast dublować |

Publikacja zakłada firmę `active` z darmowym abonamentem (decyzja 010) i odmawia,
gdy kategoria nie ma planu `start`, bo bez abonamentu firma byłaby niewidoczna.
Do opisu firmy trafia adres, telefon i strona z ogłoszenia oraz dopisek o źródle.

Zdjęcia przechodzą tę samą obróbkę co wysłane ręcznie (`przygotujZdjecie`:
typ, rozmiar, wymiary, WebP bez metadanych). Adres, którego nie da się pobrać
albo który nie jest zdjęciem, jest pomijany i wypisany moderatorowi; reszta
wpisu publikuje się normalnie.

## Obszar: wyżywienie

### `zgloszenia_imprez`

Imprezy przysłane formularzem `/zglos-impreze` bez zakładania konta (migracja
0038). Zgłaszający podaje lokal własnymi słowami, a firmę z katalogu wskazuje
moderator przy publikacji, dlatego to nie są wiersze w `events`. `status`
przechodzi z `nowe` w `opublikowane` albo `odrzucone`, nic nie jest usuwane.
`email` i `telefon` widzi tylko moderator. Trzy kolumny `plakat_*` są wypełnione
razem albo wcale, pilnuje tego ograniczenie w bazie. Po publikacji `event_id`
wskazuje powstałą imprezę, a zgłaszający dostaje mail z linkiem.

### `events.menu`

Menu jednej imprezy zwykłym tekstem (migracja 0037), `null` gdy organizator go
nie podał. Układ opisuje `lib/menu-imprezy.ts`: pusta linia rozdziela części,
pierwsza linia części to jej nazwa. Osobno od opisu, bo opis pokazujemy też na
kafelkach i profilu lokalu. To nie jest pakiet menu lokalu: tamten ma cenę od
osoby i dotyczy przyjęć, a ten jednego wieczoru w cenie biletu.

### `venue_menu_packages`

Pakiety menu lokalu: `nazwa`, `cena_od_osoby` (w groszach, wymagana),
`min_osob`, `sklad`, `event_type_id` (puste znaczy „na każdą okazję”),
`pozycja`, `archived_at`.

**Po co.** `companies.price_from` jest jedną liczbą na cały obiekt, a wesele
kosztuje tam 420 zł od osoby, stypa 90 zł, a przerwa kawowa 35 zł. Migracja
0026 dała cenę przy okazji, ale nie mówi, co w tej cenie jest. Pakiet to jest
ta odpowiedź.

**Tabela, a nie kolumny**, bo pakietów jest kilka i będzie ich przybywać,
a to jest lista pokazywana jako lista. Tym różni się od wyposażenia sali,
które jest zamkniętym zestawem pytań tak lub nie.

### Diety i catering w `venue_details`

Doszły w migracji 0028: `menu_wegetarianskie`, `menu_weganskie`,
`menu_bezglutenowe`, `menu_dla_dzieci`, `wlasny_tort`, `catering_na_zewnatrz`,
`catering_zasieg_km`.

Przy obiekcie, a nie przy pakiecie, bo kuchnia albo umie zrobić danie
wegańskie, albo nie umie, i nie zmienia się to między pakietem srebrnym
a złotym.

**`catering_na_zewnatrz` to flaga, nie druga firma.** `companies.kind` jest
enumem venue albo service, a `czyRodzajLokalu` rozstrzyga przynależność po
samym slugu kategorii, zakładając, że zbiory są rozłączne. Hotel, który
obsługuje imprezy u klienta, nie ma dziś jak pojawić się w katalogu
usługodawców. Flaga jest tańsza niż łamanie tej dychotomii, która siedzi
w kreatorze, w moderacji i w cenniku. Przebudowa `kind` na dwie niezależne
flagi zostaje do osobnego zadania.

## Obszar: okazje lokalu

### `company_event_types`

Okazje, które lokal przyjmuje, z ceną od osoby dla każdej. Klucz główny
`(company_id, event_type_id)`, plus `cena_od` i `archived_at`.

**Problem.** Tabela `event_types` istniała od początku, a powiązania lokalu
z okazją nie było wcale. Katalog nie miał więc jak odpowiedzieć na pytanie
„czy ten obiekt robi wesela” i odpowiadał na nie zawsze tak samo: pokazywał
każdy lokal w wynikach dla każdej okazji. Z drugiej strony lokal nie miał
gdzie powiedzieć „nie przyjmujemy wesel”, choć chce.

**Cena przy okazji.** `companies.price_from` jest jedną liczbą na cały obiekt,
a wesele kosztuje tam 420 zł od osoby, stypa 90 zł, a wynajem sali na
konferencję 1200 zł za dzień. Kolumna jest nullowalna: lokal, który nie chce
podawać ceny na okazję, zostaje przy cenie obiektu.

**Trzy stany w filtrze.** Tak samo jak przy udogodnieniach: przyjmuje, jawnie
nie przyjmuje, nie powiedział. Trzeci nie wypada z wyników, tylko schodzi pod
nie, bo żaden wpis z pozyskań nie zadeklarował okazji i nie wolno ich przez to
wyciąć z katalogu.

## Obszar: sale obiektu

### `venue_spaces`

Sale i przestrzenie, które obiekt wynajmuje. Jeden wiersz na salę, w kolejności
`pozycja`. Kolumny: `nazwa`, `metraz`, pojemności w pięciu ustawieniach
(`miejsc_przy_stolach`, `miejsc_na_stojaco`, `miejsc_teatralnie`,
`miejsc_szkolnie`, `miejsc_podkowa`), `dzieli_sie_na`, `swiatlo_dzienne`,
`klimatyzacja`, `parkiet`, `scena`, `osobne_wejscie`, `wysokosc_cm`,
`archived_at`.

**Problem, który to rozwiązuje.** Do tej pory jeden wiersz w `companies`
opisywał naraz miejsce i to, co się w nim wynajmuje. Przy sali weselnej to się
zgadza. Przy hotelu nie: sala na 450 osób, sala konferencyjna na 60 i salon na
24 sprowadzały się do jednej liczby 450, a zdanie o podzielności sali leżało
w opisie, czyli tam, gdzie nie da się szukać ani porównywać.

**Osobne kolumny na ustawienia, nie jedna „pojemność”.** Ta sama sala mieści
120 osób przy stołach i 200 w ustawieniu teatralnym. To nie jest ta sama liczba
podana inaczej, tylko odpowiedź na inne pytanie, i każdy z dwóch klientów
(wesele, konferencja) zadaje wyłącznie swoje.

**Filtr liczby gości pyta o sale, nie o obiekt.** Od migracji 0025 obiekt pasuje,
gdy którakolwiek jego sala przyjmie tylu gości w którymkolwiek ustawieniu.
`companies.capacity_min` i `capacity_max` zostają: opisują obiekt na karcie
i obsługują wpisy bez opisanych sal, czyli dziś większość katalogu. Hotel
z zasiewu pokazuje, dlaczego to jest różnica, a nie kosmetyka: ma
`capacity_min` sto, bo właściciel wpisał minimum dla wesela, więc filtr liczony
po obiekcie wycinał go ze wszystkich zapytań o konferencję na trzydzieści osób.

**Wyposażenie techniczne** doszło w migracji 0027 jako kolumny logiczne
na tej samej tabeli: `rzutnik`, `ekran`, `naglosnienie`,
`mikrofon_bezprzewodowy`, `flipchart`, `wifi`, `zaciemnienie`,
`oswietlenie_sceniczne`. Kolumny, nie tabela pozycji, z tego samego powodu co
w `venue_details`: lista jest zamknięta i zatwierdzona, a wyposażenie wpisywane
własnymi słowami („nagłośnienie Bose”) nie jest kryterium wyszukiwania, tylko
zdaniem do opisu sali. Indeksy tylko pod dwa zatwierdzone filtry: rzutnik
i wi-fi.

**Filtr cech sali pyta o JEDNĄ salę.** Hotel z rzutnikiem w sali konferencyjnej
i nagłośnieniem w balowej nie spełnia warunku „rzutnik i nagłośnienie”, bo
organizator wynajmuje salę, a nie obiekt. Suma po salach odpowiadałaby na
pytanie, którego nikt nie zadał, i wysyłałaby ludzi na oględziny po nic.

## Obszar: przejścia na stronę lokalu

### `przejscia`

Ile razy ktoś przeszedł z profilu w Gościnnie dalej: na stronę lokalu
(`cel = 'strona'`), w numer telefonu, w trasę dojazdu albo na stronę imprezy.
Kolumny: `company_id`, `event_id` (puste znaczy „z profilu lokalu”), `cel`,
`dzien`, `ile`.

Od migracji 0036 liczy też odsłonięcia kontaktu: `pokaz_telefon`
i `pokaz_email`. **Tylko te dwa cele wolno pokazywać firmom jako dowód
zainteresowania.** Pozostałe rosną przez odnośniki `/wyjscie/...`, po których
chodzą też roboty podające się za przeglądarkę.

**Po co to jest.** Przy przejściu na model abonamentowy argument brzmi
„w listopadzie przysłaliśmy wam 47 osób na stronę i 6 zapytań”. Tych liczb nie
da się policzyć wstecz, więc licznik musi ruszyć wcześniej niż cennik.

**Dlaczego dzień, a nie wiersz na kliknięcie.** Bo do tego, co liczymy,
pojedyncze kliknięcie nie jest potrzebne, a wiersz na kliknięcie kusi, żeby
dopisać do niego adres IP, nagłówek przeglądarki i identyfikator sesji.
Agregat dzienny nie ma gdzie tego trzymać: w tabeli nie ma ani jednej kolumny,
z której dałoby się odtworzyć, kto kliknął. To jest własność konstrukcji,
nie obietnica w komentarzu.

**Dwa indeksy unikalne, nie jeden.** Postgres liczy każdy NULL w indeksie
unikalnym za osobną wartość, więc jeden wspólny indeks przepuszczałby dowolnie
wiele wierszy „z profilu lokalu” na ten sam dzień i licznik rozsypałby się
po cichu. Stąd `przejscia_lokal_dzien_uniq` dla `event_id IS NULL`
i `przejscia_impreza_dzien_uniq` dla pozostałych, tak samo jak przy
`company_photos` w migracji 0012.

**Czego tu brakuje.** Adres strony lokalu leży w `pozyskania.www`, a nie przy
firmie: `companies` nie ma kolumn na adres, telefon i stronę. Firma, która
dodała się sama przez kreator, nie ma dziś gdzie podać adresu strony, więc
nie ma dokąd przechodzić. To jest dziura w modelu do zamknięcia osobnym
zadaniem, nie przeoczenie w tej tabeli.

## Obszar: wyszukiwania popytu (`wyszukiwania`)

### `wyszukiwania`

Dzienne agregaty zapytań wpisywanych przez odwiedzających w wyszukiwarkach na
`/lokale` i `/uslugodawcy`. Kolumny: `sekcja`, `fraza`, `kategoria`, `okazja`,
`miejscowosc`, `ma_wyniki`, `dzien`, `ile`.

**Po co to jest.** Pokazuje, jakich usług, miejscowości i okazji szukają
odwiedzający bezpośrednio w serwisie oraz gdzie wyszukiwarka zwraca zero wyników
(`ma_wyniki = false`), bez zbierania żadnych danych osobowych (ten sam kształt
co `przejscia`: brak IP, sesji i użytkownika).

## Obszar: zaproszenia do przejęcia (`zaproszenia_do_przejecia`)

### `zaproszenia_do_przejecia`

Dziennik wysyłek zaproszeń do odbioru profilu, po jednej wiadomości na
kliknięcie w `/moderacja/zaproszenia`. Kolumny: `company_id`, `email`, `temat`,
`przypomnienie`, `wyslal_user_id`, `wyslano_o`, `blad`.

**Wiersz powstaje PRZED wysłaniem maila, nie po.** Kolejność odwrotna gubi
wiadomości wysłane w chwili awarii i wysyła je drugi raz przy następnym
kliknięciu. Tak awaria zostawia wiersz z powodem w `blad`, widoczny w panelu
i gotowy do ponowienia, a nikt nie dostaje dwóch listów.

Stan wiersza czyta się z dwóch kolumn: puste `wyslano_o` i puste `blad` znaczą
rezerwację w locie, `wyslano_o` wysyłkę, `blad` nieudaną próbę. Ograniczenie
`zaproszenia_wyslane_albo_nieudane` pilnuje, żeby nie ustawiły się obie naraz.

Indeksy:

- `zaproszenia_rezerwacja_uniq`, unikalny częściowy na `(company_id)`
  z warunkiem `wyslano_o IS NULL AND blad IS NULL`. Daje najwyżej jedną
  rezerwację w locie na firmę, więc podwójne kliknięcie nie wyśle dwóch listów.
  Rozstrzyga o tym baza, a nie warunek w kodzie: dwa równoległe żądania
  sprawdziłyby warunek oba, zanim którekolwiek zapisze. Częściowy, bo wysyłek
  z przeszłości ma być na firmę kilka.
- `zaproszenia_firma_wyslano_idx` na `(company_id, wyslano_o DESC)` z warunkiem
  `wyslano_o IS NOT NULL`, pod liczenie wysyłek i datę ostatniej.

Odstęp między zaproszeniami i górna ich liczba na firmę nie są w bazie, tylko
w `lib/serwis.ts` (`ODSTEP_ZAPROSZEN_DNI`, `MAKS_ZAPROSZEN_NA_FIRME`) i w
zapytaniu: to polityka do strojenia, a okna czasowego indeks i tak nie wyrazi.

Adres bierze się z `pozyskania.email` przez `rozstrzygnijOdbiorceFirm`, czyli tą
samą drogą co powiadomienia o zapytaniach klientów. Wpis, dla którego ta funkcja
nie daje skrzynki lokalu, nie trafia na listę: inaczej zaproszenie poszłoby na
konto techniczne moderacji, czyli do nas samych.

## Dostęp z zewnątrz: RLS bez polityk

Od migracji 0020 każda tabela w `public` ma włączone RLS i **żadnej polityki**.
Aplikacja łączy się jako właściciel tabel, więc RLS jej nie dotyczy. Dotyczy
za to ról `anon` i `authenticated` z REST API Supabase, których klucz jest
jawny: dostają zero wierszy. Bez tego każdy z kluczem `anon` czytałby
`users` i `sessions` z pominięciem `lib/permissions.ts`.

Każda nowa tabela potrzebuje w swojej migracji linii
`ALTER TABLE "nazwa" ENABLE ROW LEVEL SECURITY;`. Pilnuje tego `tests/rls.test.ts`.
Polityk nie dodajemy: reguła „co kto widzi” żyje w `lib/permissions.ts`,
a druga kopia w SQL rozjechałaby się z pierwszą.

## Czego w tym modelu celowo nie ma

- **Żadnej tabeli płatności klienta.** Decyzja 002: nie trzymamy zadatku.
  Nie dodawaj jej, nawet jeśli wygląda na naturalne uzupełnienie.
- **Żadnego licznika ofert widocznego dla firmy.** Decyzja produktowa
  z `docs/uprawnienia.md`, nie przeoczenie.
- **Żadnej tabeli analityki ani zdarzeń śledzących.** CLAUDE.md zabrania.
