/**
 * Imprezy organizowane przez lokale.
 *
 * Cały SQL imprez mieszka tutaj, zgodnie z zasadą 3. Każda funkcja
 * przyjmuje widza jako pierwszy argument i odmawia, zanim dotknie
 * pozostałych; pilnuje tego tests/konwencja-zapytan.test.ts.
 *
 * DWIE BARIERY STOJĄ MIĘDZY IMPREZĄ A GOŚCIEM i obie są konieczne:
 *
 *   1. Impreza przeszła moderację. Ta sama kolejka co firmy, rodzaj
 *      zgłoszenia `event`.
 *   2. Lokal, który ją organizuje, jest widoczny w katalogu. Impreza
 *      zawieszonej sali nie ma się gdzie odbyć, a wpis o niej prowadziłby
 *      pod profil zwracający 404.
 *
 * Druga bariera bywa pomijana jako „przecież moderacja to złapie” i to
 * jest błąd: moderacja ocenia imprezę w chwili zgłoszenia, a zawieszenie
 * lokalu przychodzi później.
 */
import { and, asc, eq, exists, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import {
  czyOkazjaImprezyOtwartej,
  OKAZJA_INNA,
  OKAZJE_IMPREZ_DOZWOLONE_SLOGI,
} from "@/content/okazje";
import { db } from "@/lib/db";
import type { Wynik } from "@/lib/db/queries/wynik";
import { subscriptions } from "@/lib/db/schema/abonament";
import { cities } from "@/lib/db/schema/geografia";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers, eventTypes } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import {
  mozeEdytowacProfil,
  upewnijSieZeGalazUprawnienIstnieje,
  type Widz,
} from "@/lib/permissions";
import { adresZdjecia } from "@/lib/zdjecia/skladowanie";

/** Impreza w zapowiedziach, gotowa do pokazania. */
export type ImprezaPubliczna = {
  slug: string;
  nazwa: string;
  okazja: string;
  /** Slug ze słownika, także gdy `okazja` jest wpisana własnymi słowami. */
  okazjaSlug: string;
  data: string;
  godzinaOd: string;
  godzinaDo: string | null;
  /** `null` znaczy wstęp wolny, chyba że `cenaUOrganizatora`. */
  cenaBiletuGrosze: number | null;
  /**
   * Ceny nie znamy: imprezę wpisał import z ogłoszenia, które ceny nie
   * podało. Wtedy pusta cena nie znaczy „wstęp wolny”, tylko „zapytaj lokal”.
   * Właściciel, który sam zostawia cenę pustą, mówi, że wstęp jest wolny.
   */
  cenaUOrganizatora: boolean;
  opis: string;
  dlaDoroslych: boolean;
  lokal: {
    slug: string;
    nazwa: string;
    miejscowosc: string;
    miejscowoscSlug: string;
    powiat: string;
    /** Czy lokal podał stronę, czyli czy jest dokąd przejść z karty imprezy. */
    maStrone: boolean;
  };
  /**
   * Zdjęcia lokalu, od głównego, najwyżej trzy. Impreza nie ma własnych
   * zdjęć: pokazujemy salę, w której się odbędzie. Pusta lista znaczy,
   * że lokal nie dodał żadnego.
   */
  zdjecia: string[];
};

export type KryteriaImprez = {
  okazja: string | null;
  miejscowosc: string | null;
  od: string | null;
  do: string | null;
};

/**
 * Warunek „impreza jest widoczna”: przeszła moderację, a jej lokal jest
 * w katalogu. Jedno miejsce na obie bariery, bo rozpisane po zapytaniach
 * zostaną pominięte w którymś z nich.
 */
function jestWidoczna() {
  return and(
    exists(
      db
        .select({ jeden: sql`1` })
        .from(moderationSubmissions)
        .where(
          and(
            eq(moderationSubmissions.subjectKind, "event"),
            eq(moderationSubmissions.subjectId, events.id),
            eq(moderationSubmissions.status, "approved"),
          ),
        ),
    ),
    eq(companies.status, "active"),
    exists(
      db
        .select({ jeden: sql`1` })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.companyId, companies.id),
            eq(subscriptions.status, "active"),
            // Czas liczy baza, nie Node. Tak samo jak w katalogu.
            sql`${subscriptions.expiresAt} > now()`,
          ),
        ),
    ),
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
  );
}

/** Nazwa okazji: własna wygrywa ze słownikową, jak przy zleceniach. */
const nazwaOkazji = sql<string>`coalesce(${events.customEventName}, ${eventTypes.name})`;

/*
 * Cena nieznana: pusta i impreza powstała z pozyskania. Po wierszu
 * pozyskania, a nie po właścicielu firmy, bo to pozyskanie wie, że cena
 * pochodzi z cudzego ogłoszenia, a nie od lokalu.
 */
const cenaUOrganizatora = sql<boolean>`(${events.ticketPrice} is null and exists (
  select 1 from pozyskania pz where pz.event_id = ${events.id}
))`;

/** Ile zdjęć dostaje impreza. Tyle mieści nagłówek strony imprezy. */
const ZDJEC_IMPREZY = 3;

/*
 * Najpierw zdjęcia samej imprezy (plakat), potem lokalu. Plakaty innych
 * imprez tego lokalu nie wchodzą.
 *
 * Podzapytaniem, tak jak zdjęcie główne w katalogu: złączenie
 * zwielokrotniłoby wiersz imprezy, a osobne zapytanie na imprezę znaczyłoby
 * tyle zapytań, ile kafelków w zapowiedziach.
 */
const sciezkiZdjecImprezy = sql<string[]>`coalesce((
  select array_agg(z.path order by z.lokalu, z.position)
  from (
    select p.path, p.position, p.event_id is null as lokalu
    from company_photos p
    where p.company_id = ${companies.id} and p.archived_at is null
      and (p.event_id is null or p.event_id = ${events.id})
    order by lokalu asc, p.position asc
    limit ${sql.raw(String(ZDJEC_IMPREZY))}
  ) z
), '{}')`;

/**
 * Czy lokal podał adres swojej strony.
 *
 * Potrzebne tu, bo karta imprezy jest miejscem o najwyższej intencji w całym
 * serwisie: ktoś czyta o konkretnym sylwestrze z ceną. Przycisk „Strona
 * wydarzenia” ma się tam pokazać tylko wtedy, gdy jest dokąd prowadzić,
 * a sam adres pobiera dopiero endpoint /wyjscie, już przy kliknięciu.
 *
 * Podzapytaniem, nie złączeniem: z jednej firmy mogło wyjść kilka
 * opublikowanych pozyskań, a złączenie zwielokrotniłoby wiersz imprezy.
 */
const lokalMaStrone = sql<boolean>`exists (
  select 1 from pozyskania p
  where p.company_id = ${companies.id}
    and p.opublikowano_o is not null
    and p.www is not null
    and p.www <> ''
)`;

/**
 * Zapowiedziane imprezy, od najbliższej.
 *
 * Imprezy z przeszłości nie wchodzą: zapowiedź wczorajszej imprezy nie jest
 * zapowiedzią. Granicą jest dzisiejsza data liczona przez bazę, nie przez
 * Node, żeby nie było dwóch zegarów.
 */
export async function pobierzImprezy(
  widz: Widz,
  kryteria: KryteriaImprez,
): Promise<ImprezaPubliczna[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzImprezy");

  const warunki = [
    jestWidoczna(),
    isNull(events.withdrawnAt),
    sql`${events.eventDate} >= current_date`,
    inArray(eventTypes.slug, [...OKAZJE_IMPREZ_DOZWOLONE_SLOGI]),
  ];

  if (kryteria.okazja !== null) warunki.push(eq(eventTypes.slug, kryteria.okazja));
  if (kryteria.od !== null) warunki.push(gte(events.eventDate, kryteria.od));
  if (kryteria.do !== null) warunki.push(lte(events.eventDate, kryteria.do));
  if (kryteria.miejscowosc !== null) {
    warunki.push(eq(cities.slug, kryteria.miejscowosc));
  }

  const wiersze = await db
    .select({
      slug: events.slug,
      nazwa: events.name,
      okazja: nazwaOkazji,
      okazjaSlug: eventTypes.slug,
      data: events.eventDate,
      godzinaOd: events.startsAt,
      godzinaDo: events.endsAt,
      cenaBiletuGrosze: events.ticketPrice,
      cenaUOrganizatora,
      opis: events.description,
      dlaDoroslych: events.adultsOnly,
      lokalSlug: companies.slug,
      lokalNazwa: companies.name,
      miejscowosc: cities.name,
      miejscowoscSlug: cities.slug,
      powiat: cities.powiat,
      sciezkiZdjec: sciezkiZdjecImprezy,
      lokalMaStrone,
    })
    .from(events)
    .innerJoin(companies, eq(companies.id, events.companyId))
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(eventTypes, eq(eventTypes.id, events.eventTypeId))
    .where(and(...warunki))
    /*
     * W obrębie jednego dnia najpierw imprezy z ceną. Przed Sylwestrem
     * prawie wszystkie imprezy mają tę samą datę, więc sama data i godzina
     * ustawiały na górze listy karty z napisem „cena u organizatora”,
     * czyli te, które mówią klientowi najmniej.
     */
    .orderBy(
      asc(events.eventDate),
      sql`${events.ticketPrice} is null`,
      asc(events.startsAt),
      asc(events.name),
    );

  return wiersze.map(doImprezy);
}

/** Jedna impreza po slugu. `null`, gdy jej nie ma albo nie jest widoczna. */
export async function pobierzImpreze(widz: Widz, slug: string): Promise<ImprezaPubliczna | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzImpreze");

  const [wiersz] = await db
    .select({
      slug: events.slug,
      nazwa: events.name,
      okazja: nazwaOkazji,
      okazjaSlug: eventTypes.slug,
      data: events.eventDate,
      godzinaOd: events.startsAt,
      godzinaDo: events.endsAt,
      cenaBiletuGrosze: events.ticketPrice,
      cenaUOrganizatora,
      opis: events.description,
      dlaDoroslych: events.adultsOnly,
      lokalSlug: companies.slug,
      lokalNazwa: companies.name,
      miejscowosc: cities.name,
      miejscowoscSlug: cities.slug,
      powiat: cities.powiat,
      sciezkiZdjec: sciezkiZdjecImprezy,
      lokalMaStrone,
    })
    .from(events)
    .innerJoin(companies, eq(companies.id, events.companyId))
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(eventTypes, eq(eventTypes.id, events.eventTypeId))
    /*
     * Bez warunku na datę, w przeciwieństwie do listy. Impreza, która się
     * odbyła, zostaje pod swoim adresem: link z zaproszenia albo z mediów
     * społecznościowych ma prowadzić do opisu, a nie do 404. Z zapowiedzi
     * znika, bo zapowiedź dotyczy przyszłości.
     */
    .where(and(eq(events.slug, slug), jestWidoczna(), isNull(events.withdrawnAt)))
    .limit(1);

  return wiersz ? doImprezy(wiersz) : null;
}

/**
 * Zapowiedziane imprezy jednego lokalu, do jego profilu.
 *
 * Te same bariery co w zapowiedziach, bo profil jest publiczny: impreza
 * czekająca na moderację nie może wyjść na profilu tylnymi drzwiami.
 * Limit trzyma sekcję na profilu krótką. Pełna lista żyje w zapowiedziach.
 */
export async function pobierzImprezyLokalu(
  widz: Widz,
  slugLokalu: string,
): Promise<ImprezaPubliczna[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzImprezyLokalu");

  const wiersze = await db
    .select({
      slug: events.slug,
      nazwa: events.name,
      okazja: nazwaOkazji,
      okazjaSlug: eventTypes.slug,
      data: events.eventDate,
      godzinaOd: events.startsAt,
      godzinaDo: events.endsAt,
      cenaBiletuGrosze: events.ticketPrice,
      cenaUOrganizatora,
      opis: events.description,
      dlaDoroslych: events.adultsOnly,
      lokalSlug: companies.slug,
      lokalNazwa: companies.name,
      miejscowosc: cities.name,
      miejscowoscSlug: cities.slug,
      powiat: cities.powiat,
      sciezkiZdjec: sciezkiZdjecImprezy,
      lokalMaStrone,
    })
    .from(events)
    .innerJoin(companies, eq(companies.id, events.companyId))
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(eventTypes, eq(eventTypes.id, events.eventTypeId))
    .where(
      and(
        jestWidoczna(),
        isNull(events.withdrawnAt),
        eq(companies.slug, slugLokalu),
        sql`${events.eventDate} >= current_date`,
        inArray(eventTypes.slug, [...OKAZJE_IMPREZ_DOZWOLONE_SLOGI]),
      ),
    )
    .orderBy(asc(events.eventDate), asc(events.startsAt))
    .limit(6);

  return wiersze.map(doImprezy);
}

/** Imprezy tego lokalu, do panelu firmy. Także te czekające na akceptację. */
export async function pobierzImprezyFirmy(
  widz: Widz,
  companyId: string,
): Promise<Wynik<ImprezaWPanelu[]>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzImprezyFirmy");

  const dostep = await czlonekLokalu(widz, companyId);
  /*
   * „Nie lokal” zwijamy tu do braku dostępu, bo panel pyta o imprezy
   * firmy, która ich mieć nie może, i odpowiedź „to nie lokal” nic mu
   * nie daje. Przy dodawaniu imprezy rozróżnienie ma sens i tam zostaje.
   */
  if (!dostep.ok) return { ok: false, powod: "brak-dostepu" };

  const wiersze = await db
    .select({
      id: events.id,
      slug: events.slug,
      nazwa: events.name,
      okazja: nazwaOkazji,
      okazjaSlug: eventTypes.slug,
      data: events.eventDate,
      godzinaOd: events.startsAt,
      godzinaDo: events.endsAt,
      cenaBiletuGrosze: events.ticketPrice,
      opis: events.description,
      dlaDoroslych: events.adultsOnly,
      innaOkazja: events.customEventName,
      zdjecia: sql<{ id: string; sciezka: string }[]>`coalesce((
        select json_agg(json_build_object('id', p.id, 'sciezka', p.path) order by p.position)
        from company_photos p
        where p.event_id = ${events.id} and p.archived_at is null
      ), '[]')`,
      /*
       * Stan moderacji liczony podzapytaniem, a nie złączeniem: zgłoszeń
       * na jedną imprezę bywa kilka, bo odrzucona wraca poprawiona.
       * Złączenie zwielokrotniłoby wiersz imprezy.
       */
      zaakceptowana: sql<boolean>`exists (
        select 1 from ${moderationSubmissions}
        where ${moderationSubmissions.subjectKind} = 'event'
          and ${moderationSubmissions.subjectId} = ${events.id}
          and ${moderationSubmissions.status} = 'approved'
      )`,
    })
    .from(events)
    .innerJoin(eventTypes, eq(eventTypes.id, events.eventTypeId))
    .where(and(eq(events.companyId, companyId), isNull(events.withdrawnAt)))
    .orderBy(asc(events.eventDate));

  return { ok: true, dane: wiersze };
}

export type ImprezaWPanelu = {
  id: string;
  slug: string;
  nazwa: string;
  okazja: string;
  /** Slug ze słownika, także gdy `okazja` jest wpisana własnymi słowami. */
  okazjaSlug: string;
  data: string;
  godzinaOd: string;
  godzinaDo: string | null;
  cenaBiletuGrosze: number | null;
  opis: string;
  dlaDoroslych: boolean;
  innaOkazja: string | null;
  zdjecia: { id: string; sciezka: string }[];
  zaakceptowana: boolean;
};

export type OdmowaImprezy =
  | "brak-dostepu"
  | "nieznana-okazja"
  | "niezgodna-wlasna-okazja"
  | "juz-istnieje"
  | "nie-znaleziono"
  | "nie-lokal";

export type DaneImprezy = {
  nazwa: string;
  okazja: string;
  innaOkazja: string | null;
  data: string;
  godzinaOd: string;
  godzinaDo: string | null;
  cenaBiletu: number | null;
  opis: string;
  dlaDoroslych: boolean;
};

/**
 * Dodanie imprezy przez lokal.
 *
 * Firmy nie bierzemy z wejścia: przychodzi z członkostwa zalogowanego
 * człowieka. Identyfikator przysłany formularzem pozwoliłby dopisać
 * imprezę do cudzej sali.
 */
export async function utworzImpreze(
  widz: Widz,
  companyId: string,
  dane: DaneImprezy,
): Promise<{ ok: true; dane: { id: string; slug: string } } | { ok: false; powod: OdmowaImprezy }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "utworzImpreze");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok)
    return { ok: false, powod: dostep.powod === "nie-lokal" ? "nie-lokal" : "brak-dostepu" };

  const okazja = await rozstrzygnijOkazje(dane);
  if (!okazja.ok) return okazja;
  const { wlasnaNazwa } = okazja;

  if (await istniejeTakaSama(companyId, dane)) return { ok: false, powod: "juz-istnieje" };

  const slug = await wolnySlugImprezy(dane.nazwa, dane.data);

  const [wstawiona] = await db
    .insert(events)
    .values({
      companyId,
      slug,
      name: dane.nazwa,
      eventTypeId: okazja.eventTypeId,
      customEventName: wlasnaNazwa,
      eventDate: dane.data,
      startsAt: dane.godzinaOd,
      endsAt: dane.godzinaDo,
      ticketPrice: dane.cenaBiletu,
      description: dane.opis,
      adultsOnly: dane.dlaDoroslych,
    })
    .returning({ id: events.id, slug: events.slug });

  if (!wstawiona) throw new Error("utworzImpreze: zapis nie zwrócił wiersza.");

  return { ok: true, dane: wstawiona };
}

/**
 * Poprawka zapowiedzi przez lokal.
 *
 * Zatwierdzona impreza zostaje widoczna od razu z nową treścią, tak samo jak
 * poprawki profilu. Akcja zgłasza ją ponownie, żeby moderator zmianę zobaczył.
 * Slug się nie zmienia, więc rozesłane odnośniki dalej działają.
 */
export async function zmienImpreze(
  widz: Widz,
  companyId: string,
  impreza: string,
  dane: DaneImprezy,
): Promise<{ ok: true; dane: { id: string; slug: string } } | { ok: false; powod: OdmowaImprezy }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zmienImpreze");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok)
    return { ok: false, powod: dostep.powod === "nie-lokal" ? "nie-lokal" : "brak-dostepu" };

  const okazja = await rozstrzygnijOkazje(dane);
  if (!okazja.ok) return okazja;

  if (await istniejeTakaSama(companyId, dane, impreza)) {
    return { ok: false, powod: "juz-istnieje" };
  }

  const [zmieniona] = await db
    .update(events)
    .set({
      name: dane.nazwa,
      eventTypeId: okazja.eventTypeId,
      customEventName: okazja.wlasnaNazwa,
      eventDate: dane.data,
      startsAt: dane.godzinaOd,
      endsAt: dane.godzinaDo,
      ticketPrice: dane.cenaBiletu,
      description: dane.opis,
      adultsOnly: dane.dlaDoroslych,
      updatedAt: new Date(),
    })
    /* Firma w warunku: identyfikator cudzej imprezy nie trafia w żaden wiersz. */
    .where(and(eq(events.id, impreza), eq(events.companyId, companyId), isNull(events.withdrawnAt)))
    .returning({ id: events.id, slug: events.slug });

  return zmieniona ? { ok: true, dane: zmieniona } : { ok: false, powod: "nie-znaleziono" };
}

/** Wycofanie zapowiedzi. Bez usuwania wiersza (zasada 5). */
export async function wycofajImpreze(
  widz: Widz,
  companyId: string,
  impreza: string,
): Promise<{ ok: true; dane: { slug: string } } | { ok: false; powod: OdmowaImprezy }> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "wycofajImpreze");

  const dostep = await czlonekLokalu(widz, companyId);
  if (!dostep.ok) return { ok: false, powod: "brak-dostepu" };

  const [wycofana] = await db
    .update(events)
    .set({ withdrawnAt: new Date(), updatedAt: new Date() })
    .where(and(eq(events.id, impreza), eq(events.companyId, companyId), isNull(events.withdrawnAt)))
    .returning({ slug: events.slug });

  return wycofana ? { ok: true, dane: wycofana } : { ok: false, powod: "nie-znaleziono" };
}

async function rozstrzygnijOkazje(
  dane: DaneImprezy,
): Promise<
  | { ok: true; eventTypeId: string; wlasnaNazwa: string | null }
  | { ok: false; powod: OdmowaImprezy }
> {
  if (!czyOkazjaImprezyOtwartej(dane.okazja)) {
    return { ok: false, powod: "nieznana-okazja" };
  }

  const [okazja] = await db
    .select({ id: eventTypes.id })
    .from(eventTypes)
    .where(eq(eventTypes.slug, dane.okazja))
    .limit(1);

  if (!okazja) return { ok: false, powod: "nieznana-okazja" };

  /*
   * Druga bariera pod regułą „własna nazwa dokładnie przy okazji `inna`”,
   * taka sama jak przy zleceniach. Warunku nie da się zapisać jako CHECK,
   * bo sięga przez klucz obcy do `event_types`.
   */
  const wlasnaNazwa = dane.innaOkazja?.trim() || null;
  if ((dane.okazja === OKAZJA_INNA.slug) !== (wlasnaNazwa !== null)) {
    return { ok: false, powod: "niezgodna-wlasna-okazja" };
  }

  return { ok: true, eventTypeId: okazja.id, wlasnaNazwa };
}

/** Ta sama nazwa tego samego dnia w tym samym lokalu to podwójne dodanie. */
async function istniejeTakaSama(
  companyId: string,
  dane: DaneImprezy,
  pomijana?: string,
): Promise<boolean> {
  const [taka] = await db
    .select({ id: events.id })
    .from(events)
    .where(
      and(
        eq(events.companyId, companyId),
        eq(events.eventDate, dane.data),
        sql`lower(${events.name}) = lower(${dane.nazwa})`,
        isNull(events.withdrawnAt),
        pomijana ? ne(events.id, pomijana) : undefined,
      ),
    )
    .limit(1);
  return taka !== undefined;
}

/**
 * Czy ten widz działa w imieniu tego lokalu.
 *
 * Dwa warunki naraz: członkostwo w firmie i to, że firma jest lokalem.
 * Drugi nie wynika z pierwszego i jest tu sednem: DJ ma pełne prawa do
 * własnego wpisu i żadnego do organizowania imprez, bo nie ma gdzie.
 */
async function czlonekLokalu(
  widz: Widz,
  companyId: string,
): Promise<{ ok: true } | { ok: false; powod: "brak-dostepu" | "nie-lokal" }> {
  const [firma] = await db
    .select({ kind: companies.kind })
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);

  if (!firma) return { ok: false, powod: "brak-dostepu" };

  const userId = widz.rodzaj === "anonim" ? null : widz.userId;
  const [czlonkostwo] = userId
    ? await db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(and(eq(companyMembers.companyId, companyId), eq(companyMembers.userId, userId)))
        .limit(1)
    : [];

  const rozstrzygniecie = mozeEdytowacProfil(widz, czlonkostwo !== undefined);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: "brak-dostepu" };

  /*
   * Sprawdzane po uprawnieniach, nie przed. Obcy ma dostać tę samą odmowę
   * niezależnie od tego, czy cudza firma jest salą, czy DJ-em: inaczej
   * sama treść odmowy zdradzałaby, czym jest firma pod tym identyfikatorem.
   */
  if (firma.kind !== "venue") return { ok: false, powod: "nie-lokal" };

  return { ok: true };
}

/**
 * Wolny slug imprezy.
 *
 * Z nazwą i datą, bo „Sylwester” powtarza się co roku i w każdej sali.
 * Sam licznik dawałby „sylwester-2”, z czego nie wynika nic; z datą
 * adres mówi, o którą imprezę chodzi.
 */
async function wolnySlugImprezy(nazwa: string, data: string): Promise<string> {
  const podstawa = `${bezZnakow(nazwa)}-${data}`;

  for (let licznik = 0; licznik < 50; licznik++) {
    const kandydat = licznik === 0 ? podstawa : `${podstawa}-${licznik + 1}`;
    const [zajety] = await db
      .select({ id: events.id })
      .from(events)
      .where(eq(events.slug, kandydat))
      .limit(1);
    if (!zajety) return kandydat;
  }

  /*
   * Pięćdziesiąt imprez o tej samej nazwie tego samego dnia znaczy, że coś
   * jest nie tak z wejściem, a nie że trzeba szukać dalej. Głośny błąd
   * jest tu tańszy niż pętla bez końca.
   */
  throw new Error(`Nie znaleziono wolnego sluga dla imprezy „${nazwa}” w dniu ${data}.`);
}

/** Nazwa na slug: małe litery, bez polskich znaków, bez powtórzonych kresek. */
function bezZnakow(tekst: string): string {
  return tekst
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

type WierszImprezy = {
  slug: string;
  nazwa: string;
  okazja: string;
  /** Slug ze słownika, także gdy `okazja` jest wpisana własnymi słowami. */
  okazjaSlug: string;
  data: string;
  godzinaOd: string;
  godzinaDo: string | null;
  cenaBiletuGrosze: number | null;
  cenaUOrganizatora: boolean;
  opis: string;
  dlaDoroslych: boolean;
  lokalSlug: string;
  lokalNazwa: string;
  miejscowosc: string;
  miejscowoscSlug: string;
  powiat: string;
  sciezkiZdjec: string[];
  lokalMaStrone: boolean;
};

function doImprezy(w: WierszImprezy): ImprezaPubliczna {
  return {
    slug: w.slug,
    nazwa: w.nazwa,
    okazja: w.okazja,
    okazjaSlug: w.okazjaSlug,
    data: w.data,
    // Postgres oddaje `time` jako „20:00:00”; ekrany pokazują godziny i minuty.
    godzinaOd: w.godzinaOd.slice(0, 5),
    godzinaDo: w.godzinaDo ? w.godzinaDo.slice(0, 5) : null,
    cenaBiletuGrosze: w.cenaBiletuGrosze,
    cenaUOrganizatora: w.cenaUOrganizatora,
    opis: w.opis,
    dlaDoroslych: w.dlaDoroslych,
    lokal: {
      slug: w.lokalSlug,
      nazwa: w.lokalNazwa,
      miejscowosc: w.miejscowosc,
      miejscowoscSlug: w.miejscowoscSlug,
      powiat: w.powiat,
      maStrone: w.lokalMaStrone,
    },
    // Adres składamy tu, a nie w bazie, z tego samego powodu co w katalogu.
    zdjecia: w.sciezkiZdjec.flatMap((sciezka) => {
      const adres = adresZdjecia(sciezka);
      return adres ? [adres] : [];
    }),
  };
}
