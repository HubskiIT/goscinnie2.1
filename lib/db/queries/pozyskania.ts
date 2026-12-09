/**
 * Pozyskania: firmy z publicznych ogłoszeń, od zebrania do publikacji.
 *
 * Cały SQL pozyskań mieszka tutaj, zgodnie z zasadą 3. Uprawnienia
 * rozstrzyga `mozeModerowac` z lib/permissions.ts.
 *
 * KAŻDA FUNKCJA PRZYJMUJE WIDZA JAKO PIERWSZY ARGUMENT i odmawia, zanim
 * dotknie pozostałych. Konwencji pilnuje tests/konwencja-zapytan.test.ts.
 *
 * PRZEBIEG. Moderator zbiera wpis i publikuje go od razu jako gotową ofertę
 * w katalogu. Zdjęcia kopiuje lib/pozyskania/zdjecia.ts, bo wymaga sieci.
 * Wszystkie funkcje są tylko dla moderatora, przez `mozeModerowac`.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema/abonament";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { categories, companies, eventTypes } from "@/lib/db/schema/katalog";
import { pozyskania, type StatusPozyskania } from "@/lib/db/schema/pozyskania";
import { serviceDetails, serviceIncludedItems } from "@/lib/db/schema/szczegoly";
import { mozeModerowac, type PowodOdmowy, type Widz } from "@/lib/permissions";
import { opisDoKatalogu } from "@/lib/pozyskania/opis";
import type { DaneNowegoPozyskania } from "@/lib/validators/pozyskania";
import {
  type OdmowaTworzeniaModeratora,
  utworzImprezeModeratora,
  utworzOgloszenieModeratora,
} from "./moderacja";

export type OdmowaPozyskania =
  | PowodOdmowy
  | OdmowaTworzeniaModeratora
  /** To samo ogłoszenie już jest w bazie. Drugi mail do tej samej firmy byłby spamem. */
  | "duplikat"
  /** Firma o tej nazwie w tej miejscowości już jest. Drugi profil byłby dublem. */
  | "firma-juz-istnieje"
  | "nieznana-miejscowosc"
  /**
   * Kategoria nie ma planu „start”. Firma `active` bez abonamentu nie jest
   * widoczna nigdzie, więc publikacja dałaby wpis, którego nikt nie zobaczy.
   */
  | "brak-planu"
  /** Akcja nie pasuje do obecnego stanu, np. druga publikacja. */
  | "zly-stan"
  | "nie-znaleziono";

export type WynikPozyskania<T> = { ok: true; dane: T } | { ok: false; powod: OdmowaPozyskania };

/** Wiersz listy w panelu moderacji. */
export type PozyskanieDlaModeratora = {
  id: string;
  status: StatusPozyskania;
  zrodloUrl: string;
  nazwaFirmy: string;
  kategoria: string;
  miejscowosc: string;
  email: string | null;
  telefon: string | null;
  imprezaNazwa: string | null;
  imprezaData: string | null;
  liczbaZdjec: number;
  zdjeciaWKatalogu: number;
  slugFirmy: string | null;
  slugImprezy: string | null;
  utworzono: Date;
  opublikowanoO: Date | null;
};

/** Dodanie pozyskania przez moderatora, z formularza albo z importu. */
export async function utworzPozyskanie(
  widz: Widz,
  dane: DaneNowegoPozyskania,
): Promise<WynikPozyskania<{ id: string }>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };
  if (widz.rodzaj !== "moderator") return { ok: false, powod: "brak-dostepu" };

  const [miejscowosc] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.id, dane.cityId))
    .limit(1);
  if (!miejscowosc) return { ok: false, powod: "nieznana-miejscowosc" };

  const [kategoria] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, dane.kategoria))
    .limit(1);
  if (!kategoria) return { ok: false, powod: "nieznana-kategoria" };

  if (dane.okazja !== null) {
    const [okazja] = await db
      .select({ id: eventTypes.id })
      .from(eventTypes)
      .where(eq(eventTypes.slug, dane.okazja))
      .limit(1);
    if (!okazja) return { ok: false, powod: "nieznana-okazja" };
  }

  /*
   * Ten sam lokal z innego ogłoszenia ma inny adres źródła, więc unikalność
   * źródła go nie zatrzyma. To samo źródło przepuszczamy dalej, żeby powód
   * odmowy pozostał „duplikat”.
   */
  const nazwa = dane.nazwaFirmy.toLowerCase();
  const [tenSam] = await db
    .select({ id: pozyskania.id })
    .from(pozyskania)
    .where(eq(pozyskania.zrodloUrl, dane.zrodloUrl))
    .limit(1);
  if (tenSam) return { ok: false, powod: "duplikat" };
  const [firmaWKatalogu] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.cityId, dane.cityId), sql`lower(${companies.name}) = ${nazwa}`))
    .limit(1);
  if (firmaWKatalogu) return { ok: false, powod: "firma-juz-istnieje" };
  const [czekajace] = await db
    .select({ id: pozyskania.id })
    .from(pozyskania)
    .where(and(eq(pozyskania.cityId, dane.cityId), sql`lower(${pozyskania.nazwaFirmy}) = ${nazwa}`))
    .limit(1);
  if (czekajace) return { ok: false, powod: "firma-juz-istnieje" };

  const [wstawione] = await db
    .insert(pozyskania)
    .values({
      zrodloUrl: dane.zrodloUrl,
      nazwaFirmy: dane.nazwaFirmy,
      kategoria: dane.kategoria,
      cityId: dane.cityId,
      adres: dane.adres,
      email: dane.email,
      telefon: dane.telefon,
      www: dane.www,
      opisFirmy: dane.opisFirmy,
      cenaOd: dane.cenaOd,
      zasiegKm: dane.zasiegKm,
      dojazd: dane.dojazd,
      stawkaKm: dane.stawkaZaKm,
      godzinWPakiecie: dane.godzinWPakiecie,
      dodatkowaGodzina: dane.cenaNadgodziny,
      materialPoTygodniach: dane.materialPoTygodniach,
      fakturaVat: dane.fakturaVat,
      wCenie: dane.wCenie,
      okazja: dane.okazja,
      imprezaNazwa: dane.imprezaNazwa,
      imprezaData: dane.imprezaData,
      imprezaGodzinaOd: dane.imprezaGodzinaOd,
      imprezaGodzinaDo: dane.imprezaGodzinaDo,
      imprezaCena: dane.imprezaCena,
      imprezaOpis: dane.imprezaOpis,
      zdjecia: dane.zdjecia,
      imprezaZdjecia: dane.imprezaZdjecia,
      dodalUserId: widz.userId,
    })
    // Unikalność adresu źródła rozstrzyga baza, nie sprawdzenie przed zapisem:
    // dwa równoległe importy tego samego pliku przeszłyby przez sprawdzenie oba.
    .onConflictDoNothing({ target: pozyskania.zrodloUrl })
    .returning({ id: pozyskania.id });

  if (!wstawione) return { ok: false, powod: "duplikat" };
  return { ok: true, dane: wstawione };
}

/** Wszystkie pozyskania, od najnowszych. Lista jest krótka z natury: zbieramy ręcznie. */
export async function pobierzPozyskania(
  widz: Widz,
): Promise<WynikPozyskania<PozyskanieDlaModeratora[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      id: pozyskania.id,
      status: pozyskania.status,
      zrodloUrl: pozyskania.zrodloUrl,
      nazwaFirmy: pozyskania.nazwaFirmy,
      kategoria: pozyskania.kategoria,
      miejscowosc: cities.name,
      email: pozyskania.email,
      telefon: pozyskania.telefon,
      imprezaNazwa: pozyskania.imprezaNazwa,
      imprezaData: pozyskania.imprezaData,
      liczbaZdjec: sql<number>`cardinality(${pozyskania.zdjecia}) + cardinality(${pozyskania.imprezaZdjecia})`,
      zdjeciaWKatalogu: pozyskania.zdjeciaWKatalogu,
      slugFirmy: companies.slug,
      slugImprezy: events.slug,
      utworzono: pozyskania.createdAt,
      opublikowanoO: pozyskania.opublikowanoO,
    })
    .from(pozyskania)
    .innerJoin(cities, eq(cities.id, pozyskania.cityId))
    .leftJoin(companies, eq(companies.id, pozyskania.companyId))
    .leftJoin(events, eq(events.id, pozyskania.eventId))
    .orderBy(desc(pozyskania.createdAt));

  return { ok: true, dane: wiersze };
}

/** Wstrzymanie i przywrócenie wpisu, który jeszcze nie jest w katalogu. */
export async function zmienStanPozyskania(
  widz: Widz,
  pozyskanieId: string,
  akcja: "wstrzymaj" | "przywroc",
): Promise<WynikPozyskania<{ status: StatusPozyskania }>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const [stary, nowy]: [StatusPozyskania, StatusPozyskania] =
    akcja === "wstrzymaj" ? ["nowe", "wstrzymane"] : ["wstrzymane", "nowe"];

  // Warunek na stary stan w samym UPDATE: dwa kliknięcia naraz nie przejdą oba.
  const zmienione = await db
    .update(pozyskania)
    .set({ status: nowy, updatedAt: new Date() })
    .where(and(eq(pozyskania.id, pozyskanieId), eq(pozyskania.status, stary)))
    .returning({ status: pozyskania.status });

  if (zmienione.length > 0) return { ok: true, dane: { status: nowy } };

  const [istnieje] = await db
    .select({ id: pozyskania.id })
    .from(pozyskania)
    .where(eq(pozyskania.id, pozyskanieId))
    .limit(1);
  return { ok: false, powod: istnieje ? "zly-stan" : "nie-znaleziono" };
}

/** Zapis, ile zdjęć weszło do katalogu, po kopiowaniu. */
export async function zapiszZdjeciaWKatalogu(
  widz: Widz,
  pozyskanieId: string,
  liczba: number,
): Promise<WynikPozyskania<null>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  await db
    .update(pozyskania)
    .set({ zdjeciaWKatalogu: Math.max(0, liczba), updatedAt: new Date() })
    .where(eq(pozyskania.id, pozyskanieId));
  return { ok: true, dane: null };
}

/** Co zostało utworzone przy publikacji. */
export type OpublikowanePozyskanie = {
  companyId: string;
  slugFirmy: string;
  slugImprezy: string | null;
  /** Adresy zdjęć do skopiowania. */
  zdjecia: string[];
  /** Adresy plakatów imprezy. Trafiają do imprezy `eventId`, nie na profil. */
  imprezaZdjecia: string[];
  eventId: string | null;
  /** Impreza pominięta, bo firma nie jest lokalem. */
  imprezaPominieta: boolean;
};

/**
 * Publikacja: firma w katalogu i jej impreza, od razu jako gotowa oferta.
 *
 * Firma wchodzi jako `active` z darmowym abonamentem (decyzja 010), tak
 * samo jak przy ręcznym dodaniu z zaznaczonym „opublikuj od razu”. Dopiero
 * wtedy jest w katalogu, a jej impreza w zapowiedziach: oba zapytania
 * wymagają stanu `active` i trwającego abonamentu.
 *
 * Właścicielem zostaje moderator, dopóki firma nie przejmie profilu.
 *
 * Tworzenie idzie przez te same funkcje co ręczne dodanie przez moderatora,
 * żeby reguły katalogu (kategoria, miejscowość z punktem, rodzaj lokalu,
 * slug) obowiązywały bez kopii.
 *
 * PONOWIENIE JEST BEZPIECZNE. Każdy utworzony wiersz zapisujemy przy
 * pozyskaniu, zanim przejdziemy do następnego. Gdy publikacja przerwie się
 * po firmie, a przed imprezą, kolejne kliknięcie dokończy imprezę zamiast
 * zakładać drugą firmę.
 */
export async function opublikujPozyskanie(
  widz: Widz,
  pozyskanieId: string,
): Promise<WynikPozyskania<OpublikowanePozyskanie>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const [p] = await db.select().from(pozyskania).where(eq(pozyskania.id, pozyskanieId)).limit(1);
  if (!p) return { ok: false, powod: "nie-znaleziono" };
  if (p.status !== "nowe") return { ok: false, powod: "zly-stan" };

  let companyId = p.companyId;
  if (companyId === null) {
    // Bez planu `utworzOgloszenieModeratora` założy firmę `active` bez
    // abonamentu: niewidoczną w katalogu.
    const [plan] = await db
      .select({ id: plans.id })
      .from(plans)
      .innerJoin(categories, eq(categories.id, plans.categoryId))
      .where(and(eq(categories.slug, p.kategoria), eq(plans.code, "start")))
      .limit(1);
    if (!plan) return { ok: false, powod: "brak-planu" };

    const firma = await utworzOgloszenieModeratora(widz, {
      nazwa: p.nazwaFirmy,
      opis: opisDoKatalogu(p),
      cenaOd: p.cenaOd,
      pojemnoscMin: null,
      pojemnoscMax: null,
      kategoria: p.kategoria,
      cityId: p.cityId,
      telefon: null,
      nip: null,
      wlascicielEmail: null,
      opublikujOdRazu: true,
    });
    if (!firma.ok) return { ok: false, powod: firma.powod };
    companyId = firma.dane.id;
    await db
      .update(pozyskania)
      .set({ companyId, updatedAt: new Date() })
      .where(eq(pozyskania.id, p.id));
  }

  const [firma] = await db
    .select({ slug: companies.slug, kind: companies.kind })
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);
  if (!firma) throw new Error("opublikujPozyskanie: firma zniknęła po utworzeniu.");

  if (firma.kind === "service") {
    const maSzczegoly =
      p.zasiegKm !== null ||
      p.dojazd !== null ||
      p.stawkaKm !== null ||
      p.godzinWPakiecie !== null ||
      p.dodatkowaGodzina !== null ||
      p.materialPoTygodniach !== null ||
      p.fakturaVat !== null;
    if (maSzczegoly) {
      await db
        .insert(serviceDetails)
        .values({
          companyId,
          travelRadiusKm: p.zasiegKm,
          travelCost: p.dojazd,
          travelRate: p.stawkaKm,
          baseHours: p.godzinWPakiecie,
          extraHourPrice: p.dodatkowaGodzina,
          deliveryWeeks: p.materialPoTygodniach,
          vatInvoice: p.fakturaVat,
        })
        .onConflictDoNothing({ target: serviceDetails.companyId });
    }

    if (p.wCenie.length > 0) {
      const [istniejePozycja] = await db
        .select({ id: serviceIncludedItems.id })
        .from(serviceIncludedItems)
        .where(eq(serviceIncludedItems.companyId, companyId))
        .limit(1);
      if (!istniejePozycja) {
        await db
          .insert(serviceIncludedItems)
          .values(p.wCenie.map((label, position) => ({ companyId, position, label })));
      }
    }
  }

  const maImpreze = p.imprezaNazwa !== null && p.imprezaData !== null && p.okazja !== null;
  const imprezaPominieta = maImpreze && firma.kind !== "venue";

  let eventId = p.eventId;
  if (maImpreze && !imprezaPominieta && eventId === null) {
    const impreza = await utworzImprezeModeratora(widz, {
      companyId,
      nazwa: p.imprezaNazwa ?? "",
      okazja: p.okazja ?? "",
      innaOkazja: null,
      data: p.imprezaData ?? "",
      godzinaOd: (p.imprezaGodzinaOd ?? "").slice(0, 5),
      godzinaDo: p.imprezaGodzinaDo ? p.imprezaGodzinaDo.slice(0, 5) : null,
      cenaBiletu: p.imprezaCena,
      opis: p.imprezaOpis ?? "",
      dlaDoroslych: false,
    });
    if (!impreza.ok) return { ok: false, powod: impreza.powod };
    eventId = impreza.dane.id;
    await db
      .update(pozyskania)
      .set({ eventId, updatedAt: new Date() })
      .where(eq(pozyskania.id, p.id));
  }

  let slugImprezy: string | null = null;
  if (eventId !== null) {
    const [impreza] = await db
      .select({ slug: events.slug })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    slugImprezy = impreza?.slug ?? null;
  }

  const teraz = new Date();
  await db
    .update(pozyskania)
    .set({ status: "opublikowane", opublikowanoO: teraz, updatedAt: teraz })
    .where(and(eq(pozyskania.id, p.id), eq(pozyskania.status, "nowe")));

  return {
    ok: true,
    dane: {
      companyId,
      slugFirmy: firma.slug,
      slugImprezy,
      zdjecia: p.zdjecia,
      imprezaZdjecia: eventId === null ? [] : p.imprezaZdjecia,
      eventId,
      imprezaPominieta,
    },
  };
}
