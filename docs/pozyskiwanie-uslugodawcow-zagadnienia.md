# Pozyskiwanie usługodawców: jakich informacji szukają klienci i co zbierać

Praktyczna ściągawka do budowania działu `/uslugodawcy` — dopasowana do skryptu
`scripts/import-pozyskan.ts` (`docs/instrukcja-pozyskiwania.md`) oraz docelowych
pól profilu w `service_details` i `service_included_items`.

---

## 1. Siedem faktów, bez których klient wychodzi z profilu bez zapytania

Niezależnie od tego, czy ktoś szuka fotografa, DJ-a czy cateringu, przed
kliknięciem *„Wyślij zapytanie”* chce w 15 sekund sprawdzić te 7 rzeczy:

1. **Cena „od” i za co dokładnie jest liczona**
   (za całą imprezę / za osobę / za godzinę / za sztukę). Goła kwota bez
   jednostki albo „wycena indywidualna” zniechęca połowę osób.
2. **Co wchodzi w cenę pakietu podstawowego**
   (np. ile godzin pracy, ile gotowych zdjęć, czy w cenie jest własne
   nagłośnienie, montaż, zastawa albo obsługa).
3. **Skąd firma dojeżdża i w jakim promieniu działa**
   (np. *Baza: Wrocław, dojazd w całym woj. dolnośląskim / do 150 km; do 50 km w cenie*).
   U usługodawców lokalizacja siedziby to za mało — liczy się zasięg obsługi.
4. **Jakie okazje obsługuje**
   (tylko wesela, czy również komunie, chrzciny, 18-tki, wigilie i imprezy firmowe).
5. **Prawdziwe zdjęcia z realizacji (3–8 kadrów)**
   (nie logo, nie plakat reklamowy z numerem telefonu i nie zdjęcia stockowe).
6. **Warunki formalne i bezpieczeństwo**
   (czy wystawia **fakturę VAT** — kluczowe dla firm, ile wynosi zaliczka, czy ma
   zastępstwo / sprzęt zapasowy w razie awarii).
7. **Bezpośredni kontakt i oficjalna strona / portfolio**
   (`www`, `telefon`, `email`), żeby wpis budził zaufanie od pierwszego dnia.

---

## 2. Co konkretnie wyciągać ze stron WWW dla poszczególnych kategorii

Ponieważ plik importu JSON (`pozyskania-*.json`) ma jedno pole tekstowe
`opisFirmy` (oraz osobno `miasto`, `adres`, `telefon`, `email`, `www`, `zdjecia`),
w `opisFirmy` warto zawierać **zwięzłe fakty liczbowe**, a nie ogólniki typu
*„profesjonalna obsługa na najwyższym poziomie”*.

### A. Fotograf i Film / wideo (`fotograf`, `film`)
- **Cena pakietu od** + ile godzin reportażu obejmuje (np. *do oczepin / 12 h*).
- **Liczba oddawanych zdjęć** lub długość filmu i teledysku.
- **Czas oddania materiału** (np. *do 30 dni / 8 tygodni*).
- **Dodatki:** dron (uprawnienia UAVO), drugi fotograf/operator, sesja plenerowa
  w innym dniu, galeria online dla gości, pendrive / fotoalbum.

### B. Zespół muzyczny, DJ, Wodzirej (`zespol-muzyczny`, `dj`, `wodzirej`)
- **Skład i brzmienie:** ile osób w zespole, jakie instrumenty na żywo (np. saksofon,
  wokal damski i męski) albo styl grania DJ-a.
- **Zaplecze techniczne:** czy przywozi własne nagłośnienie i oświetlenie sceniczne.
- **Prowadzenie imprezy:** konferansjerka, oczepiny, zabawy integracyjne, biesiada za stołami.
- **Języki obce** (np. prowadzenie wesela po angielsku/niemiecku), ciężki dym, napis LOVE.
- **Czas grania w pakiecie** (np. *10–12 godzin*) i koszt przedłużenia o godzinę.

### C. Catering, Tort i słodki stół, Barman (`catering`, `tort`, `barman`)
- **Cena od osoby / porcji** oraz minimalna wielkość zamówienia (np. *od 20 osób*).
- **Zakres obsługi:** czy zapewniają zastawę, podgrzewacze, stoły, obrusy i kelnerów,
  czy tylko dowóz w termoboxach.
- **Diety i warianty:** menu wegetariańskie, wegańskie, bezglutenowe, dziecięce;
  u barmana — wariant bezalkoholowy / koktajle 0% (bardzo szukane na komunie i 18-tki)
  oraz czy szkło, lód i syropy są w cenie.
- **Degustacja przed zamówieniem** (szczególnie przy tortach weselnych i cateringu).

### D. Dekoracje i Florysta (`dekoracje`, `florysta`)
- **Zakres prac:** kompleksowa oprawa sali i kościoła/pleneru czy również wypożyczalnia
  ścianek, stelaży, pokrowców i świeczników.
- **Logistyka:** czy montaż w dniu uroczystości i demontaż następnego dnia są w cenie.
- **Minimalny budżet realizacji** (wiele pracowni florystycznych przyjmuje zlecenia
  np. od 3000–5000 zł — podanie tego oszczędza pustych zapytań obu stronom).

### E. Fotobudka, Animator dla dzieci, Transport, Papeteria (`fotobudka`, `animator`, `transport`, `zaproszenia`)
- **Fotobudka:** rodzaj (*klasyczna, fotolustro, fotobudka 360*), pakiety czasowe
  (2 h / 3 h / 4 h), nielimitowane wydruki, gadżety, księga gości i asystent w cenie.
- **Animator:** przedział wiekowy dzieci, liczba animatorów na grupę (np. powyżej 15 dzieci),
  co przywożą (dmuchańce, bańki XXL, malowanie twarzy, kącik malucha), ubezpieczenie OC.
- **Transport gości:** konkretne pojazdy i liczba miejsc (np. *busy 8- i 20-osobowe do
  rozwożenia gości w nocy* vs *auto retro / limuzyna do ślubu*), czy kierowca i paliwo w limicie km są w cenie.
- **Zaproszenia i papeteria:** minimalny nakład, czas realizacji, czy robią komplet
  dodatków w jednym stylu (winietki, plan stołów, numery stołów, menu).

---

## 3. Wzór dobrego `opisFirmy` przy pozyskiwaniu usługodawcy

> *„Fotograf ślubny i okolicznościowy z Wrocławia, realizuje zlecenia na terenie
> Dolnego Śląska i Opolszczyzny (dojazd do 60 km w cenie). Reportaże z wesel,
> chrztów, komunii i wydarzeń firmowych. Pakiet ślubny od 4200 zł obejmuje 12 godzin
> pracy, min. 450 obrobionych zdjęć, galerię internetową dla gości i pendrive.
> Możliwość ujęć z drona oraz sesji plenerowej w innym dniu. Wystawia faktury VAT.”*

Taki opis:
1. odpowiada na pytania klienta od razu na karcie i profilu,
2. daje konkretne słowa kluczowe dla wyszukiwarki tekstowej na `/uslugodawcy`
   (np. *„dron”*, *„faktura VAT”*, *„komunii”*, *„dojazd w cenie”*).

---

## 4. Kolejność pozyskiwania (gdzie najszybciej złapiemy ruch i zapytania)

Zgodnie z analizą popytu w `docs/sezonowosc.md` oraz miastami, w których katalog
ma już najwięcej lokali:

1. **Pierwsza fala kategorii (największa liczba wyszukiwań i najwyższa wartość koszyka):**
   `fotograf` -> `dj` -> `zespol-muzyczny` -> `catering` -> `tort` -> `dekoracje` -> `fotobudka` -> `barman`.
2. **Pierwsze miasta (tam, gdzie klient po wyborze sali od razu szuka wykonawców):**
   Warszawa, Kraków, Wrocław, Poznań, Gdańsk/Trójmiasto, Katowice/Śląsk, Łódź, Szczecin.
3. **Cel minimum na start kategorii w mieście:** po **3–5 rzetelnych wpisów ze zdjęciami**
   na kategorię w danym mieście, żeby klient mógł odłożyć kilku wykonawców na
   **krótką listę** i wysłać jedno zapytanie z zaznaczoną datą w kalendarzu.
