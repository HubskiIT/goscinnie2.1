/**
 * Import imprez do lokali, które już są w katalogu.
 *
 * Trzy zasady, te same co w scripts/import-pozyskan.ts:
 *
 * 1. **Najpierw cały plik, potem zapis.** Błąd w jednym wpisie zatrzymuje
 *    import, zanim cokolwiek trafi do bazy.
 * 2. **Powtórne uruchomienie niczego nie psuje.** Impreza tego samego lokalu
 *    z tą samą datą i nazwą jest pomijana.
 * 3. **Nic nie znika.** Import tylko dodaje.
 */
import {
  type LokalDoImportuImprez,
  pobierzLokaleDoImportuImprez,
  utworzImprezeModeratora,
} from "@/lib/db/queries/moderacja";
import type { Widz } from "@/lib/permissions";
import {
  type DaneNowejImprezyModeratora,
  daneNowejImprezyModeratora,
  wpisImportuImprez,
} from "@/lib/validators/moderacja";

export type PozycjaImportu = { lokal: string; nazwa: string; data: string; adres: string | null };

export type WynikImportuImprez =
  | { ok: true; dodane: PozycjaImportu[]; pominiete: PozycjaImportu[] }
  | { ok: false; bledy: string[] };

/** Ta sama impreza mimo innej wielkości liter i liczby spacji. */
function kluczImprezy(nazwa: string, data: string): string {
  return `${data}|${nazwa.trim().toLocaleLowerCase("pl").replace(/\s+/g, " ")}`;
}

export async function importujImprezy(
  widz: Widz,
  surowe: unknown,
  opcje: { naSucho: boolean },
): Promise<WynikImportuImprez> {
  if (!Array.isArray(surowe)) return { ok: false, bledy: ["Plik ma zawierać tablicę wpisów."] };

  const slugi = surowe.flatMap((wpis: unknown) => {
    const lokal = typeof wpis === "object" && wpis !== null && "lokal" in wpis ? wpis.lokal : null;
    return typeof lokal === "string" ? [lokal] : [];
  });
  const lokale = await pobierzLokaleDoImportuImprez(widz, slugi);
  if (!lokale.ok) return { ok: false, bledy: [`Odmowa: ${lokale.powod}.`] };
  const wgSluga = new Map(lokale.dane.map((lokal) => [lokal.slug, lokal]));

  const poprawne: { lokal: LokalDoImportuImprez; dane: DaneNowejImprezyModeratora }[] = [];
  const bledy: string[] = [];
  for (const [i, surowyWpis] of surowe.entries()) {
    const wpis = wpisImportuImprez.safeParse(surowyWpis);
    if (!wpis.success) {
      for (const problem of wpis.error.issues) {
        bledy.push(`Wpis ${i + 1}, ${problem.path.join(".") || "całość"}: ${problem.message}`);
      }
      continue;
    }
    const { lokal: slug, cena, zrodloUrl: _zrodlo, ...reszta } = wpis.data;
    const lokal = wgSluga.get(slug);
    if (!lokal) {
      bledy.push(`Wpis ${i + 1}: nie ma aktywnego lokalu o slugu „${slug}”.`);
      continue;
    }
    const dane = daneNowejImprezyModeratora.safeParse({
      ...reszta,
      companyId: lokal.id,
      innaOkazja: null,
      wstep: "bilet",
      cenaBiletu: String(cena),
      dlaDoroslych: reszta.dlaDoroslych ? "true" : "false",
    });
    if (!dane.success) {
      for (const problem of dane.error.issues) {
        bledy.push(`Wpis ${i + 1} (${slug}), ${problem.path.join(".")}: ${problem.message}`);
      }
      continue;
    }
    poprawne.push({ lokal, dane: dane.data });
  }
  if (bledy.length > 0) return { ok: false, bledy };

  const znane = new Set(
    lokale.dane.flatMap((l) => l.imprezy.map((i) => `${l.id}|${kluczImprezy(i.nazwa, i.data)}`)),
  );
  const dodane: PozycjaImportu[] = [];
  const pominiete: PozycjaImportu[] = [];
  for (const { lokal, dane } of poprawne) {
    const pozycja = { lokal: lokal.nazwa, nazwa: dane.nazwa, data: dane.data, adres: null };
    const klucz = `${lokal.id}|${kluczImprezy(dane.nazwa, dane.data)}`;
    if (znane.has(klucz)) {
      pominiete.push(pozycja);
      continue;
    }
    znane.add(klucz);
    if (opcje.naSucho) {
      dodane.push(pozycja);
      continue;
    }
    const wynik = await utworzImprezeModeratora(widz, dane);
    if (!wynik.ok) {
      throw new Error(`Impreza „${dane.nazwa}” (${lokal.nazwa}) odrzucona: ${wynik.powod}.`);
    }
    dodane.push({ ...pozycja, adres: `/imprezy/${wynik.dane.slug}` });
  }
  return { ok: true, dodane, pominiete };
}
