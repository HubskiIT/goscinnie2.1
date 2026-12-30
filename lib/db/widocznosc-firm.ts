import { and, eq, exists, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema/abonament";
import { companies } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";

/**
 * Warunek „firma jest w katalogu”, wspólny dla listy i pojedynczego profilu.
 *
 * Trzy rzeczy naraz, wszystkie konieczne: firma jest aktywna, ma opłacony
 * i nieprzeterminowany abonament oraz **przeszła moderację**.
 *
 * Trzeci warunek stoi tutaj, a nie w każdym zapytaniu z osobna, bo to
 * jedyny sposób, żeby nowe zapytanie nie zapomniało go dopisać. Dopisany
 * w pięciu miejscach prędzej czy później zostanie pominięty w szóstym
 * i wtedy firma przed akceptacją pojawi się dokładnie w jednym widoku,
 * czego nikt nie zauważy do pierwszego zgłoszenia.
 */
export function jestWKatalogu() {
  return and(
    eq(companies.status, "active"),
    /*
     * Liczy się istnienie zgody kiedykolwiek, nie ostatnia decyzja.
     * Firma raz przyjęta zostaje w katalogu, gdy czeka na akceptację
     * kolejnej zmiany: inaczej każda poprawka opisu wyrzucałaby ją
     * z wyników na czas rozpatrywania, czyli karałaby za aktualizowanie
     * wpisu. Zmiana, która jest nie do przyjęcia, kończy się zawieszeniem
     * firmy, a to osobna decyzja i osobny status.
     */
    exists(
      db
        .select({ jeden: sql`1` })
        .from(moderationSubmissions)
        .where(
          and(
            eq(moderationSubmissions.subjectKind, "company"),
            eq(moderationSubmissions.subjectId, companies.id),
            eq(moderationSubmissions.status, "approved"),
          ),
        ),
    ),
    exists(
      db
        .select({ jeden: sql`1` })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.companyId, companies.id),
            eq(subscriptions.status, "active"),
            // Czas liczy baza, nie Node. Tak samo jak w maAktywnyAbonament.
            gt(subscriptions.expiresAt, sql`now()`),
          ),
        ),
    ),
  );
}
