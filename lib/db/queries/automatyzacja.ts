/**
 * Zapytania obsługujące automatycznego opiekuna klienta (Vercel Cron).
 *
 * KONWENCJA MODUŁU: każda eksportowana funkcja przyjmuje widza jako pierwszy
 * argument i odmawia, zanim dotknie pozostałych. Pilnuje tego
 * tests/konwencja-zapytan.test.ts.
 */
import { and, asc, eq, inArray, isNotNull, isNull, ne, notInArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rozstrzygnijOdbiorceFirm } from "@/lib/db/odbiorcy-firm";
import type { Wynik } from "@/lib/db/queries/wynik";
import { automationEvents } from "@/lib/db/schema/automatyzacja";
import { cities } from "@/lib/db/schema/geografia";
import { bids, requests, shortlist } from "@/lib/db/schema/gielda";
import { companies, companyCategories, eventTypes } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries } from "@/lib/db/schema/zapytania";
import { jestWKatalogu } from "@/lib/db/widocznosc-firm";
import { mozeModerowac, type Widz } from "@/lib/permissions";

/**
 * Rezerwuje jednorazowy klucz zdarzenia automatyzacji.
 * Zwraca `true` wyłącznie przy pierwszym wykonaniu dla danego klucza.
 */
export async function zarezerwujZdarzenieAutomatyzacji(
  widz: Widz,
  klucz: string,
): Promise<Wynik<boolean>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wstawione = await db
    .insert(automationEvents)
    .values({ eventKey: klucz })
    .onConflictDoNothing()
    .returning({ id: automationEvents.id });

  return { ok: true, dane: wstawione.length > 0 };
}

/**
 * Przestawia otwarte zlecenia po dacie wygaśnięcia na status `expired`
 * (zgodnie z zasadą 5 — żadnego usuwania wierszy).
 */
export async function wygasPrzeterminowaneZlecenia(widz: Widz): Promise<Wynik<number>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const zmienione = await db
    .update(requests)
    .set({ status: "expired", updatedAt: new Date() })
    .where(and(eq(requests.status, "open"), sql`${requests.expiresAt} <= now()`))
    .returning({ id: requests.id });

  return { ok: true, dane: zmienione.length };
}

export type ZapytanieBezOdpowiedzi = {
  id: string;
  /** List do firmy wrócił. Drugi pod ten sam adres też wróci. */
  odbite: boolean;
  imieKlienta: string;
  emailKlienta: string;
  telefonKlienta: string | null;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  wiadomosc: string;
  nazwaFirmy: string;
  firmaSlug: string;
  miejscowoscFirmy: string;
  wlascicielEmail: string;
  nieprzejetyProfil: boolean;
};

/**
 * Zapytania z kart lokali starsze niż 24 godziny, na które lokal jeszcze
 * nie odpowiedział i dla których nie wysłaliśmy jeszcze przypomnienia.
 */
export async function pobierzZapytaniaBezOdpowiedziDoEskalacji(
  widz: Widz,
): Promise<Wynik<ZapytanieBezOdpowiedzi[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      id: inquiries.id,
      odbitoO: inquiries.odbitoO,
      companyId: companies.id,
      imieKlienta: inquiries.senderName,
      emailKlienta: inquiries.senderEmail,
      telefonKlienta: inquiries.senderPhone,
      dataWydarzenia: inquiries.eventDate,
      liczbaOsob: inquiries.guests,
      wiadomosc: inquiries.message,
      nazwaFirmy: companies.name,
      firmaSlug: companies.slug,
      miejscowoscFirmy: cities.name,
      wlascicielEmail: users.email,
    })
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(
      and(
        isNull(inquiries.repliedAt),
        ne(companies.status, "suspended"),
        sql`${inquiries.createdAt} <= now() - interval '24 hours'`,
        sql`${inquiries.createdAt} > now() - interval '14 days'`,
        sql`not exists (
          select 1 from ${automationEvents}
          where ${automationEvents.eventKey} = ('zapytanie-24h:' || ${inquiries.id}::text)
        )`,
      ),
    )
    .limit(30);

  const mapaOdbiorcow = await rozstrzygnijOdbiorceFirm(
    wiersze.map((w) => ({ id: w.companyId, wlascicielEmail: w.wlascicielEmail })),
  );

  const dane: ZapytanieBezOdpowiedzi[] = [];
  for (const w of wiersze) {
    const odbiorca = mapaOdbiorcow.get(w.companyId);
    if (!odbiorca || odbiorca.email === null) continue;
    dane.push({
      id: w.id,
      odbite: w.odbitoO !== null,
      imieKlienta: w.imieKlienta,
      emailKlienta: w.emailKlienta,
      telefonKlienta: w.telefonKlienta,
      dataWydarzenia: w.dataWydarzenia,
      liczbaOsob: w.liczbaOsob,
      wiadomosc: w.wiadomosc,
      nazwaFirmy: w.nazwaFirmy,
      firmaSlug: w.firmaSlug,
      miejscowoscFirmy: w.miejscowoscFirmy,
      wlascicielEmail: odbiorca.email,
      nieprzejetyProfil: odbiorca.nieprzejetyProfil,
    });
  }

  return { ok: true, dane };
}

/**
 * Zapytania z ostatnich 14 dni, przy których pierwsza wysyłka powiadomienia
 * do firmy zakończyła się błędem (`blad_powiadomienia IS NOT NULL` oraz
 * `powiadomiono_firme_o IS NULL`). Opiekun klienta ponawia ich dostarczenie.
 */
export async function pobierzNiepowiadomioneZapytaniaDoPonowienia(
  widz: Widz,
): Promise<Wynik<ZapytanieBezOdpowiedzi[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      id: inquiries.id,
      odbitoO: inquiries.odbitoO,
      companyId: companies.id,
      imieKlienta: inquiries.senderName,
      emailKlienta: inquiries.senderEmail,
      telefonKlienta: inquiries.senderPhone,
      dataWydarzenia: inquiries.eventDate,
      liczbaOsob: inquiries.guests,
      wiadomosc: inquiries.message,
      nazwaFirmy: companies.name,
      firmaSlug: companies.slug,
      miejscowoscFirmy: cities.name,
      wlascicielEmail: users.email,
    })
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(
      and(
        isNotNull(inquiries.bladPowiadomienia),
        isNull(inquiries.repliedAt),
        ne(companies.status, "suspended"),
        sql`${inquiries.createdAt} > now() - interval '14 days'`,
      ),
    )
    .limit(30);

  const mapaOdbiorcow = await rozstrzygnijOdbiorceFirm(
    wiersze.map((w) => ({ id: w.companyId, wlascicielEmail: w.wlascicielEmail })),
  );

  const dane: ZapytanieBezOdpowiedzi[] = [];
  for (const w of wiersze) {
    const odbiorca = mapaOdbiorcow.get(w.companyId);
    if (!odbiorca || odbiorca.email === null) continue;
    dane.push({
      id: w.id,
      odbite: w.odbitoO !== null,
      imieKlienta: w.imieKlienta,
      emailKlienta: w.emailKlienta,
      telefonKlienta: w.telefonKlienta,
      dataWydarzenia: w.dataWydarzenia,
      liczbaOsob: w.liczbaOsob,
      wiadomosc: w.wiadomosc,
      nazwaFirmy: w.nazwaFirmy,
      firmaSlug: w.firmaSlug,
      miejscowoscFirmy: w.miejscowoscFirmy,
      wlascicielEmail: odbiorca.email,
      nieprzejetyProfil: odbiorca.nieprzejetyProfil,
    });
  }

  return { ok: true, dane };
}

/** Ile dni od zapytania klient może jeszcze dostać podobne lokale. */
const DNI_NA_PODOBNE_LOKALE = 14;

/** Najdalszy podobny lokal. Dalej to już inna wyprawa, a nie zamiennik. */
const PROMIEN_PODOBNYCH_M = 50_000;

const ILE_PODOBNYCH_LOKALI = 3;

export type PodobnyLokal = {
  nazwa: string;
  slug: string;
  miejscowosc: string;
};

export type KlientBezOdpowiedzi = {
  /** Klucz w `automation_events`: jeden na klienta i termin, nie na zapytanie. */
  kluczZdarzenia: string;
  emailKlienta: string;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  nazwaFirmy: string;
  podobne: PodobnyLokal[];
};

/**
 * Klienci, którym żaden lokal nie odpowiedział, razem z podobnymi lokalami.
 *
 * Kiedy: po 48 godzinach ciszy albo od razu, gdy list do lokalu się odbił,
 * bo wtedy nie ma na co czekać.
 *
 * Jeden list na klienta i termin. Kto zapytał pięć sal naraz, dostałby inaczej
 * pięć takich samych propozycji. Z tego samego powodu odpowiedź choćby jednej
 * z zapytanych sal zamyka sprawę.
 *
 * Klient, dla którego w okolicy nic nie ma, nie trafia na listę wcale. Jego
 * klucz zostaje wolny, więc dostanie propozycję, gdy katalog w tym miejscu
 * urośnie.
 */
export async function pobierzKlientowBezOdpowiedzi(
  widz: Widz,
): Promise<Wynik<KlientBezOdpowiedzi[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const klucz = sql<string>`'podobne-lokale:' || ${inquiries.senderUserId}::text || ':' || coalesce(${inquiries.eventDate}::text, 'bez-daty')`;

  const wiersze = await db
    .select({
      klucz,
      companyId: inquiries.companyId,
      nadawcaId: inquiries.senderUserId,
      emailKlienta: inquiries.senderEmail,
      dataWydarzenia: inquiries.eventDate,
      liczbaOsob: inquiries.guests,
      nazwaFirmy: companies.name,
    })
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .where(
      and(
        isNull(inquiries.repliedAt),
        eq(companies.kind, "venue"),
        sql`(${inquiries.createdAt} <= now() - interval '48 hours' or ${inquiries.odbitoO} is not null)`,
        sql`${inquiries.createdAt} > now() - make_interval(days => ${DNI_NA_PODOBNE_LOKALE})`,
        // Dzień liczony w Polsce: serwer stoi w UTC i po północy żyje jeszcze wczoraj.
        sql`(${inquiries.eventDate} is null or ${inquiries.eventDate} >= (now() at time zone 'Europe/Warsaw')::date)`,
        sql`not exists (
          select 1 from ${automationEvents} where ${automationEvents.eventKey} = ${klucz}
        )`,
        sql`not exists (
          select 1 from inquiries inne
          where inne.sender_user_id = ${inquiries.senderUserId}
            and inne.event_date is not distinct from ${inquiries.eventDate}
            and inne.replied_at is not null
        )`,
      ),
    )
    .orderBy(asc(inquiries.createdAt))
    .limit(100);

  const pierwszeNaKlucz = new Map<string, (typeof wiersze)[number]>();
  for (const wiersz of wiersze) {
    if (!pierwszeNaKlucz.has(wiersz.klucz)) pierwszeNaKlucz.set(wiersz.klucz, wiersz);
  }

  const dane: KlientBezOdpowiedzi[] = [];
  for (const wiersz of pierwszeNaKlucz.values()) {
    const podobne = await znajdzPodobneLokale(wiersz);
    if (podobne.length === 0) continue;
    dane.push({
      kluczZdarzenia: wiersz.klucz,
      emailKlienta: wiersz.emailKlienta,
      dataWydarzenia: wiersz.dataWydarzenia,
      liczbaOsob: wiersz.liczbaOsob,
      nazwaFirmy: wiersz.nazwaFirmy,
      podobne,
    });
  }

  return { ok: true, dane };
}

/**
 * Najbliższe lokale z katalogu, najpierw z tej samej kategorii.
 *
 * Pojemność odrzuca tylko lokal, o którym wiemy, że jest za mały. Większość
 * profili nie ma jej wpisanej i odrzucenie niewiadomej zostawiłoby pustą listę.
 */
async function znajdzPodobneLokale(zapytanie: {
  companyId: string;
  nadawcaId: string;
  liczbaOsob: number | null;
}): Promise<PodobnyLokal[]> {
  const punkt = sql`(select wzor.point from companies wzor where wzor.id = ${zapytanie.companyId})`;
  const juzZapytane = db
    .select({ id: inquiries.companyId })
    .from(inquiries)
    .where(eq(inquiries.senderUserId, zapytanie.nadawcaId));
  const kategorieWzoru = db
    .select({ id: companyCategories.categoryId })
    .from(companyCategories)
    .where(
      and(
        eq(companyCategories.companyId, zapytanie.companyId),
        isNull(companyCategories.archivedAt),
      ),
    );
  const taSamaKategoria = db
    .select({ jeden: sql`1` })
    .from(companyCategories)
    .where(
      and(
        eq(companyCategories.companyId, companies.id),
        isNull(companyCategories.archivedAt),
        inArray(companyCategories.categoryId, kategorieWzoru),
      ),
    );

  return db
    .select({ nazwa: companies.name, slug: companies.slug, miejscowosc: cities.name })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .where(
      and(
        jestWKatalogu(),
        eq(companies.kind, "venue"),
        notInArray(companies.id, juzZapytane),
        zapytanie.liczbaOsob === null
          ? undefined
          : sql`(${companies.capacityMax} is null or ${companies.capacityMax} >= ${zapytanie.liczbaOsob})`,
        sql`ST_DWithin(${companies.point}, ${punkt}, ${PROMIEN_PODOBNYCH_M})`,
      ),
    )
    .orderBy(
      sql`exists (${taSamaKategoria}) desc`,
      sql`ST_Distance(${companies.point}, ${punkt})`,
      asc(companies.name),
    )
    .limit(ILE_PODOBNYCH_LOKALI);
}

export type ZlecenieDoPoszerzenia = {
  id: string;
  autorEmail: string;
  okazja: string;
  liczbaOsob: number;
  dataWydarzenia: string;
  miasto: string;
  powiat: string;
};

/**
 * Otwarte, zaakceptowane zlecenia starsze niż 24 godziny, które nadal nie mają
 * żadnej aktywnej oferty — kandydaci do automatycznego poszerzenia zasięgu do 65 km.
 */
export async function pobierzZleceniaBezOfertDoPoszerzenia(
  widz: Widz,
): Promise<Wynik<ZlecenieDoPoszerzenia[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      id: requests.id,
      autorEmail: users.email,
      okazja: sql<string>`coalesce(${requests.customEventName}, ${eventTypes.name})`,
      liczbaOsob: requests.guests,
      dataWydarzenia: requests.eventDate,
      miasto: cities.name,
      powiat: cities.powiat,
    })
    .from(requests)
    .innerJoin(users, eq(users.id, requests.authorUserId))
    .innerJoin(eventTypes, eq(eventTypes.id, requests.eventTypeId))
    .innerJoin(cities, eq(cities.id, requests.cityId))
    .where(
      and(
        eq(requests.status, "open"),
        sql`${requests.expiresAt} > now()`,
        sql`${requests.createdAt} <= now() - interval '24 hours'`,
        sql`exists (
          select 1 from ${moderationSubmissions}
          where ${moderationSubmissions.subjectKind} = 'request'
            and ${moderationSubmissions.subjectId} = ${requests.id}
            and ${moderationSubmissions.status} = 'approved'
        )`,
        sql`not exists (
          select 1 from ${bids}
          where ${bids.requestId} = ${requests.id}
            and ${bids.status} in ('sent', 'shortlisted')
        )`,
        sql`not exists (
          select 1 from ${automationEvents}
          where ${automationEvents.eventKey} = ('zlecenie-poszerzenie:' || ${requests.id}::text)
        )`,
      ),
    )
    .limit(25);

  return { ok: true, dane: wiersze };
}

/**
 * Adresy e-mail firm w poszerzonym pasie (od `odKm` do `doKm`), żeby przy
 * poszerzeniu zasięgu nie wysyłać drugiego takiego samego maila firmom
 * powiadomionym już w pierwszym pierścieniu 35 km.
 */
export async function pobierzFirmyWPoszerzonymPasie(
  widz: Widz,
  requestId: string,
  liczbaOsob: number,
  odKm = 35,
  doKm = 65,
): Promise<Wynik<string[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const odMetrow = odKm * 1000;
  const doMetrow = doKm * 1000;

  const firmy = await db
    .select({ id: companies.id, wlascicielEmail: users.email })
    .from(companies)
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(
      and(
        eq(companies.status, "active"),
        sql`${companies.point} is not null`,
        sql`(${companies.capacityMax} is null or ${companies.capacityMax} >= ${liczbaOsob})`,
        sql`ST_DWithin(${companies.point}, (select ${requests.point} from ${requests} where ${requests.id} = ${requestId}), ${doMetrow})`,
        sql`not ST_DWithin(${companies.point}, (select ${requests.point} from ${requests} where ${requests.id} = ${requestId}), ${odMetrow})`,
      ),
    )
    .limit(25);

  const mapaOdbiorcow = await rozstrzygnijOdbiorceFirm(firmy);
  const adresy: string[] = [];
  for (const f of firmy) {
    const email = mapaOdbiorcow.get(f.id)?.email;
    if (email) adresy.push(email);
  }

  return { ok: true, dane: [...new Set(adresy)] };
}

export type ZlecenieZOfertamiBezDecyzji = {
  id: string;
  autorEmail: string;
  okazja: string;
  liczbaOfert: number;
  najnizszaCenaGrosze: number;
};

/**
 * Zlecenia otwarte, na których od co najmniej 72 godzin czekają oferty,
 * a autor żadnej jeszcze nie dodał do krótkiej listy.
 */
export async function pobierzZleceniaZOfertamiBezWyboru(
  widz: Widz,
): Promise<Wynik<ZlecenieZOfertamiBezDecyzji[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      id: requests.id,
      autorEmail: users.email,
      okazja: sql<string>`coalesce(${requests.customEventName}, ${eventTypes.name})`,
      liczbaOfert: sql<number>`(
        select count(*)::int from ${bids}
        where ${bids.requestId} = ${requests.id} and ${bids.status} = 'sent'
      )`,
      najnizszaCenaGrosze: sql<number>`coalesce((
        select min(${bids.price})::int from ${bids}
        where ${bids.requestId} = ${requests.id} and ${bids.status} = 'sent'
      ), 0)`,
    })
    .from(requests)
    .innerJoin(users, eq(users.id, requests.authorUserId))
    .innerJoin(eventTypes, eq(eventTypes.id, requests.eventTypeId))
    .where(
      and(
        eq(requests.status, "open"),
        sql`${requests.expiresAt} > now()`,
        sql`exists (
          select 1 from ${bids}
          where ${bids.requestId} = ${requests.id}
            and ${bids.status} = 'sent'
            and ${bids.createdAt} <= now() - interval '72 hours'
        )`,
        sql`not exists (
          select 1 from ${shortlist}
          where ${shortlist.requestId} = ${requests.id}
        )`,
        sql`not exists (
          select 1 from ${automationEvents}
          where ${automationEvents.eventKey} = ('zlecenie-oferty-72h:' || ${requests.id}::text)
        )`,
      ),
    )
    .limit(25);

  return { ok: true, dane: wiersze };
}
