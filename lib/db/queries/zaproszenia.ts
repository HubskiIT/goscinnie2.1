/**
 * Zapytania zaproszeń do przejęcia profilu, wysyłanych pojedynczo z panelu
 * moderacji. Uzasadnienie kształtu tabeli stoi w migracji 0033.
 *
 * KONWENCJA MODUŁU: każda eksportowana funkcja przyjmuje widza jako pierwszy
 * argument i odmawia, zanim dotknie pozostałych. Pilnuje tego
 * tests/konwencja-zapytan.test.ts.
 *
 * Czego tu NIE MA: wysyłania poczty. Wysyłka jest efektem zewnętrznym i żyje
 * w `lib/akcje/zaproszenia.ts`, a tu zostaje sam zapis (zasada 3). Dzięki
 * temu rezerwacja i potwierdzenie są dwiema osobnymi operacjami, między
 * którymi mieści się mail i jego awaria.
 */
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rozstrzygnijOdbiorceFirm } from "@/lib/db/odbiorcy-firm";
import type { Wynik } from "@/lib/db/queries/wynik";
import { cities } from "@/lib/db/schema/geografia";
import { companies } from "@/lib/db/schema/katalog";
import { CEL_ODSLONIECIA, przejscia } from "@/lib/db/schema/przejscia";
import { users } from "@/lib/db/schema/tozsamosc";
import { zaproszeniaDoPrzejecia } from "@/lib/db/schema/zaproszenia";
import { inquiries } from "@/lib/db/schema/zapytania";
import { mozeModerowac, type PowodOdmowy, type Widz } from "@/lib/permissions";
/*
 * Temat maila w warstwie zapisu wygląda na przeciek prezentacji, ale jest
 * tu świadomie: dziennik zapisuje temat PRZED wysłaniem, a ma mówić, co
 * dokładnie dostał odbiorca. Funkcja jest czysta i nie wysyła niczego,
 * a nazwa firmy, z której temat powstaje, jest odczytana dopiero tutaj.
 */
import { tematZaproszeniaDoPrzejecia } from "@/lib/poczta/szablony";
import { MAKS_ZAPROSZEN_NA_FIRME, ODSTEP_ZAPROSZEN_DNI, OKRES_STATYSTYK_DNI } from "@/lib/serwis";

export type OdmowaZaproszenia =
  | PowodOdmowy
  | "nie-znaleziono"
  /** Profil ma już właściciela, więc nie ma do czego zapraszać. */
  | "profil-przejety"
  /** Pozyskanie nie ma adresu firmy, a na konto właściciela technicznego nie piszemy. */
  | "brak-adresu"
  /** Wpis zawieszony. Zaproszenie prowadziłoby na stronę 404. */
  | "profil-zawieszony"
  /** Jest już rezerwacja w locie: ktoś kliknął dwa razy albo wysyłka trwa. */
  | "zaproszenie-w-locie"
  /** Od ostatniej wysyłki minęło mniej niż `ODSTEP_ZAPROSZEN_DNI`. */
  | "za-wczesnie"
  /** Wyczerpany `MAKS_ZAPROSZEN_NA_FIRME`. Milczenie jest odpowiedzią. */
  | "limit-wyczerpany";

export type WynikZaproszenia<T> = { ok: true; dane: T } | { ok: false; powod: OdmowaZaproszenia };

/** Dlaczego przycisk przy wierszu jest nieaktywny. `null` znaczy „można wysłać”. */
export type PowodBlokady = "zaproszenie-w-locie" | "za-wczesnie" | "limit-wyczerpany";

/** Wiersz listy w panelu. */
export type FirmaDoZaproszenia = {
  companyId: string;
  nazwa: string;
  slug: string;
  miejscowosc: string;
  email: string;
  wyslanych: number;
  /**
   * ISO, nie `Date`: ten wiersz jedzie do komponentu klienckiego, a data
   * formatowana tam z obiektu zależy od strefy przeglądarki i rozjeżdża się
   * z wersją wyrenderowaną na serwerze.
   */
  ostatnieWyslanie: string | null;
  nieudanych: number;
  /** Odsłonięcia numeru i e-maila w ostatnich `OKRES_STATYSTYK_DNI` dniach. */
  odsloniec: number;
  /** Zapytania z formularza w tym samym okresie. */
  zapytan: number;
  blokada: PowodBlokady | null;
};

/** Dane, których potrzebuje mail. Zwracane przez rezerwację. */
export type ZarezerwowaneZaproszenie = {
  zaproszenieId: string;
  companyId: string;
  email: string;
  nazwaFirmy: string;
  slugFirmy: string;
  miejscowosc: string;
  przypomnienie: boolean;
  ktoraWysylka: number;
  odsloniec: number;
  zapytan: number;
};

/**
 * Statystyki wysyłek dla jednej firmy, liczone podzapytaniami, a nie
 * złączeniem: zaproszeń dla jednej firmy jest wiele, więc złączenie
 * zwielokrotniłoby wiersz firmy i trzeba by go składać z powrotem. Ten sam
 * zabieg co przy `zaakceptowany` w `pobierzProfilFirmy`.
 */
const WYSLANYCH = sql<number>`(
  select count(*) from ${zaproszeniaDoPrzejecia} z
  where z.company_id = ${companies.id} and z.wyslano_o is not null
)`;

const NIEUDANYCH = sql<number>`(
  select count(*) from ${zaproszeniaDoPrzejecia} z
  where z.company_id = ${companies.id} and z.blad is not null
)`;

/*
 * `string | null`, nie `Date | null`: sterownik mapuje na `Date` kolumny,
 * których typ zna ze schematu, a wartość wyliczona surowym SQL-em wraca
 * jako tekst. Zadeklarowanie tu `Date` kompiluje się i wywala się przy
 * pierwszym wywołaniu, bo typ w `sql<...>` jest obietnicą programisty,
 * a nie sprawdzeniem.
 */
const OSTATNIE_WYSLANIE = sql<string | null>`(
  select max(z.wyslano_o) from ${zaproszeniaDoPrzejecia} z
  where z.company_id = ${companies.id}
)`;

/*
 * Tylko odsłonięcia, bez reszty celów z `przejscia`. Tamte rosną przez
 * odnośniki, po których chodzą roboty, a ta liczba idzie w liście do firmy.
 */
const ODSLONIEC = sql<number>`(
  select coalesce(sum(p.ile), 0) from ${przejscia} p
  where p.company_id = ${companies.id}
    and p.cel in (${CEL_ODSLONIECIA.telefon}, ${CEL_ODSLONIECIA.email})
    and p.dzien > current_date - ${OKRES_STATYSTYK_DNI}::int
)`;

const ZAPYTAN = sql<number>`(
  select count(*) from ${inquiries} q
  where q.company_id = ${companies.id}
    and q.created_at > now() - make_interval(days => ${OKRES_STATYSTYK_DNI}::int)
)`;

const REZERWACJA_W_LOCIE = sql<boolean>`exists (
  select 1 from ${zaproszeniaDoPrzejecia} z
  where z.company_id = ${companies.id} and z.wyslano_o is null and z.blad is null
)`;

function ustalBlokade(dane: {
  wyslanych: number;
  ostatnieWyslanie: string | null;
  wLocie: boolean;
}): PowodBlokady | null {
  if (dane.wLocie) return "zaproszenie-w-locie";
  if (dane.wyslanych >= MAKS_ZAPROSZEN_NA_FIRME) return "limit-wyczerpany";
  if (dane.ostatnieWyslanie !== null && !minalOdstep(dane.ostatnieWyslanie)) return "za-wczesnie";
  return null;
}

/**
 * Czy od ostatniej wysyłki minął wymagany odstęp.
 *
 * Liczone w milisekundach, a nie przez porównanie dat kalendarzowych, bo
 * „dwadzieścia jeden dni” ma tu znaczyć dobę razy dwadzieścia jeden, a nie
 * „dwudziesty pierwszy dzień od rana”. Przy drugim liczeniu zmiana czasu
 * przesuwałaby granicę o godzinę dwa razy w roku.
 */
function minalOdstep(ostatnie: string, teraz = new Date()): boolean {
  const doba = 24 * 60 * 60 * 1000;
  return teraz.getTime() - new Date(ostatnie).getTime() >= ODSTEP_ZAPROSZEN_DNI * doba;
}

/**
 * Firmy, do których warto napisać: wpis nieprzejęty, niezawieszony i mający
 * adres z pozyskania.
 *
 * Firmy bez adresu NIE trafiają na listę. Adres wyznacza
 * `rozstrzygnijOdbiorceFirm`, czyli to samo miejsce, które decyduje, gdzie
 * trafiają zapytania klientów. Gdyby panel liczył to po swojemu, wysyłałby
 * zaproszenia pod inny adres niż powiadomienia o zapytaniach i nikt by tego
 * nie zauważył do pierwszej skargi.
 */
export async function pobierzFirmyDoZaproszenia(widz: Widz): Promise<Wynik<FirmaDoZaproszenia[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select({
      companyId: companies.id,
      nazwa: companies.name,
      slug: companies.slug,
      miejscowosc: cities.name,
      wlascicielEmail: users.email,
      wyslanych: WYSLANYCH,
      nieudanych: NIEUDANYCH,
      odsloniec: ODSLONIEC,
      zapytan: ZAPYTAN,
      ostatnieWyslanie: OSTATNIE_WYSLANIE,
      wLocie: REZERWACJA_W_LOCIE,
    })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    /*
     * `przejety_o` jest tu ZAWĘŻENIEM ZBIORU, nie barierą: wpis przejęty
     * wypadłby i bez tego warunku, bo rozstrzygnięcie adresu nie da dla niego
     * skrzynki lokalu. Warunek siedzi w `where`, żeby nie rozstrzygać adresu
     * dla całego katalogu, kiedy pyta się o kilka wpisów bez właściciela.
     */
    .where(and(isNull(companies.przejetyO), ne(companies.status, "suspended")))
    .orderBy(companies.name);

  const odbiorcy = await rozstrzygnijOdbiorceFirm(
    wiersze.map((w) => ({ id: w.companyId, wlascicielEmail: w.wlascicielEmail })),
  );

  const dane: FirmaDoZaproszenia[] = [];
  for (const w of wiersze) {
    const odbiorca = odbiorcy.get(w.companyId);
    // `nieprzejetyProfil` fałszywe znaczy, że adres jest kontem właściciela,
    // a nie skrzynką lokalu. Puste `email` znaczy brak adresu w pozyskaniu.
    if (!odbiorca?.nieprzejetyProfil || odbiorca.email === null) continue;

    dane.push({
      companyId: w.companyId,
      nazwa: w.nazwa,
      slug: w.slug,
      miejscowosc: w.miejscowosc,
      email: odbiorca.email,
      wyslanych: Number(w.wyslanych),
      nieudanych: Number(w.nieudanych),
      odsloniec: Number(w.odsloniec),
      zapytan: Number(w.zapytan),
      // Normalizacja do ISO: baza oddaje „2026-12-12 10:00:00+00”, czego
      // `Intl` w komponencie nie formatuje tak samo w każdej przeglądarce.
      ostatnieWyslanie:
        w.ostatnieWyslanie === null ? null : new Date(w.ostatnieWyslanie).toISOString(),
      blokada: ustalBlokade({
        wyslanych: Number(w.wyslanych),
        ostatnieWyslanie: w.ostatnieWyslanie,
        wLocie: w.wLocie,
      }),
    });
  }

  return { ok: true, dane };
}

/**
 * Rezerwuje wysyłkę: zapisuje wiersz z pustą datą i zwraca dane do maila.
 *
 * REZERWACJA PRZED WYSYŁKĄ, nie zapis po niej. Uzasadnienie w migracji 0033,
 * w skrócie: awaria po wysłaniu, ale przed zapisem, zostawiałaby mail bez
 * śladu i następne kliknięcie wysyłałoby drugi raz.
 *
 * Kolizję na indeksie `zaproszenia_rezerwacja_uniq` rozstrzyga baza, nie
 * warunek w tym kodzie: dwa równoległe żądania sprawdziłyby warunek oba,
 * zanim którekolwiek zapisze.
 */
export async function zarezerwujZaproszenie(
  widz: Widz,
  companyId: string,
  zgoda: string,
): Promise<WynikZaproszenia<ZarezerwowaneZaproszenie>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };
  if (widz.rodzaj !== "moderator") return { ok: false, powod: "brak-dostepu" };

  const [firma] = await db
    .select({
      id: companies.id,
      nazwa: companies.name,
      slug: companies.slug,
      status: companies.status,
      przejetyO: companies.przejetyO,
      miejscowosc: cities.name,
      wlascicielEmail: users.email,
      wyslanych: WYSLANYCH,
      ostatnieWyslanie: OSTATNIE_WYSLANIE,
      odsloniec: ODSLONIEC,
      zapytan: ZAPYTAN,
    })
    .from(companies)
    .innerJoin(cities, eq(cities.id, companies.cityId))
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(eq(companies.id, companyId))
    .limit(1);

  if (!firma) return { ok: false, powod: "nie-znaleziono" };
  if (firma.przejetyO !== null) return { ok: false, powod: "profil-przejety" };
  if (firma.status === "suspended") return { ok: false, powod: "profil-zawieszony" };

  const odbiorcy = await rozstrzygnijOdbiorceFirm([
    { id: firma.id, wlascicielEmail: firma.wlascicielEmail },
  ]);
  const odbiorca = odbiorcy.get(firma.id);
  if (!odbiorca?.nieprzejetyProfil || odbiorca.email === null) {
    return { ok: false, powod: "brak-adresu" };
  }

  const wyslanych = Number(firma.wyslanych);
  if (wyslanych >= MAKS_ZAPROSZEN_NA_FIRME) return { ok: false, powod: "limit-wyczerpany" };
  if (firma.ostatnieWyslanie !== null && !minalOdstep(firma.ostatnieWyslanie)) {
    return { ok: false, powod: "za-wczesnie" };
  }

  const [wstawione] = await db
    .insert(zaproszeniaDoPrzejecia)
    .values({
      zgoda,
      companyId: firma.id,
      email: odbiorca.email,
      temat: tematZaproszeniaDoPrzejecia(firma.nazwa, wyslanych > 0),
      przypomnienie: wyslanych > 0,
      wyslalUserId: widz.userId,
    })
    .onConflictDoNothing()
    .returning({ id: zaproszeniaDoPrzejecia.id });

  if (!wstawione) return { ok: false, powod: "zaproszenie-w-locie" };

  return {
    ok: true,
    dane: {
      zaproszenieId: wstawione.id,
      companyId: firma.id,
      email: odbiorca.email,
      nazwaFirmy: firma.nazwa,
      slugFirmy: firma.slug,
      miejscowosc: firma.miejscowosc,
      przypomnienie: wyslanych > 0,
      ktoraWysylka: wyslanych + 1,
      odsloniec: Number(firma.odsloniec),
      zapytan: Number(firma.zapytan),
    },
  };
}

/** Udana wysyłka: wpisuje datę i tym samym domyka rezerwację. */
export async function potwierdzZaproszenie(
  widz: Widz,
  zaproszenieId: string,
): Promise<Wynik<boolean>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const teraz = new Date();
  const zmienione = await db
    .update(zaproszeniaDoPrzejecia)
    .set({ wyslanoO: teraz, updatedAt: teraz })
    .where(
      and(
        eq(zaproszeniaDoPrzejecia.id, zaproszenieId),
        // Tylko rezerwacja w locie. Bez tego warunku powtórzone wywołanie
        // przestawiałoby datę na wysłanym już zaproszeniu i psuło odstęp.
        isNull(zaproszeniaDoPrzejecia.wyslanoO),
        isNull(zaproszeniaDoPrzejecia.blad),
      ),
    )
    .returning({ id: zaproszeniaDoPrzejecia.id });

  return { ok: true, dane: zmienione.length > 0 };
}

/**
 * Nieudana wysyłka: wpisuje powód i zwalnia rezerwację do ponowienia.
 *
 * Wiersz zostaje (zasada 5), bo to jedyna odpowiedź na pytanie, dlaczego
 * dana sala nigdy nie dostała zaproszenia.
 */
export async function oznaczNieudaneZaproszenie(
  widz: Widz,
  zaproszenieId: string,
  blad: string,
): Promise<Wynik<boolean>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const teraz = new Date();
  const zmienione = await db
    .update(zaproszeniaDoPrzejecia)
    .set({ blad: blad.slice(0, 500), updatedAt: teraz })
    .where(
      and(
        eq(zaproszeniaDoPrzejecia.id, zaproszenieId),
        isNull(zaproszeniaDoPrzejecia.wyslanoO),
        isNull(zaproszeniaDoPrzejecia.blad),
      ),
    )
    .returning({ id: zaproszeniaDoPrzejecia.id });

  return { ok: true, dane: zmienione.length > 0 };
}

/** Historia wysyłek do jednej firmy, do podglądu w panelu. */
export async function pobierzHistorieZaproszen(
  widz: Widz,
  companyId: string,
): Promise<Wynik<(typeof zaproszeniaDoPrzejecia.$inferSelect)[]>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const wiersze = await db
    .select()
    .from(zaproszeniaDoPrzejecia)
    .where(eq(zaproszeniaDoPrzejecia.companyId, companyId))
    .orderBy(desc(zaproszeniaDoPrzejecia.createdAt));

  return { ok: true, dane: wiersze };
}
