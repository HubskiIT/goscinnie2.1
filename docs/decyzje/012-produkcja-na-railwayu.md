# 012. Produkcja stoi na Railwayu, Vercel odpada

**Data:** 2026-12-15
**Status:** przyjęte
**Zastępuje:** wiersz „Aplikacja” z decyzji 007

## Stan faktyczny, od którego to się zaczyna

Decyzja 007 wybrała Vercela. Produkcja od dawna stoi gdzie indziej:
`goscinnie.pl` serwuje Railway, z obrazu zbudowanego z `Dockerfile`,
a migracje i słowniki uruchamia `scripts/start-produkcyjny.sh` przy starcie
kontenera. Sprawdzenie `strony-produkcyjne - goscinnie` na GitHubie pochodzi
właśnie z Railwaya.

Integracja z Vercelem została po starym układzie i 15 grudnia 2026 wyglądała
tak:

- konto Vercela jest zablokowane („Account is blocked.”), więc od 6 grudnia
  nie powstał tam ani jeden build, nawet nieudany,
- mimo to każde wejście na GitHuba dostawało od Vercela czerwony krzyżyk,
  identyczny na `main` i na każdej gałęzi,
- ostatnie wdrożenie produkcyjne Vercela z 6 grudnia nadal żyło i to ono
  odpalało cron z `vercel.json`, czyli opiekun klienta chodził po kodzie
  sprzed dziewięciu dni.

Czerwony krzyżyk, który nic nie znaczy, jest gorszy niż brak sprawdzenia:
po tygodniu nikt już na niego nie patrzy, łącznie z tym jednym razem,
kiedy będzie znaczył awarię.

## Co z tego wynika

1. **Vercel wypada z repozytorium.** Znikają `vercel.json` i
   `scripts/vercel-build.ts` razem ze skryptem `vercel-build`. Nic ich nie
   uruchamiało, a opisywały wdrożenie, którego nie ma.
2. **Harmonogram stoi na Railwayu**, w usłudze `goscinnie-cron` obok usługi
   `goscinnie`. Najpierw trafił do GitHub Actions, bo wyglądało na to, że
   Railway nie ma harmonogramu dla trasy HTTP. Ma go: usługa z harmonogramem
   wywołuje endpoint raz dziennie i 18 grudnia 2026 to ona wykonywała całą
   pracę, z udanym ostatnim przebiegiem i zdarzeniem `zapytanie-24h` z 8:00
   w bazie.

   Workflow w GitHubie zostaje skasowany. Od 15 do 18 grudnia padał przy
   każdym uruchomieniu na pusty `CRON_SECRET` w sekretach repozytorium,
   a dwa harmonogramy do jednego zadania i tak są o jeden za dużo. Ten,
   który nie działał, dokładał codziennie czerwony przebieg, a czerwień,
   na którą się przestaje patrzeć, jest gorsza niż brak sprawdzenia.

   Ręczne pchnięcie robi się przyciskiem w usłudze `goscinnie-cron`,
   nie z zakładki Actions.
3. **Furtka po `User-Agent` w cronie znika.** Przy pustym `CRON_SECRET`
   endpoint przepuszczał każde żądanie zaczynające się od `vercel-cron/`.
   Na Vercelu tego nagłówka nie dało się podrobić z zewnątrz, na Railwayu
   jest zwykłym tekstem, więc wysyłkę maili do klientów i lokali mógł odpalić
   dowolny człowiek znający adres. Zostaje jedna droga maszynowa: wspólny
   sekret w nagłówku `Authorization`.

## Czego to wymaga od właściciela, raz

`CRON_SECRET` musi mieć tę samą wartość w zmiennych obu usług na Railwayu,
`goscinnie` i `goscinnie-cron`. Bez tego wywołanie dostaje 401 i automatyczne
powiadomienia nie wychodzą wcale.

Stan na 18 grudnia 2026: w obu usługach jest ustawiony i cron chodzi.
W sekretach repozytorium na GitHubie ta zmienna nie jest już do niczego
potrzebna: była potrzebna skasowanemu workflow i nigdy jej tam nie wpisano.

## Co zostaje bez zmian

Supabase jako baza, Resend jako poczta, reguła o dwóch adresach bazy
(`DATABASE_URL` przez pulę, `DATABASE_URL_MIGRACJE` bezpośrednio) i wszystko
inne z decyzji 007. Zmienia się wyłącznie warstwa aplikacji.

`lib/adres.ts` i `lib/auth/limity.ts` nadal znają `VERCEL_URL` i `VERCEL`
jako zapas. Zostają: są nieszkodliwe, a oba pliki obsługują też Coolify
i zwykłe `x-real-ip`, więc nie opisują wyboru dostawcy, tylko kolejność
sprawdzania zmiennych.
