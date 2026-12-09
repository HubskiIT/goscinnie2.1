# Sezonowość wyszukiwań

Kiedy w ciągu roku ludzie szukają tego, co mamy w katalogu. Dokument
odpowiada na jedno pytanie: **co i kiedy musi być gotowe**, żeby trafić
w sezon, a nie minąć się z nim o trzy miesiące.

Źródło: Semrush, baza PL, rozkład miesięczny za okres od października 2025
do września 2026. Zestawione z Google Search Console za ostatnie 3 miesiące
(property `sc-domain:goscinnie.pl`). Stan na 9 grudnia 2026.

## Jak czytać te liczby

Semrush podaje rozkład jako 12 wartości względnych, gdzie 1,00 to szczyt roku
dla danej frazy. Kolejność miesięcy nie jest nigdzie opisana, więc ustaliłem ją
na pięciu kotwicach o oczywistym terminie:

| Kotwica | Szczyt w danych | Faktyczny termin | Zgodność |
| --- | --- | --- | --- |
| `andrzejki` (40 500) | pozycja 2 | 30 listopada | listopad |
| `sala na andrzejki` | pozycja 2 | 30 listopada | listopad |
| `wigilia firmowa` | ramp 3, 4, 5 na pozycjach 1, 2, 3 | październik do grudnia | zgodne |
| `sylwester 2026` | pozycja 3 | 31 grudnia | grudzień |
| `tort komunijny` (5400) | pozycja 7, drugi 8 | komunie w maju | kwiecień i maj |

Wniosek: pozycja 1 to październik 2025, pozycja 12 to wrzesień 2026.

Jedna fraza została odrzucona jako niewiarygodna: `bal sylwestrowy` pokazuje
szczyt w czerwcu, co jest sprzeczne z pięcioma kotwicami powyżej. Nie używamy
jej w planowaniu.

## Mapa roku

Liczby to udział w szczycie danej okazji, gdzie 100 oznacza najmocniejszy
miesiąc tej okazji. Kolumna wolumenu to suma miesięcznych wyszukiwań
analizowanych fraz tej okazji.

| Okazja | Wolumen fraz | sty | lut | mar | kwi | maj | cze | lip | sie | wrz | paz | lis | gru |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Wesele | 89 600 | 83 | 67 | 73 | 71 | 83 | 83 | 94 | 89 | 83 | 79 | **100** | 69 |
| Andrzejki | 40 590 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 6 | 25 | **100** | 4 |
| Usługodawcy | 20 880 | 97 | 93 | **100** | 90 | 81 | 75 | 81 | 79 | 72 | 80 | 66 | 47 |
| Komunia | 8 660 | 25 | 31 | 51 | **100** | 84 | 8 | 7 | 7 | 17 | 14 | 10 | 6 |
| Stypa | 5 400 | 67 | **100** | **100** | **100** | **100** | 82 | 82 | 82 | 82 | 67 | 67 | 67 |
| Sylwester | 4 470 | 16 | 2 | 2 | 3 | 3 | 3 | 6 | 16 | 31 | 17 | 25 | **100** |
| Chrzciny | 4 270 | 76 | 77 | **100** | 96 | 73 | 70 | 79 | 82 | 64 | 92 | 76 | 52 |
| Spotkanie firmowe | 3 360 | 89 | 89 | 93 | 95 | 81 | 61 | 52 | 71 | 64 | **100** | 97 | 79 |
| Urodziny | 1 330 | **100** | 68 | 79 | 63 | 45 | 36 | 45 | 50 | 70 | 87 | 63 | 48 |
| Wigilia firmowa | 1 000 | 9 | 9 | 13 | 11 | 9 | 2 | 6 | 5 | 9 | 36 | 66 | **100** |
| Osiemnastka | 110 | 54 | 1 | 1 | 12 | 1 | 3 | 3 | **100** | 1 | 1 | 1 | 7 |

## Co jest gorące w którym miesiącu

Pozycje powyżej 70 procent szczytu danej okazji.

| Miesiąc | Okazje w szczycie |
| --- | --- |
| styczeń | Urodziny (100), Usługodawcy (97), Spotkanie firmowe (89), Wesele (83), Chrzciny (76) |
| luty | Stypa (100), Usługodawcy (93), Spotkanie firmowe (89), Chrzciny (77) |
| marzec | Usługodawcy (100), Stypa (100), Chrzciny (100), Spotkanie firmowe (93), Urodziny (79), Wesele (73) |
| kwiecień | Stypa (100), Komunia (100), Chrzciny (96), Spotkanie firmowe (95), Usługodawcy (90), Wesele (71) |
| maj | Stypa (100), Komunia (84), Wesele (83), Usługodawcy (81), Spotkanie firmowe (81), Chrzciny (73) |
| czerwiec | Wesele (83), Stypa (82), Usługodawcy (75), Chrzciny (70) |
| lipiec | Wesele (94), Stypa (82), Usługodawcy (81), Chrzciny (79) |
| sierpień | Osiemnastka (100), Wesele (89), Stypa (82), Chrzciny (82), Usługodawcy (79), Spotkanie firmowe (71) |
| wrzesień | Wesele (83), Stypa (82), Usługodawcy (72), Urodziny (70) |
| październik | Spotkanie firmowe (100), Chrzciny (92), Urodziny (87), Usługodawcy (80), Wesele (79) |
| listopad | Wesele (100), Andrzejki (100), Spotkanie firmowe (97), Chrzciny (76) |
| grudzień | Wigilia firmowa (100), Sylwester (100), Spotkanie firmowe (79) |

## Pięć wniosków, które zmieniają plan

### 1. Styczeń do maja to największe okno roku

W marcu pięć okazji jest naraz powyżej 90 procent swojego szczytu. W grudniu
tylko dwie, i to te najkrótsze. Okres od stycznia do maja obsługuje komunie,
chrzciny, wesela, stypy, urodziny, spotkania firmowe i cały rynek usługodawców.
Sylwester i andrzejki, które dziś generują cały nasz ruch, to w skali roku
wąskie szpilki.

### 2. Usługodawcy to drugi co do wielkości rynek i nie mamy dla nich ani jednej strony

20 880 wyszukiwań miesięcznie na analizowanych frazach, szczyt od stycznia do
kwietnia. W sitemapie mamy dokładnie jeden adres na całą sekcję usługodawców,
a kategorie żyją pod parametrem `?kategoria=`. To jest największa pojedyncza
luka w serwisie i wypada dokładnie przed szczytem.

### 3. Sezon na salę nie pokrywa się z sezonem na wydarzenie

Komunie są w maju, ale `sala na komunię` i `restauracja na komunię` rosną
od stycznia i szczytują w marcu i kwietniu. Wesela są latem, ale `sala weselna`
(49 500 wyszukiwań) szczytuje w listopadzie, a `sale weselne` i `sala bankietowa`
w styczniu. Ludzie rezerwują miejsce z dużym wyprzedzeniem, więc strona ma być
gotowa o kwartał wcześniej, niż podpowiada kalendarz wydarzeń.

### 4. Stypa jest całoroczna i prawie bez konkurencji

`konsolacja` to 5400 wyszukiwań przy trudności 16, a rozkład jest płaski przez
cały rok z lekkim wzrostem od lutego do maja. Search Console potwierdza realne
zapytania: stypa gdańsk, stypy gdańsk, sala na stypę zabrze, stypy bielsko,
sala na stypę łódź, stypa szczecin. Semrush pokazywał dla `sala na stypę`
zerowy wolumen, co było błędem narzędzia, nie brakiem popytu.

### 5. Wigilia firmowa to najbardziej komercyjna fraza w całym zestawie

CPC 3,02 dolara przy `wigilia firmowa warszawa`, czyli kilka razy więcej niż
jakakolwiek fraza weselna. Okno jest wąskie: listopad i grudzień. Strona musi
być zaindeksowana do września.

## Terminy, do kiedy coś ma być gotowe

Założenie: nowa strona na tej domenie potrzebuje około dwóch do trzech miesięcy,
zanim zacznie zbierać ruch. Termin to początek sezonu minus kwartał.

| Co | Sezon | Gotowe do |
| --- | --- | --- |
| Kategorie usługodawców jako ścieżki | styczeń do kwietnia | **grudzień 2026** |
| Strony "sala weselna plus miasto" | cały rok, szczyt listopad | **grudzień 2026** |
| Krajowe strony kategorii lokali | styczeń | **grudzień 2026** |
| Treści i strony komunijne | marzec do maja | **styczeń 2027** |
| Treści i strony chrzcinowe | marzec do kwietnia | **styczeń 2027** |
| Treści stypa i konsolacja | cały rok | dowolnie, im wcześniej tym lepiej |
| Urodziny i osiemnastka | styczeń, drugie okno sierpień | **grudzień 2026** na styczeń |
| Spotkanie firmowe i sala konferencyjna | styczeń do kwietnia, szczyt październik | **grudzień 2026** |
| Wigilia firmowa | listopad i grudzień | **sierpień 2027** |
| Sylwester, treść i raport cenowy | grudzień | **wrzesień 2027** |
| Andrzejki | listopad | **sierpień 2027** |

## Co to znaczy dla pozyskiwania firm

Kolejność pozyskiwania powinna iść za sezonem, nie za tym, kogo łatwiej
namówić. Dziś katalog jest hotelowy: na 163 obiekty pasujące na wesele 129 ma
rodzaj "hotel", a tylko 4 rodzaj "sala weselna". Rynek szuka sal weselnych
i domów weselnych.

Priorytet na pierwszy kwartał 2027, w tej kolejności:

1. **Usługodawcy w ogóle.** Fotograf, zespół, DJ, catering, dekoracje,
   fotobudka, barman, auto do ślubu, tort. Szczyt w marcu, a mamy pustą sekcję.
2. **Sale i domy weselne** w Warszawie, Krakowie, Wrocławiu, Poznaniu i Gdańsku.
   Tam strony miejskie już mają po kilkanaście obiektów i brakuje im tylko
   właściwego rodzaju.
3. **Restauracje pod komunię i chrzciny** w miastach, gdzie już mamy ruch:
   Search Console pokazuje "komunia katowice restauracja", "przyjęcia komunijne
   radom", "chrzciny włocławek", "lokal na chrzciny katowice".
4. **Sale konferencyjne i lokale na imprezy firmowe.** Spotkanie firmowe ma
   szczyt w październiku, ale od stycznia do kwietnia trzyma się powyżej 80.

## Frazy źródłowe

Pełna lista fraz użytych w analizie, z wolumenem, trudnością i miesiącem szczytu,
leży w `docs/sezonowosc-frazy.md`.
