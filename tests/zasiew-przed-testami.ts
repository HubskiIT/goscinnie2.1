/**
 * Globalne przygotowanie bazy przed każdym uruchomieniem zestawu.
 *
 * Testy integracyjne dzielą jedną bazę i **zmieniają w niej dane**: zamykają
 * zlecenia, wycofują oferty, przepisują autorów. Po pełnym przebiegu baza nie
 * jest już tym, czym była na starcie, więc drugie uruchomienie bez zasiewu
 * zaczynało od innego stanu i padało w losowych miejscach.
 *
 * Próbowałem to załatać po stronie testów: jawne ustawianie liczników,
 * deterministyczne sortowanie, osobne zlecenia dla osobnych bloków. Każda z tych
 * poprawek była sensowna sama w sobie i żadna nie wystarczyła, bo problem nie
 * leży w pojedynczym teście, tylko w tym, że zestaw dziedziczy stan po sobie.
 *
 * To jest właściwe miejsce na rozwiązanie: każdy przebieg zaczyna od schematu
 * i zasiewu, dokładnie tak jak CI. Kosztuje kilka sekund i usuwa całą klasę
 * awarii, które wyglądają na przypadkowe.
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Liczba migracji liczona z katalogu, nie wpisana na sztywno.
 *
 * Wpisana liczba zestarzała się przy pierwszej nowej migracji: cofnięcie
 * zatrzymywało się w połowie, a zasiew wykładał się na duplikatach. Objaw
 * wyglądał na błąd testów, a był błędem w ich przygotowaniu.
 */
function ileMigracji(): number {
  return readdirSync(join(process.cwd(), "drizzle")).filter((p) => p.endsWith(".sql")).length;
}

/** Hosty, na których wolno zrzucić i odtworzyć schemat. Nic poza nimi. */
const HOSTY_LOKALNE = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0", "db"]);

/**
 * Odmawia uruchomienia zestawu na bazie, która nie jest lokalna.
 *
 * To przygotowanie zaczyna od `migrate down` przez wszystkie migracje, czyli
 * kasuje całą zawartość bazy, i dopiero potem stawia ją od nowa. Na bazie
 * produkcyjnej znaczy to utratę wszystkiego: firm, zapytań klientów, zleceń.
 *
 * Wystarczy do tego jedno `pnpm test` przy `.env` wskazującym na produkcję,
 * bez żadnej literówki i bez żadnego dodatkowego potwierdzenia. Zmienna
 * wskazuje tam na co dzień, bo aplikacja w tym samym pliku czyta adres bazy,
 * z której żyje. Odmowa jest tu jedyną barierą i nie ma jej jak obejść przez
 * przeoczenie: adres trzeba podać świadomie w wywołaniu.
 */
function odmowDlaObcejBazy(adres: string): void {
  let host: string;
  try {
    host = new URL(adres).hostname;
  } catch {
    throw new Error(`DATABASE_URL nie jest poprawnym adresem: ${adres.slice(0, 20)}...`);
  }

  if (HOSTY_LOKALNE.has(host)) return;

  throw new Error(
    [
      `Odmawiam uruchomienia testów na bazie pod adresem "${host}".`,
      "",
      "Przygotowanie zestawu cofa wszystkie migracje, czyli czyści bazę do zera.",
      "Na bazie zdalnej oznacza to utratę danych produkcyjnych.",
      "",
      "Lokalnie:  pnpm db:up, a w .env DATABASE_URL na localhost:5432.",
      "Jednorazowo na lokalnej bazie, nie zmieniając .env:",
      '  DATABASE_URL="postgres://goscinnie:goscinnie@localhost:5432/goscinnie" pnpm test',
    ].join("\n"),
  );
}

export default function przygotujBaze(): void {
  const srodowisko = { ...process.env };

  if (!srodowisko.DATABASE_URL) {
    throw new Error("Brak DATABASE_URL. Testy integracyjne wymagają bazy: pnpm db:up, potem .env.");
  }

  odmowDlaObcejBazy(srodowisko.DATABASE_URL);

  const uruchom = (argumenty: string[]) =>
    execFileSync("pnpm", ["exec", "tsx", ...argumenty], {
      env: srodowisko,
      stdio: "pipe",
    });

  // Schemat w dół i z powrotem w górę: czyści wszystkie dane, nie tylko te,
  // o których pamiętamy. Cofnięcia i tak muszą działać, bo wymaga tego CI.
  uruchom(["scripts/migrate.ts", "down", String(ileMigracji())]);
  uruchom(["scripts/migrate.ts", "up"]);
  uruchom(["lib/db/seed.ts"]);
}
