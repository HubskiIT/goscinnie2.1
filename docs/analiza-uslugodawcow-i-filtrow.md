# Analiza podziału usługodawców, filtrów i planu rozbudowy

Dokument zbiera przegląd tego, czego klienci szukają u usługodawców, jak
uporządkować katalog bez rozbijania go na dziesiątki pustych podkategorii
oraz co warto dopisywać krok po kroku na bazie pól, które już istnieją
w `lib/db/schema/szczegoly.ts`.

## 1. Co już mamy w kodzie i bazie

- **15 kategorii głównych** w `content/kategorie.ts`, z podziałem na klasy
  cenowe abonamentu (`A`, `B`, `C`).
- **Szczegóły usługodawcy** w `service_details` (`lib/db/schema/szczegoly.ts`),
  które kreator już potrafi zbierać:
  - zasięg dojazdu (`travel_radius_km`), koszt dojazdu (`travel_cost`:
    `w-cenie`, `w-cenie-do-limitu`, `platny`), stawka za kilometr (`travel_rate`),
  - pakiet godzinowy (`base_hours`, `extra_hour_price`),
  - zaliczka (`deposit_kind`, `deposit_value`, `deposit_due_days`,
    `deposit_refundable`),
  - horyzont rezerwacji (`booking_horizon_months`), liczba wydarzeń dziennie
    (`events_per_day`), czas oddania materiału (`delivery_weeks`),
  - zastępstwo w razie sytuacji losowej (`substitute`), faktura VAT (`vat_invoice`).
- **Pozycje w cenie** (`service_included_items`) — lista konkretnych elementów
  zawartych w pakiecie podstawowym.

**Główna luka na dziś:** `lib/katalog.ts` przy mapowaniu `uslugodawcaZFirmy()`
zostawia `zasiegDojazduKm: null` i `udogodnienia: []`, więc dane z
`service_details` nie są jeszcze używane ani do filtrowania na `/uslugodawcy`,
ani na kartach wyników. Brakuje też dedykowanej trasy `/uslugodawcy/[kategoria]`
(bez miasta), na którą czekają linki z poradnika.

## 2. Podział usługodawców: 3 grupy, 15 kategorii, specjalizacje zamiast nowych klas

Rozbijanie 15 kategorii na 40–50 osobnych kategorii głównych tworzy puste
listingi i komplikuje cennik klas `A / B / C`. Lepsza architektura ma dwie
warstwy:

1. **Warstwa nawigacji (3 grupy po 5 kategorii):**
   - **Jedzenie i oprawa:** Catering, Tort i słodki stół, Barman, Dekoracje, Florysta
   - **Muzyka, foto i prowadzenie:** Fotograf, Film i wideo, Zespół muzyczny, DJ, Wodzirej
   - **Atrakcje i logistyka:** Fotobudka, Animator dla dzieci, Transport gości, Zaproszenia i papeteria, Inne
2. **Warstwa specjalizacji (opcjonalne tagi wewnątrz kategorii):**
   zamiast osobnej kategorii „Fotograf dron” albo „DJ na firmówkę”, firma
   zaznacza specjalizacje powiązane ze swoją kategorią główną.

## 3. Jakich informacji szukają ludzie i jak przełożyć je na filtry

### A. Filtry uniwersalne (ważne dla każdej kategorii)

To informacje, o które klient pyta w pierwszej wiadomości, zanim w ogóle
zapyta o wolny termin:

1. **Czy obsługuje moje miasto / dojazd w cenie** — filtrowanie nie tylko po
   mieście bazy, lecz po `ST_DWithin` względem `travel_radius_km` usługodawcy,
   oraz przełącznik „Dojazd w cenie”.
2. **Budżet / cena „od”** — przedziały albo suwak „do X zł” z jasną jednostką
   ceny (za imprezę / za osobę / za godzinę).
3. **Faktura VAT** (`vat_invoice`) — kluczowy filtr dla imprez firmowych i wigilii
   firmowych (najwyższe CPC i szybkie decyzje B2B).
4. **Okazja** — wesele, komunia, chrzciny, osiemnastka, impreza firmowa,
   wigilia firmowa. Inne potrzeby ma klient na 18-tkę, inne na komunię, a inne
   na konferencję.
5. **Pewność realizacji** — „Zapewnia zastępstwo” (`substitute`) oraz
   „1 impreza dziennie” (`events_per_day = 1`), ważne szczególnie przy weselach.

### B. Informacje i filtry kontekstowe (pokazywane dopiero po wyborze kategorii)

Nie pokazujemy wszystkich filtrów naraz — na liście ogólnej byłby szum.
Dodatkowe chipy odsłaniają się dopiero po kliknięciu konkretnej kategorii:

| Grupa / kategoria | Czego szuka klient | Proponowane filtry / znaczniki |
| --- | --- | --- |
| **Fotograf, Film i wideo** | Ile czeka na zdjęcia/film, czy ma drona, czy pracuje w duecie | Czas oddania do 4 tyg. (`delivery_weeks`), Dron, Drugi fotograf/operator, Sesja plenerowa |
| **DJ, Zespół, Wodzirej** | Czy ma własne nagłośnienie, czy prowadzi zabawy, czy mówi po angielsku | Własne nagłośnienie i światło, Prowadzenie oczepin/zabaw, Język angielski, Muzyka na żywo |
| **Catering, Tort, Barman** | Diety, obsługa kelnerska, alkohol czy opcja 0% | Diety (wege / bez glutenu), Obsługa kelnerska i zastawa, Bar bezalkoholowy / 0%, Degustacja |
| **Dekoracje, Florysta** | Czy robią montaż i demontaż, czy wynajmują same elementy | Montaż i demontaż w cenie, Wypożyczalnia dekoracji, Kwiaty żywe |
| **Fotobudka, Animator, Transport** | Jaki wariant atrakcji i jakie formalności | Fotobudka 360 / klasyczna / fotolustro, Nielimitowane wydruki, Ubezpieczenie OC animatora, Bus / auto retro |

## 4. Kolejność bezpiecznego wdrażania (etapami)

1. **Etap 1 — Wykorzystać dane, które już mamy (największy zwrot przy niskim koszcie):**
   - Dodać trasę `/uslugodawcy/[kategoria]` (bez miasta), która odblokuje
     linkowanie z poradnika i indeksację fraz takich jak `ile kosztuje fotograf na wesele`.
   - W `lib/katalog.ts` i `lib/db/queries/katalog.ts` podpiąć `service_details`
     (`travel_radius_km`, `travel_cost`, `vat_invoice`, `delivery_weeks`, `substitute`)
     oraz `service_included_items`, żeby karty od razu pokazywały zasięg i 2–3
     konkretne informacje zamiast pustej przestrzeni.
2. **Etap 2 — Filtry uniwersalne na `/uslugodawcy`:**
   - Wyszukiwanie po miejscowości z uwzględnieniem zasięgu dojazdu (`travel_radius_km`),
   - Chipy: *Dojazd w cenie*, *Faktura VAT*, *Zastępstwo*, przedział ceny „od”, wybór okazji.
3. **Etap 3 — Specjalizacje kontekstowe dla 4 najpopularniejszych kategorii:**
   - Zacząć od kategorii o największym popycie z `docs/sezonowosc-frazy.md`:
     **Fotograf**, **Zespół muzyczny / DJ**, **Catering**, **Dekoracje**.
   - Dodać słownik specjalizacji per kategoria i wyświetlać je jako filtry
     dopiero po wejściu w daną kategorię.
4. **Etap 4 — Sygnały zaufania z działania serwisu:**
   - Wykorzystać nową tabelę `inquiry_messages` do liczenia realnego wskaźnika
     na profilu: *„Zwykle odpowiada w ciągu X godzin”* (bez ręcznego wpisywania)
     oraz późniejsze opinie po zakończonym zleceniu.
