/**
 * Uzupełnienie opublikowanych pozyskań o fakty strukturalne z ich źródeł.
 *
 * PO CO. Wpisy z pierwszej fali mają `venue_details` i `venue_spaces` puste,
 * bo moduł pozyskań zapisywał opis, zdjęcia i pojemność, a o parking nie
 * pytał nikogo. Dopóki tak zostanie, każdy filtr będzie je spychał do sekcji
 * „nie wiadomo”, czyli pod wyniki.
 *
 * TRZY ZASADY, W TEJ KOLEJNOŚCI.
 *
 * 1. **Domyślnie nic nie zapisuje.** Bez `--zapisz` skrypt tylko pokazuje,
 *    co by zrobił. To jest odwrotnie niż w `import-pozyskan.ts`, gdzie
 *    suchy bieg jest flagą, i ta różnica jest zamierzona: tamten dodaje nowe
 *    wiersze, a ten dotyka dwustu trzydziestu żywych profili, na które
 *    klienci już patrzą.
 *
 * 2. **Nie nadpisuje tego, co firma wpisała sama.** Uzupełniamy wyłącznie
 *    pola puste. Właściciel, który poprawił pojemność, ma rację, a nie
 *    ogłoszenie sprzed pół roku.
 *
 * 3. **Nie dopisuje niczego, czego nie ma w źródle.** Całą robotę
 *    rozstrzygania robi `lib/pozyskania/wyciag.ts`: dwie różne liczby to
 *    „nie wiadomo”, samo słowo „parking” nie rozstrzyga, czy bezpłatny,
 *    a „hotel” w nazwie nie znaczy noclegu. Wątpliwości lądują w raporcie
 *    dla człowieka, nie w bazie.
 *
 * Czego ten skrypt nie robi: nie zakłada sal w `venue_spaces`. Metraż
 * i pojemność z ogłoszenia opisują „jakąś salę”, a nie wiadomo którą
 * i czy jedyną. Zakładanie z tego wiersza sali o zmyślonej nazwie byłoby
 * dokładnie tym dopisywaniem, którego zakazuje zasada trzecia. Sale wpisuje
 * firma albo moderator.
 *
 * Użycie (skrypt sam nie czyta .env):
 *   pnpm exec tsx --env-file=.env scripts/uzupelnij-pozyskania.ts [--zapisz] [--limit N]
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { companies } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { venueDetails } from "@/lib/db/schema/szczegoly";
import { maCoZapisac, wyciagnijFakty, zmianyDlaWpisu } from "@/lib/pozyskania/wyciag";

const argumenty = process.argv.slice(2);
const zapisz = argumenty.includes("--zapisz");
const limit = odczytajLimit(argumenty);

function odczytajLimit(lista: string[]): number | null {
  const i = lista.indexOf("--limit");
  if (i === -1) return null;
  const wartosc = Number.parseInt(lista[i + 1] ?? "", 10);
  if (Number.isNaN(wartosc) || wartosc <= 0) {
    throw new Error("--limit wymaga dodatniej liczby.");
  }
  return wartosc;
}

async function glowna(): Promise<void> {
  const wiersze = await db
    .select({
      companyId: pozyskania.companyId,
      slug: companies.slug,
      nazwa: companies.name,
      opisFirmy: pozyskania.opisFirmy,
      pojemnoscMax: companies.capacityMax,
      // Puste pola docelowe. Null znaczy „jest co uzupełnić”.
      seatsSeated: venueDetails.seatsSeated,
      lodging: venueDetails.lodging,
      lodgingRooms: venueDetails.lodgingRooms,
      parking: venueDetails.parking,
      parkingSpots: venueDetails.parkingSpots,
      maWiersz: venueDetails.companyId,
    })
    .from(pozyskania)
    .innerJoin(companies, eq(companies.id, pozyskania.companyId))
    .leftJoin(venueDetails, eq(venueDetails.companyId, pozyskania.companyId))
    .where(and(isNotNull(pozyskania.companyId), isNotNull(pozyskania.opublikowanoO)));

  const doPrzejrzenia = limit === null ? wiersze : wiersze.slice(0, limit);

  let zmienione = 0;
  let pominiete = 0;
  const watpliwe: string[] = [];

  for (const wiersz of doPrzejrzenia) {
    if (wiersz.companyId === null) continue;

    const fakty = wyciagnijFakty(wiersz.opisFirmy);
    if (fakty.watpliwosci.length > 0) {
      watpliwe.push(`  /f/${wiersz.slug}: ${fakty.watpliwosci.join("; ")}`);
    }
    if (!maCoZapisac(fakty)) {
      pominiete += 1;
      continue;
    }

    // Decyzja, co wolno ruszyć, siedzi w lib i ma własne testy.
    const zmiany = zmianyDlaWpisu(wiersz, fakty);
    const opisZmian = Object.entries(zmiany).map(([pole, wartosc]) => `${pole}=${String(wartosc)}`);

    if (opisZmian.length === 0) {
      pominiete += 1;
      continue;
    }

    zmienione += 1;
    console.log(`${wiersz.nazwa} (/f/${wiersz.slug}): ${opisZmian.join(", ")}`);

    if (!zapisz) continue;

    if (wiersz.maWiersz === null) {
      await db.insert(venueDetails).values({ companyId: wiersz.companyId, ...zmiany });
    } else {
      await db.update(venueDetails).set(zmiany).where(eq(venueDetails.companyId, wiersz.companyId));
    }
  }

  console.log("");
  console.log(`Przejrzane: ${doPrzejrzenia.length}`);
  console.log(`Z czego do uzupełnienia: ${zmienione}`);
  console.log(`Bez czego zapisać: ${pominiete}`);

  if (watpliwe.length > 0) {
    console.log("");
    console.log(`Do przejrzenia przez człowieka (${watpliwe.length}):`);
    for (const wiersz of watpliwe) console.log(wiersz);
  }

  console.log("");
  if (zapisz) {
    console.log("Zapisane. Pamiętaj, że pamięć podręczna katalogu odświeża się po 5 minutach.");
  } else {
    console.log("To był suchy bieg. Nic nie zapisano. Powtórz z --zapisz, żeby zapisać.");
  }
}

glowna()
  .then(() => process.exit(0))
  .catch((blad: unknown) => {
    console.error(blad instanceof Error ? blad.message : blad);
    process.exit(1);
  });
