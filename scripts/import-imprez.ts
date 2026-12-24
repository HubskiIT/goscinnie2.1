/**
 * Import imprez do lokali, które już są w katalogu. Zasady: lib/imprezy/import.ts.
 *
 * Nowy lokal razem z imprezą dodaje scripts/import-pozyskan.ts.
 *
 * Format pliku: tablica obiektów. `lokal` to slug z adresu /f/<slug>, `cena`
 * jest w złotych za osobę, a przy końcu po północy `godzinaDo` to null.
 *
 *   [{
 *     "lokal": "hotel-przyklad", "nazwa": "Bal karnawałowy", "okazja": "karnawal",
 *     "data": "2027-02-06", "godzinaOd": "20:00", "godzinaDo": null,
 *     "cena": 290, "opis": "...", "dlaDoroslych": true,
 *     "zrodloUrl": "https://..."
 *   }]
 *
 * Użycie (skrypt sam nie czyta .env, najpierw zawsze z --na-sucho):
 *   pnpm exec tsx --env-file=.env scripts/import-imprez.ts <plik.json> --moderator <email> [--na-sucho]
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/tozsamosc";
import { importujImprezy, type PozycjaImportu } from "@/lib/imprezy/import";

function zakoncz(komunikat: string): never {
  console.error(komunikat);
  process.exit(1);
}

function wypisz(naglowek: string, pozycje: readonly PozycjaImportu[]): void {
  for (const p of pozycje) {
    console.log(`${naglowek}  ${p.data}  ${p.lokal}: ${p.nazwa}  ${p.adres ?? ""}`.trimEnd());
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { moderator: { type: "string" }, "na-sucho": { type: "boolean", default: false } },
  });
  const plik = positionals[0];
  const email = values.moderator?.trim().toLowerCase();
  if (!plik) zakoncz("Podaj plik JSON z imprezami.");
  if (!email) zakoncz("Podaj --moderator <email>. Zgoda na imprezę ma autora.");

  const [konto] = await db
    .select({ id: users.id, rola: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (konto?.rola !== "moderator") {
    zakoncz(`Konto ${email} nie istnieje albo nie ma roli moderatora.`);
  }

  const surowe: unknown = JSON.parse(readFileSync(plik, "utf8"));
  const naSucho = values["na-sucho"];
  const wynik = await importujImprezy({ rodzaj: "moderator", userId: konto.id }, surowe, {
    naSucho,
  });
  if (!wynik.ok) zakoncz(`Plik ma błędy, nic nie zapisano:\n${wynik.bledy.join("\n")}`);

  wypisz(naSucho ? "do dodania" : "dodano    ", wynik.dodane);
  wypisz("pominięto ", wynik.pominiete);
  console.log(
    `${naSucho ? "Na sucho, nic nie zapisano" : "Gotowe"}: ${wynik.dodane.length} nowych, ${wynik.pominiete.length} już w bazie.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((blad: unknown) => {
    console.error(blad);
    process.exit(1);
  });
