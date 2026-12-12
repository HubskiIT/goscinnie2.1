import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { companies } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";

export type OdbiorcaFirmy = {
  email: string;
  nieprzejetyProfil: boolean;
};

/**
 * Ustala rzeczywisty adres e-mail do powiadomień o zapytaniach dla podanych firm.
 *
 * Wpisy założone przez moderację z pozyskania mają w `companies.owner_user_id`
 * konto moderatora i puste `companies.przejety_o`, dopóki nikt z firmy profilu
 * nie przejmie. Dla takiego wpisu, jeśli w opublikowanym rekordzie `pozyskania`
 * jest prawdziwy adres firmy, zwracamy ten adres z flagą
 * `nieprzejetyProfil: true`: wtedy powiadomienie idzie do lokalu, można
 * odpowiedzieć zwykłym mailem, a do listu dołącza zaproszenie do przejęcia
 * profilu. Po przejęciu profilu i dla firm z kreatora zwracamy
 * `wlascicielEmail` z flagą `nieprzejetyProfil: false`.
 *
 * O PRZEJĘCIU ROZSTRZYGA `companies.przejety_o`, NIE `company_members`.
 * Wcześniej stało tu pytanie „czy firma ma w ogóle jakiegoś członka”, a to
 * pytanie o dostęp do panelu, nie o przejęcie. Moderator dostaje ten dostęp
 * do każdego wpisu z pozyskania w chwili publikacji, więc warunek był prawdziwy
 * dla wszystkich wpisów naraz i cała ta funkcja zwracała konto moderatora.
 * Skutek: żadne zapytanie klienta nie dotarło do żadnego lokalu, a zaproszenie
 * do przejęcia profilu nie wyszło ani razu.
 */
export async function rozstrzygnijOdbiorceFirm(
  listaFirm: readonly { id: string; wlascicielEmail: string }[],
): Promise<Map<string, OdbiorcaFirmy>> {
  const wynik = new Map<string, OdbiorcaFirmy>();
  if (listaFirm.length === 0) return wynik;

  const companyIds = [...new Set(listaFirm.map((firma) => firma.id))];

  const [nieprzejete, rekordyPozyskan] = await Promise.all([
    db
      .select({ id: companies.id })
      .from(companies)
      .where(and(inArray(companies.id, companyIds), isNull(companies.przejetyO))),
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

  const nieprzejeteFirmy = new Set(nieprzejete.map((w) => w.id));
  const emailePozyskan = new Map<string, string>();
  for (const rekord of rekordyPozyskan) {
    if (!rekord.companyId || emailePozyskan.has(rekord.companyId)) continue;
    const wyczyszczony = rekord.email?.trim();
    if (wyczyszczony?.includes("@")) {
      emailePozyskan.set(rekord.companyId, wyczyszczony);
    }
  }

  for (const firma of listaFirm) {
    const emailPozyskania = nieprzejeteFirmy.has(firma.id)
      ? emailePozyskan.get(firma.id)
      : undefined;

    if (emailPozyskania) {
      wynik.set(firma.id, { email: emailPozyskania, nieprzejetyProfil: true });
    } else {
      wynik.set(firma.id, { email: firma.wlascicielEmail, nieprzejetyProfil: false });
    }
  }

  return wynik;
}
