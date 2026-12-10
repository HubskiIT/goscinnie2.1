# Poradnik

Warstwa treści, która łapie ruch na pytania i oddaje go katalogowi, giełdzie
zleceń i imprezom. Dokument mówi, co budujemy, jak to wygląda i jak mierzymy,
czy działa.

Podstawa do planowania terminów: `docs/sezonowosc.md`.

## Po co to robimy

Katalog bez warstwy treściowej łapie prawie wyłącznie nazwy własne obiektów,
czyli zapytania, na których i tak wygra strona lokalu oraz wizytówka Google.
Dane to potwierdzają: w Search Console za ostatnie 3 miesiące mamy 5536
wyświetleń, 115 kliknięć i CTR 2,1 procent, a najmocniejsze frazy to "sylwester
binkowski 2026", "gęsi puch" czy "the one warsaw".

U konkurencji z tej samej niszy większość ruchu pochodzi nie z listingów,
tylko z poradnika. Pojedyncza strona poradnikowa łapie tam od 100 do 500 fraz
i robi od 1500 do 3400 wizyt miesięcznie.

## Czego ten poradnik nie robi

1. Nie piszemy o modzie weselnej, fryzurach, imionach ani prezentach dla gości,
   nawet przy wysokich wolumenach. Ten ruch nie ma wyjścia do produktu.
2. Nie piszemy tekstów bez własnych liczb. Jeśli artykuł można napisać bez
   sięgania do naszej bazy, napisze go każdy i nie ma powodu, żeby Google
   postawił nas wyżej.
3. Nie publikujemy wpisu, który nie ma zaplanowanego jednego, konkretnego
   wyjścia do katalogu albo do zlecenia.

## Adresy

```
/poradnik                       lista wpisów, paginowana
/poradnik/{slug}                wpis
/poradnik/okazja/{okazja}       wpisy przypisane do okazji
```

Nie `/blog`. Słowo "poradnik" jest bliższe temu, jak ludzie o tym myślą, i tak
ma to konkurencja, która wygrywa. `{okazja}` używa tych samych kluczy co
`content/okazje.ts`, żeby nie powstał drugi słownik.

Węzeł okazji powstaje dopiero od **dwóch wpisów** (`MIN_WPISOW_NA_WEZEL`
w `content/poradnik.ts`). Węzeł z jednym odnośnikiem powtarza tytuł i opis
wpisu, do którego prowadzi, i staje z nim w wynikach o tę samą frazę. Poniżej
progu adres oddaje 404 i nie ma go w mapie witryny, a wejście do wpisu daje
strona okazji w katalogu. Lista węzłów liczy się sama z wpisów, więc drugi
wpis o danej okazji otwiera węzeł bez osobnej zmiany w kodzie.

Paginacji `/poradnik` jeszcze nie ma: przy sześciu wpisach dzieliłaby listę,
która mieści się na jednym ekranie. Do napisania, gdy lista przekroczy
kilkanaście pozycji.

Każdy wpis ma dokładnie jedno **wyjście główne**, zapisane w metadanych wpisu,
i to ono dostaje link z sekcji zamykającej oraz z bloku po tabeli cen. Linki
poboczne są dozwolone w treści, ale nie konkurują z wyjściem głównym.

## Budowa wpisu

Kolejność jest obowiązkowa. Wynika z tego, jak czytają ludzie i jak czytają
modele językowe: odpowiedź najpierw, uzasadnienie potem.

1. **H1 z pytaniem w formie, w jakiej pada.** "Ile kosztuje wesele na 100 osób",
   nie "Koszty organizacji przyjęcia weselnego".
2. **Odpowiedź w pierwszych dwóch zdaniach, liczbowa.** Żadnego "to zależy".
   Widełki, mediana, data aktualizacji. To jest fragment, który cytują modele
   i który trafia do wyników rozszerzonych.
3. **Tabela cen z naszych danych**, z liczbą obiektów, na której się opiera,
   i datą przeliczenia. Bez liczby próbek tabela jest opinią.
4. **Rozbicie na pozycje.** Każda pozycja linkuje do odpowiedniej kategorii
   usługodawców.
5. **Blok "sprawdź ceny u siebie"** z linkami do pięciu największych miast
   dla tej okazji.
6. **Wyjście główne.** Jedno zdanie o tym, że jedno zlecenie trafia do wolnych
   firm z okolicy i że klient nie płaci prowizji, plus przycisk.
7. **FAQ**, od trzech do pięciu pytań pobocznych, z `FAQPage` w danych
   strukturalnych.
8. **Stopka wpisu z datą aktualizacji** i informacją, z ilu obiektów policzone
   są liczby.

Długość: tyle, ile potrzeba, żeby odpowiedzieć. Tekst cenowy zwykle wychodzi
na 1200 do 1800 słów, bo musi rozbić koszt na pozycje. Tekst proceduralny bywa
krótszy i to jest w porządku.

## Wygląd

Tokeny z `docs/tokeny.md`, bez wyjątków i bez nowych wartości hex.

| Element | Rozwiązanie |
| --- | --- |
| Tło wpisu | `paper` |
| Szerokość kolumny tekstu | 68 do 72 znaki, czyli około 680 px |
| Nagłówki | Fraunces, H1 w jednym rozmiarze na wszystkich wpisach |
| Treść | Figtree, 18 px, interlinia 1,7 |
| Tabela cen | tło `linen`, nagłówek `night`, liczby wyrównane do prawej |
| Kwota w tabeli | `night`, nie `honey`; miodowy zostaje dla akcji |
| Wyjście główne | jeden przycisk `honey` na cały wpis |
| Linki do kategorii | tekstowe, podkreślone, `honey-ink` |
| Stan "brak danych dla miasta" | `mute`, zgodnie z zasadą 2 z `tokeny.md` |
| Spis treści | sticky na desktopie od 1024 px, zwinięty na mobile |

Bez liczników odliczających, bez "zostały 2 miejsca", bez wyskakujących
zapisów do newslettera. Zasada 4 z `tokeny.md` obowiązuje tak samo w poradniku
jak w katalogu.

Obrazki tylko wtedy, gdy coś pokazują. Zdjęcie stockowe pary młodej nie pokazuje
niczego i kosztuje LCP. Wykres rozkładu cen pokazuje.

## Warstwa GEO

Odpowiedzi w modelach cytują to, co jest konkretne, datowane i łatwe do
wyciągnięcia. Wymagania dla każdego wpisu:

1. Akapit odpowiedzi zawiera liczbę i datę, w jednym zdaniu, bez przypisów.
2. `FAQPage` dla sekcji FAQ.
3. `Article` z `dateModified`, ustawianym przy każdym przeliczeniu liczb,
   nie przy poprawce literówki.
4. Tabela cen jako prawdziwa tabela HTML, nie obrazek i nie siatka z divów.
5. Liczba próbek podana jawnie: "policzone z 163 obiektów w katalogu".

Nie dodajemy `llms.txt` jako elementu planu. Można dodać, kosztuje pół godziny,
ale nie ma dowodów, że którykolwiek duży model dziś z niego korzysta.

## Czego potrzebuje wpis, zanim powstanie

Wpis cenowy bez danych z bazy nie ma sensu. Potrzebny jest zrzut albo zapytanie
zwracające, dla danej okazji:

- liczbę obiektów pasujących na tę okazję,
- cenę "od" za osobę, jeśli obiekt ją podał,
- maksymalną pojemność,
- rozbicie na miasta i rodzaje lokali.

To jest kandydat na zapytanie w `lib/db/queries/`, wywoływane przy budowaniu
strony, żeby liczby w tekście nie rozjeżdżały się z katalogiem. Do czasu, aż
powstanie, liczby wpisujemy ręcznie i oznaczamy datą.

## Kalendarz publikacji

Terminy wynikają z `docs/sezonowosc.md`: strona potrzebuje około dwóch do trzech
miesięcy, żeby zacząć zbierać ruch, więc tekst ma być gotowy kwartał przed
szczytem. Piszemy wyłącznie pod intencję organizatora (osoby szukającej lokalu
albo usługodawcy). Frazy z intencją gościa ("ile dać na komunię", "ile dać na
wesele", "ile dać na chrzciny") zostały odrzucone jako sprzeczne z zasadą 1
z sekcji *Czego ten poradnik nie robi*.

### Grudzień 2026

| Wpis | Fraza główna | Wolumen | KD | Wyjście główne | Stan |
| --- | --- | ---: | ---: | --- | --- |
| Ile kosztuje wesele na 100 osób | ile kosztuje wesele na 100 osób | 720 | 16 | `/dodaj-zlecenie?okazja=wesele` | opublikowany |
| Ile kosztuje sala na komunię | sala na komunię | 170 | 14 | `/dodaj-zlecenie?okazja=komunia` | opublikowany |
| Ile kosztuje stypa | konsolacja | 5400 | 16 | `/dodaj-zlecenie?okazja=stypa` | opublikowany |
| Ile kosztuje przyjęcie chrzcinowe | sala na chrzciny | 320 | 14 | `/dodaj-zlecenie?okazja=chrzciny` | opublikowany |
| Ile kosztuje wigilia firmowa | wigilia firmowa | 1000 | 8 | `/dodaj-zlecenie?okazja=wigilia-firmowa` | opublikowany |
| Ile kosztuje fotograf na wesele | ile kosztuje fotograf na wesele | 590 | 19 | `/uslugodawcy/fotograf` | opublikowany |

Wpis o weselu na 100 osób pełni jednocześnie rolę tekstu węzłowego z rozbiciem
budżetu na pozycje — osobny wpis pod frazę `ile kosztuje wesele` (480, KD 18)
został pominięty, żeby nie kanibalizować tej samej intencji.

Wpis o wigilii firmowej trafił do publikacji wcześniej (zamiast w sierpniu
2027): fraza ma najniższą trudność i najwyższe CPC w całym zestawie (3,02 dolara
dla `wigilia firmowa warszawa`), więc warto budować indeksację z zapasem przed
szczytem w listopadzie i grudniu.

### Styczeń – marzec 2027

Domknięcie wpisów usługodawczych i tekstów organizatorskich na sezon wiosenny:

- Ile kosztuje zespół na wesele (880 dla `zespół na wesele`, KD 15; `ile kosztuje zespół na wesele`: 110, KD 11) — szkic czeka na pełną treść,
- Plan stołów na wesele (320, KD 11).

### Wrzesień 2027

Raport cenowy sylwestrowy z własnych danych. Mediana ceny za osobę w podziale
na miasta i rodzaje obiektów, z metodologią i liczbą próbek. To jedyna rzecz
w całym planie, której konkurencja nie skopiuje, bo nie ma danych.

## Definicja ukończonego wpisu

- [ ] odpowiedź liczbowa w pierwszych dwóch zdaniach
- [ ] tabela cen z liczbą próbek i datą przeliczenia
- [ ] jedno wyjście główne, zapisane w metadanych wpisu
- [ ] linki do kategorii usługodawców przy każdej pozycji kosztowej
- [ ] `FAQPage` i `Article` z `dateModified`
- [ ] title do 60 znaków, zaczynający się od pytania
- [ ] meta description z liczbą, nie z zachętą
- [ ] wpis dodany do sitemapy z własnym `lastmod`
- [ ] link z odpowiedniej strony okazji do wpisu i z wpisu z powrotem
      (oba powstają same z `okazja` we wpisie — nic do dopisania ręcznie)
- [ ] `pnpm check` przechodzi

## Jak mierzymy, czy działa

Raz w miesiącu, z Search Console, dla katalogu `/poradnik/`:

1. Liczba fraz, na które wpis się pokazuje. Dobry wpis cenowy łapie
   kilkadziesiąt fraz, nie jedną.
2. CTR wpisu. Poniżej 2 procent przy pozycji w pierwszej dziesiątce oznacza,
   że title obiecuje co innego, niż szuka użytkownik.
3. Kliknięcia z wpisu do wyjścia głównego. Jeśli wpis ma ruch i nie oddaje go
   dalej, to nie jest sukces, tylko koszt hostingu.
