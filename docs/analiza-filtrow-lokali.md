# Analiza filtrów dla lokali (`/lokale`)

## 1. Dlaczego dotychczasowe 4 przyciski pod wyszukiwarką nie działały dobrze

1. **Rozjazd ze schematem bazy:** usunięte przyciski (`ogród`, `nocleg dla 40 osób`,
   `sala na wyłączność`, `parking`) filtrowały po polu `lokal.udogodnienia`
   (`lib/wyszukiwanie-serwer.ts`), które dla prawdziwych firm z bazy w
   `lib/katalog.ts` jest ustawione na pustą tablicę `[]`. Efekt: kliknięcie
   któregokolwiek z nich odcinało wszystkie realne obiekty z bazy.
2. **Zbyt sztywny próg w etykiecie:** „nocleg dla 40 osób” wyklucza komunię na
   25 osób potrzebującą 5 pokoi oraz wesele na 120 osób potrzebujące 30 pokoi.
3. **Brak okazji i budżetu:** główny pasek ma dziś *Rodzaj*, *Miejscowość*,
   *Promień*, *Goście* i *Termin*, ale nie pozwala zawęzić wyników po **okazji**
   (wesele vs stypa vs konferencja) ani po **cenie za osobę**, czyli dwóch
   pierwszych kryteriach decyzyjnych klienta.

## 2. Jakie dane o lokalach już mamy w bazie (`venue_details` + `companies`)

Tabela `venue_details` (`lib/db/schema/szczegoly.ts`) ma już gotowe, typowane
kolumny i założone indeksy pod szybkie filtrowanie:

- `seats_seated`, `seats_standing`, `min_guests`, `min_spend` (pojemność przy
  stołach / na stojąco oraz próg minimalny),
- `exclusive` (`boolean`, indeks) — sala na wyłączność,
- `parking` (`brak | bezplatny | platny | uliczny`, indeks) + `parking_spots`,
- `lodging` (`brak | na-miejscu | w-poblizu`, indeks) + `lodging_rooms`,
- `alcohol` (`nie | tak-bez-oplaty | tak-z-korkowym`, indeks) + `corkage`,
- `kitchen` (`wlasna | obcy-catering | tylko-nasz`),
- `outdoor` (`brak | ogrod | taras | plener`),
- `kids` (`brak | kacik | plac-zabaw`),
- `air_conditioning`, `step_free_entrance`, `accessible_toilet`, `elevator`,
- `music_until` (do której godziny można grać),
- plus `companies.price_from` (cena od za osobę).

## 3. Docelowy układ filtrów na `/lokale` (dwuwarstwowy, czysty wizualnie)

### Warstwa 1: Główny pasek wyszukiwania (zawsze widoczny)

Pięć najważniejszych parametrów twardych, które przesądzają, czy lokal w ogóle
wchodzi w grę:

1. **Okazja** (Wesele, Komunia, Chrzciny, Stypa, Impreza firmowa, Sylwester, Dowolna)
   *albo* **Rodzaj obiektu** (Sala weselna, Restauracja, Hotel, Dworek/Pałac, Stodoła).
2. **Miejscowość + Promień** (`tylko tu`, `10 km`, `25 km`, `50 km`, z obecnym
   automatycznym poszerzeniem, gdy w promieniu jest 0 wyników).
3. **Liczba gości** — sprawdzana przeciwko `min_guests <= goscie <= seats_seated`
   (z fallbackiem do `companies.capacity_min / capacity_max` dla wizytówek z
   pozyskań, które nie mają jeszcze wypełnionego `venue_details`!).
4. **Budżet za osobę** (`do 200 zł`, `do 300 zł`, `do 400 zł`, `bez limitu`).

*(Uwaga o polu „Termin”: dopóki większość obiektów w katalogu to wizytówki bez
żywego kalendarza zajętości, pole dokładnej daty w wyszukiwarce nie powinno
odrzucać lokali, tylko przenosić wybrany termin prosto do formularza zapytania
i krótkiej listy — dokładnie tak, jak działa dziś przekazywanie kontekstu).*

### Warstwa 2: Rozwijany pasek „Filtry szczegółowe” pod wyszukiwarką

Zamiast przypadkowych 4 pastylek — jeden zwarty pasek z szybkim przełączaniem
najczęstszych wymogów i przyciskiem **„Więcej filtrów”** (ten sam czysty wzorzec
co na `/uslugodawcy`):

- **Szybkie przełączniki (1 kliknięcie, podpięte pod `venue_details`):**
  - *Nocleg na miejscu* (`lodging = 'na-miejscu'`)
  - *Sala na wyłączność* (`exclusive = true`)
  - *Ogród lub taras* (`outdoor IN ('ogrod', 'taras', 'plener')`)
  - *Własny alkohol* (`alcohol IN ('tak-bez-oplaty', 'tak-z-korkowym')`)
  - *Bezpłatny parking* (`parking = 'bezplatny'`)
- **Po rozwinięciu „Więcej filtrów” (3 czytelne kolumny):**
  - **Warunki przyjęcia:** Własny catering dozwolony (`kitchen = 'obcy-catering'`),
    Brak korkowego (`alcohol = 'tak-bez-oplaty'`), Muzyka po 24:00.
  - **Udogodnienia:** Klimatyzacja (`air_conditioning = true`), Kącik lub plac
    zabaw dla dzieci (`kids != 'brak'`), Liczba pokoi noclegowych (np. min. 10 pokoi).
  - **Dostępność i B2B:** Wejście bez schodów / winda (`step_free_entrance` / `elevator`),
    Układ konferencyjny / sala szkoleniowa (dla zapytań firmowych).

## 4. Krytyczna zasada dla wizytówek z pozyskań (żeby filtry nie dawały 0 wyników)

Większość nowych wpisów w katalogu zaczyna jako zaimportowane wizytówki bez
wypełnionego `venue_details` (`NULL` w kolumnach szczegółowych). Dlatego przy
wdrażaniu filtrów warto trzymać dwie reguły:

1. **Pokazywać licznik przy każdym filtrze** (np. *Nocleg na miejscu (48)*) i
   wyszarzać lub ukrywać filtr, dopóki w danej okolicy żaden lokal nie ma tego pola.
2. **Wyciągać pewne fakty już na etapie importu pozyskań** (np. hotel zawsze ma
   `lodging = 'na-miejscu'`, a wykryte w opisie słowa kluczowe typu parking /
   ogród / klimatyzacja mogą zasilać wstępne znaczniki do czasu przejęcia
   profilu przez właściciela).
