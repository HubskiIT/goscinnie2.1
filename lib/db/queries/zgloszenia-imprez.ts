/**
 * Zgłoszenia imprez bez konta. Cały SQL dotyczący `zgloszenia_imprez`.
 *
 * Zgłosić może każdy, także anonim. Zgłoszenie niczego nie publikuje:
 * czyta je i rozstrzyga wyłącznie moderator.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { utworzImprezeModeratora } from "@/lib/db/queries/moderacja";
import { dodajZdjecieModeratora } from "@/lib/db/queries/zdjecia";
import { cities } from "@/lib/db/schema/geografia";
import { companies } from "@/lib/db/schema/katalog";
import { zgloszeniaImprez } from "@/lib/db/schema/zgloszenia-imprez";
import { mozeModerowac, upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";
import type { DaneZgloszeniaImprezy } from "@/lib/validators/zgloszenia-imprez";

export type Plakat = { sciezka: string; szerokosc: number; wysokosc: number };

export async function zapiszZgloszenieImprezy(
  widz: Widz,
  dane: Omit<DaneZgloszeniaImprezy, "wstep">,
  plakat: Plakat | null,
): Promise<{ ok: true; dane: { id: string } } | { ok: false; powod: "nieznana-miejscowosc" }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszZgloszenieImprezy");

  const [miejscowosc] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.id, dane.cityId))
    .limit(1);
  if (!miejscowosc) return { ok: false, powod: "nieznana-miejscowosc" };

  const [wstawione] = await db
    .insert(zgloszeniaImprez)
    .values({
      nazwaLokalu: dane.nazwaLokalu,
      cityId: dane.cityId,
      email: dane.email,
      telefon: dane.telefon,
      nazwa: dane.nazwa,
      okazja: dane.okazja,
      innaOkazja: dane.innaOkazja,
      data: dane.data,
      godzinaOd: dane.godzinaOd,
      godzinaDo: dane.godzinaDo,
      cenaBiletu: dane.cenaBiletu,
      opis: dane.opis,
      menu: dane.menu ?? null,
      dlaDoroslych: dane.dlaDoroslych,
      plakatSciezka: plakat?.sciezka ?? null,
      plakatSzerokosc: plakat?.szerokosc ?? null,
      plakatWysokosc: plakat?.wysokosc ?? null,
    })
    .returning({ id: zgloszeniaImprez.id });

  if (!wstawione) throw new Error("zapiszZgloszenieImprezy: zapis nie zwrócił wiersza.");
  return { ok: true, dane: wstawione };
}

export type ZgloszenieDlaModeratora = {
  id: string;
  nazwaLokalu: string;
  cityId: string;
  miejscowosc: string;
  email: string;
  telefon: string | null;
  nazwa: string;
  data: string;
  godzinaOd: string;
  cenaBiletu: number | null;
  opis: string;
  menu: string | null;
  plakatSciezka: string | null;
  utworzono: Date;
};

/** Lokal, przy którym można opublikować zgłoszoną imprezę. */
export type LokalDoWyboru = { id: string; nazwa: string; cityId: string; miejscowosc: string };

export async function pobierzZgloszeniaImprez(
  widz: Widz,
): Promise<
  | { ok: true; dane: { zgloszenia: ZgloszenieDlaModeratora[]; lokale: LokalDoWyboru[] } }
  | { ok: false; powod: "brak-dostepu" }
> {
  if (!mozeModerowac(widz).wolno) return { ok: false, powod: "brak-dostepu" };

  const [zgloszenia, lokale] = await Promise.all([
    db
      .select({
        id: zgloszeniaImprez.id,
        nazwaLokalu: zgloszeniaImprez.nazwaLokalu,
        cityId: zgloszeniaImprez.cityId,
        miejscowosc: cities.name,
        email: zgloszeniaImprez.email,
        telefon: zgloszeniaImprez.telefon,
        nazwa: zgloszeniaImprez.nazwa,
        data: zgloszeniaImprez.data,
        godzinaOd: zgloszeniaImprez.godzinaOd,
        cenaBiletu: zgloszeniaImprez.cenaBiletu,
        opis: zgloszeniaImprez.opis,
        menu: zgloszeniaImprez.menu,
        plakatSciezka: zgloszeniaImprez.plakatSciezka,
        utworzono: zgloszeniaImprez.createdAt,
      })
      .from(zgloszeniaImprez)
      .innerJoin(cities, eq(cities.id, zgloszeniaImprez.cityId))
      .where(eq(zgloszeniaImprez.status, "nowe"))
      .orderBy(asc(zgloszeniaImprez.createdAt)),
    db
      .select({
        id: companies.id,
        nazwa: companies.name,
        cityId: companies.cityId,
        miejscowosc: cities.name,
      })
      .from(companies)
      .innerJoin(cities, eq(cities.id, companies.cityId))
      .where(and(eq(companies.kind, "venue"), eq(companies.status, "active")))
      .orderBy(asc(companies.name)),
  ]);

  return { ok: true, dane: { zgloszenia, lokale } };
}

export type OpublikowaneZgloszenie = {
  email: string;
  nazwaImprezy: string;
  slugImprezy: string;
  nazwaLokalu: string;
  slugLokalu: string;
  /** Profil prowadzi już firma, więc nie ma czego odbierać. */
  profilPrzejety: boolean;
};

type OdmowaZgloszenia = "brak-dostepu" | "juz-rozpatrzone" | "nie-da-sie-opublikowac";

export async function opublikujZgloszenieImprezy(
  widz: Widz,
  zgloszenieId: string,
  companyId: string,
): Promise<{ ok: true; dane: OpublikowaneZgloszenie } | { ok: false; powod: OdmowaZgloszenia }> {
  if (!mozeModerowac(widz).wolno || widz.rodzaj !== "moderator") {
    return { ok: false, powod: "brak-dostepu" };
  }

  /*
   * Najpierw zajęcie zgłoszenia, potem impreza. Warunek na `nowe` w samym
   * UPDATE sprawia, że podwójne kliknięcie nie opublikuje imprezy dwa razy.
   */
  const [zgloszenie] = await db
    .update(zgloszeniaImprez)
    .set({
      status: "opublikowane",
      rozpatrzylUserId: widz.userId,
      rozpatrzonoO: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(zgloszeniaImprez.id, zgloszenieId), eq(zgloszeniaImprez.status, "nowe")))
    .returning();
  if (!zgloszenie) return { ok: false, powod: "juz-rozpatrzone" };

  const [lokal] = await db
    .select({ nazwa: companies.name, slug: companies.slug, przejetyO: companies.przejetyO })
    .from(companies)
    .where(and(eq(companies.id, companyId), eq(companies.status, "active")))
    .limit(1);

  const impreza = lokal
    ? await utworzImprezeModeratora(widz, {
        companyId,
        nazwa: zgloszenie.nazwa,
        okazja: zgloszenie.okazja,
        innaOkazja: zgloszenie.innaOkazja,
        data: zgloszenie.data,
        godzinaOd: zgloszenie.godzinaOd,
        godzinaDo: zgloszenie.godzinaDo,
        cenaBiletu: zgloszenie.cenaBiletu,
        opis: zgloszenie.opis,
        menu: zgloszenie.menu,
        dlaDoroslych: zgloszenie.dlaDoroslych,
      })
    : null;

  if (!lokal || !impreza?.ok) {
    // Zgłoszenie wraca do kolejki, inaczej zniknęłoby bez opublikowanej imprezy.
    await db
      .update(zgloszeniaImprez)
      .set({ status: "nowe", rozpatrzylUserId: null, rozpatrzonoO: null })
      .where(eq(zgloszeniaImprez.id, zgloszenieId));
    return { ok: false, powod: "nie-da-sie-opublikowac" };
  }

  await db
    .update(zgloszeniaImprez)
    .set({ eventId: impreza.dane.id })
    .where(eq(zgloszeniaImprez.id, zgloszenieId));

  const { plakatSciezka, plakatSzerokosc, plakatWysokosc } = zgloszenie;
  if (plakatSciezka !== null && plakatSzerokosc !== null && plakatWysokosc !== null) {
    await dodajZdjecieModeratora(
      widz,
      companyId,
      {
        sciezka: plakatSciezka,
        szerokosc: plakatSzerokosc,
        wysokosc: plakatWysokosc,
        kluczWysylki: crypto.randomUUID(),
      },
      impreza.dane.id,
    );
  }

  return {
    ok: true,
    dane: {
      email: zgloszenie.email,
      nazwaImprezy: impreza.dane.nazwa,
      slugImprezy: impreza.dane.slug,
      nazwaLokalu: lokal.nazwa,
      slugLokalu: lokal.slug,
      profilPrzejety: lokal.przejetyO !== null,
    },
  };
}

export async function odrzucZgloszenieImprezy(
  widz: Widz,
  zgloszenieId: string,
): Promise<{ ok: true } | { ok: false; powod: OdmowaZgloszenia }> {
  if (!mozeModerowac(widz).wolno || widz.rodzaj !== "moderator") {
    return { ok: false, powod: "brak-dostepu" };
  }

  const zmienione = await db
    .update(zgloszeniaImprez)
    .set({
      status: "odrzucone",
      rozpatrzylUserId: widz.userId,
      rozpatrzonoO: new Date(),
      updatedAt: sql`now()`,
    })
    .where(and(eq(zgloszeniaImprez.id, zgloszenieId), eq(zgloszeniaImprez.status, "nowe")))
    .returning({ id: zgloszeniaImprez.id });

  return zmienione.length > 0 ? { ok: true } : { ok: false, powod: "juz-rozpatrzone" };
}
