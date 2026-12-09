/**
 * Import pozyskań z pliku JSON.
 *
 * Te same trzy zasady co w scripts/import-firm.ts:
 *
 * 1. **Sprawdzamy cały plik, zanim zapiszemy cokolwiek.** Błąd w jednym
 *    wpisie zatrzymuje import przed pierwszym zapisem.
 * 2. **Powtórne uruchomienie niczego nie psuje.** Pozyskanie rozpoznajemy po
 *    adresie ogłoszenia; istniejące pomijamy. Firma nie dostanie drugiego
 *    maila tylko dlatego, że plik wgrano dwa razy.
 * 3. **Nic nie znika.** Skrypt tylko dodaje.
 *
 * Każde pozyskanie jest od razu publikowane w katalogu jako gotowa oferta,
 * a zdjęcia z jego listy są pobierane i dodawane do profilu. Z flagą
 * --bez-publikacji zostaje w stanie `nowe` do przejrzenia w panelu.
 *
 * Kopiowanie zdjęć wymaga dostępu do magazynu, czyli tych samych zmiennych
 * co aplikacja (SUPABASE_URL i SUPABASE_KLUCZ_SERWISOWY).
 *
 * Format pliku: tablica obiektów. Pola jak w formularzu panelu, z jedną
 * różnicą: miejscowość podaje się slugiem z tabeli `cities` (np. „wroclaw”,
 * „zakopane”), bo nazwa nie jest jednoznaczna. Zakopane są cztery.
 *
 *   [{
 *     "zrodloUrl": "https://...",
 *     "nazwaFirmy": "...",
 *     "kategoria": "restauracja",
 *     "miasto": "wroclaw",
 *     "adres": "...", "email": "...", "telefon": "...", "www": "https://...",
 *     "opisFirmy": "...",
 *     "okazja": "sylwester", "imprezaNazwa": "...", "imprezaData": "2026-12-31",
 *     "imprezaGodzinaOd": "20:00", "imprezaGodzinaDo": null,
 *     "imprezaCena": 450, "imprezaOpis": "...",
 *     "zdjecia": ["https://...lokal"], "imprezaZdjecia": ["https://...plakat"]
 *   }]
 *
 * `imprezaCena`, `cenaOd`, `stawkaZaKm` i `cenaNadgodziny` podaje się w złotych.
 * Dla usługodawców można opcjonalnie podać również `cenaOd`, `zasiegKm`, `dojazd`
 * (`w-cenie` | `w-cenie-do-limitu` | `platny`), `stawkaZaKm` (tylko przy `platny`),
 * `godzinWPakiecie`, `cenaNadgodziny`, `materialPoTygodniach`, `fakturaVat` oraz `wCenie`.
 *
 * Użycie (skrypt sam nie czyta .env):
 *   pnpm exec tsx --env-file=.env scripts/import-pozyskan.ts <plik.json> --moderator <email> [--na-sucho] [--bez-publikacji]
 */
import { readFileSync } from "node:fs";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  opublikujPozyskanie,
  utworzPozyskanie,
  zapiszZdjeciaWKatalogu,
} from "@/lib/db/queries/pozyskania";
import { cities } from "@/lib/db/schema/geografia";
import { users } from "@/lib/db/schema/tozsamosc";
import type { Widz } from "@/lib/permissions";
import { skopiujZdjeciaPozyskania } from "@/lib/pozyskania/zdjecia";
import { type DaneNowegoPozyskania, daneNowegoPozyskania } from "@/lib/validators/pozyskania";

/**
 * Pola, które zna plik. Walidacja po cichu odrzuca nieznane klucze, więc
 * literówka („cena” zamiast „imprezaCena”) gubiłaby dane bez błędu.
 */
const ZNANE_POLA: ReadonlySet<string> = new Set([
  "miasto",
  ...Object.keys(daneNowegoPozyskania.shape).filter((pole) => pole !== "cityId"),
]);

function zakoncz(komunikat: string): never {
  console.error(komunikat);
  process.exit(1);
}

type Argumenty = { plik: string; moderator: string; naSucho: boolean; bezPublikacji: boolean };

function odczytajArgumenty(wejscie: readonly string[]): Argumenty {
  let plik: string | null = null;
  let moderator: string | null = null;
  let naSucho = false;
  let bezPublikacji = false;

  for (let i = 0; i < wejscie.length; i += 1) {
    const argument = wejscie[i];
    if (argument === "--na-sucho") naSucho = true;
    else if (argument === "--bez-publikacji") bezPublikacji = true;
    else if (argument === "--moderator") {
      moderator = wejscie[i + 1]?.trim().toLowerCase() ?? null;
      i += 1;
    } else if (argument?.startsWith("--")) zakoncz(`Nieznany argument: ${argument}`);
    else if (argument) plik = argument;
  }

  if (!plik) zakoncz("Podaj plik JSON z pozyskaniami.");
  if (!moderator) zakoncz("Podaj --moderator <email>. Pozyskanie ma autora.");
  return { plik, moderator, naSucho, bezPublikacji };
}

async function main(): Promise<void> {
  const { plik, moderator, naSucho, bezPublikacji } = odczytajArgumenty(process.argv.slice(2));

  const [konto] = await db
    .select({ id: users.id, rola: users.role })
    .from(users)
    .where(eq(users.email, moderator))
    .limit(1);
  if (konto?.rola !== "moderator") {
    zakoncz(`Konto ${moderator} nie istnieje albo nie ma roli moderatora.`);
  }
  const widz: Widz = { rodzaj: "moderator", userId: konto.id };

  let surowe: unknown;
  try {
    surowe = JSON.parse(readFileSync(plik, "utf8"));
  } catch (blad) {
    zakoncz(`Nie da się odczytać ${plik} jako JSON: ${String(blad)}`);
  }
  if (!Array.isArray(surowe)) zakoncz("Plik ma zawierać tablicę wpisów.");

  const slugi = [
    ...new Set(
      surowe
        .map((w) =>
          typeof w === "object" && w !== null ? (w as { miasto?: unknown }).miasto : null,
        )
        .filter((m): m is string => typeof m === "string"),
    ),
  ];
  const miasta =
    slugi.length === 0
      ? []
      : await db
          .select({ id: cities.id, slug: cities.slug })
          .from(cities)
          .where(inArray(cities.slug, slugi));
  const wgSluga = new Map(miasta.map((m) => [m.slug, m.id]));

  // Najpierw cały plik, potem zapis. Zasada 1.
  const poprawne: DaneNowegoPozyskania[] = [];
  const bledy: string[] = [];
  for (const [i, wpis] of surowe.entries()) {
    const nr = i + 1;
    if (typeof wpis !== "object" || wpis === null) {
      bledy.push(`Wpis ${nr}: to nie jest obiekt.`);
      continue;
    }
    const { miasto, ...reszta } = wpis as Record<string, unknown>;
    for (const pole of Object.keys(wpis)) {
      if (!ZNANE_POLA.has(pole)) {
        bledy.push(`Wpis ${nr} (${String(reszta.nazwaFirmy)}): nieznane pole „${pole}”.`);
      }
    }
    const cityId = typeof miasto === "string" ? wgSluga.get(miasto) : undefined;
    if (!cityId) {
      bledy.push(`Wpis ${nr}: nie ma miejscowości o slugu „${String(miasto)}”.`);
      continue;
    }
    const wynik = daneNowegoPozyskania.safeParse({ ...reszta, cityId });
    if (!wynik.success) {
      for (const problem of wynik.error.issues) {
        bledy.push(
          `Wpis ${nr} (${String(reszta.nazwaFirmy)}), ${problem.path.join(".")}: ${problem.message}`,
        );
      }
      continue;
    }
    poprawne.push(wynik.data);
  }

  if (bledy.length > 0) zakoncz(`Plik ma błędy, nic nie zapisano:\n${bledy.join("\n")}`);

  if (naSucho) {
    console.log(`Na sucho: ${poprawne.length} wpisów poprawnych. Nic nie zapisano.`);
    return;
  }

  let dodane = 0;
  let opublikowane = 0;
  for (const dane of poprawne) {
    const wynik = await utworzPozyskanie(widz, dane);
    if (!wynik.ok) {
      console.log(`pominięto     ${dane.nazwaFirmy}: ${wynik.powod}`);
      continue;
    }
    dodane += 1;
    if (bezPublikacji) {
      console.log(`dodano        ${dane.nazwaFirmy}`);
      continue;
    }
    const publikacja = await opublikujPozyskanie(widz, wynik.dane.id);
    if (publikacja.ok) {
      opublikowane += 1;
      const zdjecia = await skopiujZdjeciaPozyskania(widz, publikacja.dane);
      await zapiszZdjeciaWKatalogu(widz, wynik.dane.id, zdjecia.skopiowane);
      console.log(
        `opublikowano  ${dane.nazwaFirmy}  /f/${publikacja.dane.slugFirmy}  zdjęć: ${zdjecia.skopiowane}/${zdjecia.wszystkich}`,
      );
      for (const n of zdjecia.nieudane)
        console.log(`    zdjęcie pominięte: ${n.adres} (${n.powod})`);
    } else {
      console.log(`dodano, bez publikacji (${publikacja.powod})  ${dane.nazwaFirmy}`);
    }
  }
  console.log(
    `Gotowe: dodano ${dodane}, opublikowano ${opublikowane}, pominięto ${poprawne.length - dodane}.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((blad: unknown) => {
    console.error(blad);
    process.exit(1);
  });
