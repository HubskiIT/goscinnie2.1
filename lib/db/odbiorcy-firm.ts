import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { companyMembers } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";

export type OdbiorcaFirmy = {
  email: string;
  nieprzejetyProfil: boolean;
};

/**
 * Ustala rzeczywisty adres e-mail do powiadomień o zapytaniach dla podanych firm.
 *
 * Wpisy zaimportowane przez `pozyskania` mają w `companies.owner_user_id` konto
 * moderatora do czasu przejęcia profilu (`company_members`). Jeśli firma nie ma
 * jeszcze członków w `company_members` i w opublikowanym rekordzie `pozyskania`
 * jest zapisany jej prawdziwy adres e-mail, zwraca ten adres z flagą
 * `nieprzejetyProfil: true`. Po przejęciu profilu lub dla zwykłych firm z rejestracji
 * zwraca `wlascicielEmail` z flagą `nieprzejetyProfil: false`.
 */
export async function rozstrzygnijOdbiorceFirm(
  listaFirm: readonly { id: string; wlascicielEmail: string }[],
): Promise<Map<string, OdbiorcaFirmy>> {
  const wynik = new Map<string, OdbiorcaFirmy>();
  if (listaFirm.length === 0) return wynik;

  const companyIds = [...new Set(listaFirm.map((firma) => firma.id))];

  const [czlonkowie, rekordyPozyskan] = await Promise.all([
    db
      .selectDistinct({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(inArray(companyMembers.companyId, companyIds)),
    db
      .select({
        companyId: pozyskania.companyId,
        email: pozyskania.email,
      })
      .from(pozyskania)
      .where(
        and(
          inArray(pozyskania.companyId, companyIds),
          eq(pozyskania.status, "opublikowane"),
          isNotNull(pozyskania.email),
        ),
      )
      .orderBy(desc(pozyskania.opublikowanoO), desc(pozyskania.createdAt)),
  ]);

  const przejeteFirmy = new Set(czlonkowie.map((w) => w.companyId));
  const emailePozyskan = new Map<string, string>();
  for (const rekord of rekordyPozyskan) {
    if (!rekord.companyId || emailePozyskan.has(rekord.companyId)) continue;
    const wyczyszczony = rekord.email?.trim();
    if (wyczyszczony?.includes("@")) {
      emailePozyskan.set(rekord.companyId, wyczyszczony);
    }
  }

  for (const firma of listaFirm) {
    const emailPozyskania = !przejeteFirmy.has(firma.id) ? emailePozyskan.get(firma.id) : undefined;

    if (emailPozyskania) {
      wynik.set(firma.id, { email: emailPozyskania, nieprzejetyProfil: true });
    } else {
      wynik.set(firma.id, { email: firma.wlascicielEmail, nieprzejetyProfil: false });
    }
  }

  return wynik;
}
