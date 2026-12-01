/**
 * Pozyskania: firmy z publicznych ogłoszeń, od zebrania do publikacji.
 *
 * Cały SQL pozyskań mieszka tutaj, zgodnie z zasadą 3. Uprawnienia
 * rozstrzyga `mozeModerowac` z lib/permissions.ts.
 *
 * KAŻDA FUNKCJA PRZYJMUJE WIDZA JAKO PIERWSZY ARGUMENT i odmawia, zanim
 * dotknie pozostałych. Konwencji pilnuje tests/konwencja-zapytan.test.ts.
 *
 * DWA RODZAJE DOSTĘPU, celowo rozdzielone:
 *
 * 1. Moderator: zbiera, oznacza wysyłkę, publikuje. Przez `mozeModerowac`.
 * 2. Firma z linkiem: ogląda swój wpis i odpowiada. Nie ma konta, więc nie
 *    ma czego sprawdzać w `lib/permissions.ts`. Uprawnieniem jest token
 *    z linku, 32 losowe bajty. Funkcje tej grupy przepuszczają każdego
 *    widza z istniejącą gałęzią uprawnień, ale zwracają wyłącznie ten jeden
 *    wpis, na który wskazuje token, i nic poza nim.
 */
import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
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
  /** Akcja nie pasuje do obecnego stanu, np. publikacja bez zgody. */
  | "zly-stan"
  | "nie-znaleziono";

export type WynikPozyskania<T> = { ok: true; dane: T } | { ok: false; powod: OdmowaPozyskania };

/**
 * Token do linku podglądu. 32 bajty, zapis bezpieczny w adresie.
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
  zgodaUwagi: string | null;
  slugFirmy: string | null;
  utworzono: Date;
  wyslanoO: Date | null;
  zgodaO: Date | null;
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
      zgodaUwagi: pozyskania.zgodaUwagi,
      slugFirmy: companies.slug,
      utworzono: pozyskania.createdAt,
      wyslanoO: pozyskania.wyslanoO,
      zgodaO: pozyskania.zgodaO,
    })
    .from(pozyskania)
    .innerJoin(cities, eq(cities.id, pozyskania.cityId))
    .leftJoin(companies, eq(companies.id, pozyskania.companyId))
    .orderBy(desc(pozyskania.createdAt));

  return { ok: true, dane: wiersze };
}

/**
 * Zmiana stanu przez moderatora: wysyłka, wstrzymanie, przywrócenie.
 *
 * Przejścia są wypisane wprost. Wszystko, czego tu nie ma, jest odmową
 * `zly-stan`. W szczególności nie da się ręcznie ustawić zgody: zgodę
 * daje firma, klikając w swoim linku, i tylko wtedy zapisujemy jej chwilę.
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

  let nowy: StatusPozyskania;
  if (akcja === "oznacz-wyslane" && wiersz.status === "nowe") {
    nowy = "wyslane";
  } else if (akcja === "wstrzymaj" && (wiersz.status === "nowe" || wiersz.status === "wyslane")) {
    nowy = "wstrzymane";
  } else if (akcja === "przywroc" && wiersz.status === "wstrzymane") {
    nowy = wiersz.wyslanoO ? "wyslane" : "nowe";
  } else {
    return { ok: false, powod: "zly-stan" };
  }

  // Warunek na stary stan w samym UPDATE: dwa kliknięcia naraz nie przejdą oba.
  const zmienione = await db
    .update(pozyskania)
    .set({
      status: nowy,
      wyslanoO: akcja === "oznacz-wyslane" ? teraz : wiersz.wyslanoO,
      updatedAt: teraz,
    })
    .where(and(eq(pozyskania.id, pozyskanieId), eq(pozyskania.status, wiersz.status)))
    .returning({ status: pozyskania.status });

  if (zmienione.length === 0) return { ok: false, powod: "zly-stan" };
  return { ok: true, dane: { status: nowy } };
}

/** Co widzi firma na stronie podglądu. */
export type PodgladPozyskania = {
  status: StatusPozyskania;
  nazwaFirmy: string;
  kategoria: string;
  miejscowosc: string;
  adres: string | null;
  telefon: string | null;
  www: string | null;
  opisFirmy: string;
  zrodloUrl: string;
  okazja: string | null;
  imprezaNazwa: string | null;
  imprezaData: string | null;
  imprezaGodzinaOd: string | null;
  imprezaGodzinaDo: string | null;
  imprezaCena: number | null;
  imprezaOpis: string | null;
  zdjecia: string[];
  slugFirmy: string | null;
  /** Czy na tej stronie wolno teraz odpowiedzieć. */
  czekaNaOdpowiedz: boolean;
};

/** Stany, w których link w ogóle coś pokazuje. Wstrzymane i odrzucone: nie. */
const STANY_WIDOCZNE: StatusPozyskania[] = ["nowe", "wyslane", "zgoda", "opublikowane"];

/**
 * Podgląd wpisu pod tokenem.
 *
 * Adres e-mail firmy celowo nie wychodzi: podgląd nie jest miejscem, w którym
 * ktoś, komu przekazano link, ma poznać skrzynkę, z którą korespondujemy.
 */
export async function pobierzPodgladPozyskania(
  widz: Widz,
  token: string,
): Promise<PodgladPozyskania | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzPodgladPozyskania");

  const [wiersz] = await db
    .select({
      status: pozyskania.status,
      nazwaFirmy: pozyskania.nazwaFirmy,
      kategoria: categories.name,
      miejscowosc: cities.name,
      adres: pozyskania.adres,
      telefon: pozyskania.telefon,
      www: pozyskania.www,
      opisFirmy: pozyskania.opisFirmy,
      zrodloUrl: pozyskania.zrodloUrl,
      okazja: eventTypes.name,
      imprezaNazwa: pozyskania.imprezaNazwa,
      imprezaData: pozyskania.imprezaData,
      imprezaGodzinaOd: pozyskania.imprezaGodzinaOd,
      imprezaGodzinaDo: pozyskania.imprezaGodzinaDo,
      imprezaCena: pozyskania.imprezaCena,
      imprezaOpis: pozyskania.imprezaOpis,
      zdjecia: pozyskania.zdjecia,
      slugFirmy: companies.slug,
    })
    .from(pozyskania)
    .innerJoin(cities, eq(cities.id, pozyskania.cityId))
    .leftJoin(categories, eq(categories.slug, pozyskania.kategoria))
    .leftJoin(eventTypes, eq(eventTypes.slug, pozyskania.okazja))
    .leftJoin(companies, eq(companies.id, pozyskania.companyId))
    .where(and(eq(pozyskania.token, token), inArray(pozyskania.status, STANY_WIDOCZNE)))
    .limit(1);

  if (!wiersz) return null;

  return {
    ...wiersz,
    kategoria: wiersz.kategoria ?? "",
    czekaNaOdpowiedz: wiersz.status === "wyslane",
  };
}

/**
 * Odpowiedź firmy z linku: zgoda albo odmowa.
 *
 * Działa wyłącznie w stanie `wyslane`. Przed wysyłką link zna tylko
 * moderator, a jego kliknięcie w podglądzie nie może zostać zapisane
 * jako zgoda firmy. Ponowna ta sama odpowiedź jest bez skutku i kończy się
 * sukcesem, bo podwójne kliknięcie nie jest błędem człowieka.
 */
export async function zapiszOdpowiedzFirmy(
  widz: Widz,
  token: string,
  odpowiedz: "zgoda" | "odmowa",
  uwagi: string | null,
): Promise<WynikPozyskania<{ status: StatusPozyskania }>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszOdpowiedzFirmy");

  const teraz = new Date();
  const zmienione = await db
    .update(pozyskania)
    .set(
      odpowiedz === "zgoda"
        ? { status: "zgoda", zgodaO: teraz, zgodaUwagi: uwagi, updatedAt: teraz }
        : { status: "odmowa", odmowaO: teraz, zgodaUwagi: uwagi, updatedAt: teraz },
    )
    .where(and(eq(pozyskania.token, token), eq(pozyskania.status, "wyslane")))
    .returning({ status: pozyskania.status });

  if (zmienione[0]) return { ok: true, dane: { status: zmienione[0].status } };

  const [obecny] = await db
    .select({ status: pozyskania.status })
    .from(pozyskania)
    .where(eq(pozyskania.token, token))
    .limit(1);
  if (!obecny) return { ok: false, powod: "nie-znaleziono" };

  const juzOdpowiedziano =
    (odpowiedz === "zgoda" && (obecny.status === "zgoda" || obecny.status === "opublikowane")) ||
    (odpowiedz === "odmowa" && obecny.status === "odmowa");
  if (juzOdpowiedziano) return { ok: true, dane: { status: obecny.status } };

  return { ok: false, powod: "zly-stan" };
}

/** Co zostało utworzone przy publikacji. Zdjęcia kopiuje akcja, bo wymaga sieci. */
export type OpublikowanePozyskanie = {
  companyId: string;
  slugFirmy: string;
  slugImprezy: string | null;
  zdjecia: string[];
  /** Impreza pominięta, bo firma nie jest lokalem. */
  imprezaPominieta: boolean;
};

/**
 * Publikacja po zgodzie: firma w katalogu i jej impreza.
 *
 * Firma wchodzi jako `active` z darmowym abonamentem (decyzja 010), tak
 * samo jak przy ręcznym dodaniu z zaznaczonym „opublikuj od razu”. Dopiero
 * wtedy jest w katalogu, a jej impreza w zapowiedziach: oba zapytania
 * wymagają stanu `active` i trwającego abonamentu. `draft` dałby wezwanie
 * do przejęcia, ale nie dałby widoczności, a po widoczność firma się zgodziła.
 *
 * Właścicielem zostaje moderator, dopóki firma nie przejmie profilu.
 * Nie zakładamy jej konta za nią.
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
  if (p.status !== "zgoda") return { ok: false, powod: "zly-stan" };

  let companyId = p.companyId;
  if (companyId === null) {
    const firma = await utworzOgloszenieModeratora(widz, {
      nazwa: p.nazwaFirmy,
      opis: p.opisFirmy,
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
    .where(and(eq(pozyskania.id, p.id), eq(pozyskania.status, "zgoda")));

  return {
    ok: true,
    dane: { companyId, slugFirmy: firma.slug, slugImprezy, zdjecia: p.zdjecia, imprezaPominieta },
  };
}
