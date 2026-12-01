/**
 * Pozyskania: firmy z publicznych ogłoszeń, od zebrania do publikacji.
 *
 * Cały SQL pozyskań mieszka tutaj, zgodnie z zasadą 3. Uprawnienia
 * rozstrzyga `mozeModerowac` z lib/permissions.ts.
 *
 * KAŻDA FUNKCJA PRZYJMUJE WIDZA JAKO PIERWSZY ARGUMENT i odmawia, zanim
 * dotknie pozostałych. Konwencji pilnuje tests/konwencja-zapytan.test.ts.
 *
 * PRZEBIEG. Moderator zbiera wpis, publikuje go od razu jako gotową ofertę
 * w katalogu, a potem pisze do firmy z linkiem /podglad/<token>.
 *
 * DWA RODZAJE DOSTĘPU, celowo rozdzielone:
 *
 * 1. Moderator: zbiera, publikuje, oznacza wysyłkę. Przez `mozeModerowac`.
 * 2. Firma z linkiem: widzi swój wpis i może poprosić o jego usunięcie.
 *    Nie ma konta, więc nie ma czego sprawdzać w `lib/permissions.ts`.
 *    Uprawnieniem jest token z linku, 32 losowe bajty. Funkcje tej grupy
 *    przepuszczają każdego widza z istniejącą gałęzią uprawnień, ale
 *    dotykają wyłącznie tego jednego wpisu, na który wskazuje token.
 */
import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema/abonament";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { categories, companies, eventTypes } from "@/lib/db/schema/katalog";
import { pozyskania, type StatusPozyskania } from "@/lib/db/schema/pozyskania";
import {
  mozeModerowac,
  type PowodOdmowy,
  upewnijSieZeGalazUprawnienIstnieje,
  type Widz,
} from "@/lib/permissions";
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
  | "nieznana-miejscowosc"
  /**
   * Kategoria nie ma planu „start”. Firma `active` bez abonamentu nie jest
   * widoczna nigdzie, więc publikacja dałaby wpis, którego nikt nie zobaczy.
   */
  | "brak-planu"
  /** Akcja nie pasuje do obecnego stanu, np. mail o wpisie przed publikacją. */
  | "zly-stan"
  | "nie-znaleziono";

export type WynikPozyskania<T> = { ok: true; dane: T } | { ok: false; powod: OdmowaPozyskania };

/**
 * Token do linku dla firmy. 32 bajty, zapis bezpieczny w adresie.
 * Nieeksportowany: moduł zapytań eksportuje wyłącznie funkcje z widzem.
 */
function nowyToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Wiersz listy w panelu moderacji. */
export type PozyskanieDlaModeratora = {
  id: string;
  token: string;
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
  uwagiFirmy: string | null;
  slugFirmy: string | null;
  slugImprezy: string | null;
  utworzono: Date;
  opublikowanoO: Date | null;
  wyslanoO: Date | null;
  usunietoO: Date | null;
};

/** Dodanie pozyskania przez moderatora, z formularza albo z importu. */
export async function utworzPozyskanie(
  widz: Widz,
  dane: DaneNowegoPozyskania,
): Promise<WynikPozyskania<{ id: string; token: string }>> {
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

  const token = nowyToken();
  const [wstawione] = await db
    .insert(pozyskania)
    .values({
      token,
      zrodloUrl: dane.zrodloUrl,
      nazwaFirmy: dane.nazwaFirmy,
      kategoria: dane.kategoria,
      cityId: dane.cityId,
      adres: dane.adres,
      email: dane.email,
      telefon: dane.telefon,
      www: dane.www,
      opisFirmy: dane.opisFirmy,
      okazja: dane.okazja,
      imprezaNazwa: dane.imprezaNazwa,
      imprezaData: dane.imprezaData,
      imprezaGodzinaOd: dane.imprezaGodzinaOd,
      imprezaGodzinaDo: dane.imprezaGodzinaDo,
      imprezaCena: dane.imprezaCena,
      imprezaOpis: dane.imprezaOpis,
      zdjecia: dane.zdjecia,
      dodalUserId: widz.userId,
    })
    // Unikalność adresu źródła rozstrzyga baza, nie sprawdzenie przed zapisem:
    // dwa równoległe importy tego samego pliku przeszłyby przez sprawdzenie oba.
    .onConflictDoNothing({ target: pozyskania.zrodloUrl })
    .returning({ id: pozyskania.id, token: pozyskania.token });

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
      token: pozyskania.token,
      status: pozyskania.status,
      zrodloUrl: pozyskania.zrodloUrl,
      nazwaFirmy: pozyskania.nazwaFirmy,
      kategoria: pozyskania.kategoria,
      miejscowosc: cities.name,
      email: pozyskania.email,
      telefon: pozyskania.telefon,
      imprezaNazwa: pozyskania.imprezaNazwa,
      imprezaData: pozyskania.imprezaData,
      liczbaZdjec: sql<number>`cardinality(${pozyskania.zdjecia})`,
      uwagiFirmy: pozyskania.uwagiFirmy,
      slugFirmy: companies.slug,
      slugImprezy: events.slug,
      utworzono: pozyskania.createdAt,
      opublikowanoO: pozyskania.opublikowanoO,
      wyslanoO: pozyskania.wyslanoO,
      usunietoO: pozyskania.usunietoO,
    })
    .from(pozyskania)
    .innerJoin(cities, eq(cities.id, pozyskania.cityId))
    .leftJoin(companies, eq(companies.id, pozyskania.companyId))
    .leftJoin(events, eq(events.id, pozyskania.eventId))
    .orderBy(desc(pozyskania.createdAt));

  return { ok: true, dane: wiersze };
}

/**
 * Zmiana stanu przez moderatora: mail wysłany, wstrzymanie, przywrócenie.
 *
 * Przejścia są wypisane wprost. Wszystko, czego tu nie ma, jest odmową
 * `zly-stan`. Mail oznaczamy tylko przy wpisie opublikowanym: piszemy
 * o wpisie, który już jest w katalogu.
 */
export async function zmienStanPozyskania(
  widz: Widz,
  pozyskanieId: string,
  akcja: "oznacz-wyslane" | "wstrzymaj" | "przywroc",
): Promise<WynikPozyskania<{ status: StatusPozyskania }>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const teraz = new Date();
  const [wiersz] = await db
    .select({ status: pozyskania.status, wyslanoO: pozyskania.wyslanoO })
    .from(pozyskania)
    .where(eq(pozyskania.id, pozyskanieId))
    .limit(1);
  if (!wiersz) return { ok: false, powod: "nie-znaleziono" };

  if (akcja === "oznacz-wyslane") {
    if (wiersz.status !== "opublikowane" || wiersz.wyslanoO !== null) {
      return { ok: false, powod: "zly-stan" };
    }
    const zmienione = await db
      .update(pozyskania)
      .set({ wyslanoO: teraz, updatedAt: teraz })
      .where(
        and(
          eq(pozyskania.id, pozyskanieId),
          eq(pozyskania.status, "opublikowane"),
          sql`${pozyskania.wyslanoO} is null`,
        ),
      )
      .returning({ status: pozyskania.status });
    if (zmienione.length === 0) return { ok: false, powod: "zly-stan" };
    return { ok: true, dane: { status: "opublikowane" } };
  }

  let nowy: StatusPozyskania;
  if (akcja === "wstrzymaj" && wiersz.status === "nowe") nowy = "wstrzymane";
  else if (akcja === "przywroc" && wiersz.status === "wstrzymane") nowy = "nowe";
  else return { ok: false, powod: "zly-stan" };

  // Warunek na stary stan w samym UPDATE: dwa kliknięcia naraz nie przejdą oba.
  const zmienione = await db
    .update(pozyskania)
    .set({ status: nowy, updatedAt: teraz })
    .where(and(eq(pozyskania.id, pozyskanieId), eq(pozyskania.status, wiersz.status)))
    .returning({ status: pozyskania.status });

  if (zmienione.length === 0) return { ok: false, powod: "zly-stan" };
  return { ok: true, dane: { status: nowy } };
}

/** Co widzi firma na stronie ze swojego linku. */
export type WpisDlaFirmy = {
  status: StatusPozyskania;
  nazwaFirmy: string;
  miejscowosc: string;
  imprezaNazwa: string | null;
  slugFirmy: string | null;
  slugImprezy: string | null;
  /** Czy wpis jest w katalogu i można poprosić o jego usunięcie. */
  moznaUsunac: boolean;
};

/**
 * Wpis pod tokenem, z punktu widzenia firmy.
 *
 * Link działa dla wpisów opublikowanych i usuniętych na prośbę. Wpis
 * nieopublikowany albo wstrzymany nie istnieje dla firmy: mail o nim nie
 * mógł jeszcze wyjść.
 */
export async function pobierzWpisDlaFirmy(widz: Widz, token: string): Promise<WpisDlaFirmy | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzWpisDlaFirmy");

  const [wiersz] = await db
    .select({
      status: pozyskania.status,
      nazwaFirmy: pozyskania.nazwaFirmy,
      miejscowosc: cities.name,
      imprezaNazwa: pozyskania.imprezaNazwa,
      slugFirmy: companies.slug,
      slugImprezy: events.slug,
    })
    .from(pozyskania)
    .innerJoin(cities, eq(cities.id, pozyskania.cityId))
    .leftJoin(companies, eq(companies.id, pozyskania.companyId))
    .leftJoin(events, eq(events.id, pozyskania.eventId))
    .where(
      and(eq(pozyskania.token, token), inArray(pozyskania.status, ["opublikowane", "usuniete"])),
    )
    .limit(1);

  if (!wiersz) return null;
  return { ...wiersz, moznaUsunac: wiersz.status === "opublikowane" };
}

/**
 * Prośba firmy o usunięcie wpisu, z linku.
 *
 * Profil znika od razu: firma dostaje stan `suspended`, który katalog,
 * wyszukiwarka i zapowiedzi imprez pomijają. Nie czekamy na moderatora,
 * bo firma, która nie chce być w katalogu, nie powinna w nim zostać ani
 * godziny dłużej. Nic nie jest kasowane (zasada 5): moderator widzi prośbę
 * w panelu razem z uwagami.
 *
 * Zawieszamy wyłącznie firmę utworzoną z tego pozyskania i tylko wtedy,
 * gdy jej właścicielem jest nadal moderator. Firma, która przejęła profil,
 * zarządza nim sama, a stary link nie może jej go zawiesić.
 */
export async function zglosUsuniecieWpisu(
  widz: Widz,
  token: string,
  uwagi: string | null,
): Promise<WynikPozyskania<{ status: StatusPozyskania }>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zglosUsuniecieWpisu");

  const teraz = new Date();
  return db.transaction(async (tx) => {
    const [zmienione] = await tx
      .update(pozyskania)
      .set({ status: "usuniete", usunietoO: teraz, uwagiFirmy: uwagi, updatedAt: teraz })
      .where(and(eq(pozyskania.token, token), eq(pozyskania.status, "opublikowane")))
      .returning({ companyId: pozyskania.companyId, dodalUserId: pozyskania.dodalUserId });

    if (!zmienione) {
      const [obecny] = await tx
        .select({ status: pozyskania.status })
        .from(pozyskania)
        .where(eq(pozyskania.token, token))
        .limit(1);
      if (!obecny) return { ok: false, powod: "nie-znaleziono" } as const;
      // Podwójne kliknięcie nie jest błędem człowieka.
      if (obecny.status === "usuniete") return { ok: true, dane: { status: "usuniete" } } as const;
      return { ok: false, powod: "zly-stan" } as const;
    }

    if (zmienione.companyId !== null) {
      await tx
        .update(companies)
        .set({ status: "suspended", updatedAt: teraz })
        .where(
          and(
            eq(companies.id, zmienione.companyId),
            eq(companies.ownerUserId, zmienione.dodalUserId),
          ),
        );
    }

    return { ok: true, dane: { status: "usuniete" } } as const;
  });
}

/** Co zostało utworzone przy publikacji. */
export type OpublikowanePozyskanie = {
  companyId: string;
  slugFirmy: string;
  slugImprezy: string | null;
  /** Impreza pominięta, bo firma nie jest lokalem. */
  imprezaPominieta: boolean;
};

/** Domena źródła do dopisku o pochodzeniu danych. */
function domena(adres: string): string {
  try {
    return new URL(adres).hostname.replace(/^www\./, "");
  } catch {
    return adres;
  }
}

/**
 * Opis firmy w katalogu: opis z ogłoszenia plus dane kontaktowe i źródło.
 *
 * Kontakt idzie do opisu, bo profil nie ma osobnych pól na adres i telefon,
 * a klient szukający Sylwestra ma od razu wiedzieć, jak zarezerwować.
 * Dopisek o źródle mówi, skąd są informacje, dopóki firma nie przejmie profilu.
 */
function opisDoKatalogu(p: {
  opisFirmy: string;
  adres: string | null;
  telefon: string | null;
  www: string | null;
  zrodloUrl: string;
}): string {
  const kontakt = [
    p.adres ? `Adres: ${p.adres}` : null,
    p.telefon ? `Telefon: ${p.telefon}` : null,
    p.www ? `Strona: ${p.www}` : null,
  ].filter((w): w is string => w !== null);

  return [
    p.opisFirmy,
    kontakt.length > 0 ? kontakt.join("\n") : null,
    `Informacje na podstawie ogłoszenia w serwisie ${domena(p.zrodloUrl)}.`,
  ]
    .filter((w): w is string => w !== null)
    .join("\n\n");
}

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
      cenaOd: null,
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

  return { ok: true, dane: { companyId, slugFirmy: firma.slug, slugImprezy, imprezaPominieta } };
}
