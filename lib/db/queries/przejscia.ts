/**
 * Przejścia z profilu w Gościnnie dalej: na stronę lokalu, w numer telefonu,
 * w trasę dojazdu albo na stronę imprezy.
 *
 * Licznik stoi po to, żeby za pół roku dało się powiedzieć firmie „w listopadzie
 * przysłaliśmy wam 47 osób na stronę”. Tej liczby nie da się policzyć wstecz,
 * więc zbieramy ją od dziś, a nie od dnia włączenia cennika.
 */
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers } from "@/lib/db/schema/katalog";
import { pozyskania } from "@/lib/db/schema/pozyskania";
import { type CelPrzejscia, type CelWyjscia, przejscia } from "@/lib/db/schema/przejscia";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";

/**
 * Dokąd prowadzi przejście danego celu dla danego lokalu.
 *
 * `null`, gdy lokal nie podał takiej danej albo nie ma go w ogóle. Adres
 * bierzemy **wyłącznie z bazy**, nigdy z parametru żądania: endpoint, który
 * przekierowuje tam, gdzie każe mu adres, jest otwartym przekierowaniem
 * i nadaje się do podszywania się pod serwis w mailach.
 *
 * Dane kontaktowe leżą przy pozyskaniu, a nie przy firmie, bo `companies`
 * nie ma kolumn na adres, telefon i stronę. Firma, która dodała się sama,
 * nie ma dziś skąd wziąć adresu strony i dostaje `null` — i to jest
 * prawdziwa dziura w modelu, nie przeoczenie tej funkcji.
 */
export async function pobierzAdresPrzejscia(
  widz: Widz,
  slug: string,
  cel: CelWyjscia,
  imprezaSlug: string | null = null,
): Promise<{ companyId: string; eventId: string | null; adres: string } | null> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzAdresPrzejscia");

  const [wiersz] = await db
    .select({
      companyId: companies.id,
      www: pozyskania.www,
      telefon: pozyskania.telefon,
      adres: pozyskania.adres,
    })
    .from(companies)
    .leftJoin(pozyskania, eq(pozyskania.companyId, companies.id))
    .where(eq(companies.slug, slug))
    .limit(1);

  if (!wiersz) return null;

  const adres = adresCelu(cel, wiersz);
  if (adres === null) return null;

  /*
   * Impreza musi należeć do tego lokalu. Bez tego warunku dałoby się
   * dopisać do adresu cudzy slug imprezy i wpisać komuś przejścia
   * w cudzy licznik, czyli zepsuć jedyną liczbę, na której stoi rozmowa
   * o abonamencie.
   */
  const eventId =
    imprezaSlug === null ? null : await idImprezyLokalu(wiersz.companyId, imprezaSlug);

  return { companyId: wiersz.companyId, eventId, adres };
}

async function idImprezyLokalu(companyId: string, slug: string): Promise<string | null> {
  const [impreza] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.companyId, companyId), eq(events.slug, slug)))
    .limit(1);
  return impreza?.id ?? null;
}

function adresCelu(
  cel: CelWyjscia,
  dane: { www: string | null; telefon: string | null; adres: string | null },
): string | null {
  if (cel === "telefon") {
    return dane.telefon ? `tel:${dane.telefon.replace(/\s/g, "")}` : null;
  }
  if (cel === "mapa") {
    return dane.adres
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dane.adres)}`
      : null;
  }
  /*
   * „strona” i „impreza” prowadzą dziś pod ten sam adres, bo lokal podaje
   * jeden. Rozróżnienie zostaje w `cel`, żeby dało się odpowiedzieć, która
   * karta wygenerowała ruch: przejście z zapowiedzi sylwestra i przejście
   * z opisu obiektu to dwa różne sygnały, choć wiodą w to samo miejsce.
   */
  if (!dane.www) return null;
  const zProtokolem = /^https?:\/\//i.test(dane.www) ? dane.www : `https://${dane.www}`;
  /*
   * Walidacja adresu, nie kosmetyka. W `pozyskania.www` siedzi tekst
   * przepisany ze strony ogłoszenia, więc `javascript:` albo `data:` może
   * tam trafić tą samą drogą co wszystko inne, a przekierowanie pod taki
   * adres jest luką, nie literówką.
   */
  try {
    const url = new URL(zProtokolem);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Zwiększa licznik przejść o jeden.
 *
 * Zwiększenie robi baza (`ile = ile + 1`), nie Node. Odczyt i zapis
 * w aplikacji gubiłby kliknięcia przy dwóch żądaniach naraz, a to jest
 * dokładnie ten moment, w którym ruch bywa największy.
 *
 * Nie przyjmuje ani nie zapisuje niczego o człowieku, który kliknął.
 * Nie ma na to parametru i to jest celowe.
 */
export async function zapiszPrzejscie(
  widz: Widz,
  dane: { companyId: string; eventId?: string | null; cel: CelPrzejscia },
): Promise<void> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszPrzejscie");

  const eventId = dane.eventId ?? null;

  /*
   * `onConflictDoUpdate` potrzebuje indeksu, w który ma celować, a mamy dwa
   * częściowe: osobny dla przejść z profilu i osobny dla przejść z imprezy.
   * Dlatego warunek `where` powtarza warunek indeksu — bez niego Postgres
   * nie wie, który z nich obsługuje ten konflikt.
   */
  if (eventId === null) {
    await db
      .insert(przejscia)
      .values({ companyId: dane.companyId, cel: dane.cel, ile: 1 })
      .onConflictDoUpdate({
        target: [przejscia.companyId, przejscia.cel, przejscia.dzien],
        targetWhere: sql`${przejscia.eventId} is null`,
        set: { ile: sql`${przejscia.ile} + 1` },
      });
    return;
  }

  await db
    .insert(przejscia)
    .values({ companyId: dane.companyId, eventId, cel: dane.cel, ile: 1 })
    .onConflictDoUpdate({
      target: [przejscia.companyId, przejscia.eventId, przejscia.cel, przejscia.dzien],
      targetWhere: sql`${przejscia.eventId} is not null`,
      set: { ile: sql`${przejscia.ile} + 1` },
    });
}

export type PodsumowaniePrzejsc = { cel: CelPrzejscia; ile: number };

/**
 * Ile przejść miały firmy zalogowanego człowieka w ostatnich `dni` dniach,
 * w rozbiciu na cele. Klucz mapy to slug firmy.
 *
 * TO JEST SPRZEDAŻ ABONAMENTU. Liczba widoczna, zanim ktokolwiek poprosi
 * o pieniądze, jest mocniejszym argumentem niż cennik: „w listopadzie
 * przysłaliśmy wam 47 osób na stronę” da się sprawdzić, a obietnica nie.
 *
 * O DOSTĘPIE ROZSTRZYGA CZŁONKOSTWO, nie `widz.companyId`. Człowiek bywa
 * w dwóch firmach (prowadzi salę i dorabia jako fotograf), a `Widz` niesie
 * jedną firmę naraz, więc sprawdzanie po nim pokazywałoby liczby tylko
 * jednej z nich i wyglądałoby to na zgubione dane. Członkostwo to ta sama
 * bariera, której używa `pobierzMojeFirmy`.
 *
 * Cudze liczby nie są publiczne: ile ruchu dostaje sala obok, jest
 * informacją handlową, a nie częścią profilu. Anonim dostaje pustą mapę.
 */
export async function podsumujPrzejsciaMoichFirm(
  widz: Widz,
  dni = 30,
): Promise<Map<string, PodsumowaniePrzejsc[]>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "podsumujPrzejsciaMoichFirm");

  if (widz.rodzaj === "anonim") return new Map();

  const wiersze = await db
    .select({
      slug: companies.slug,
      cel: przejscia.cel,
      ile: sql<number>`sum(${przejscia.ile})::int`,
    })
    .from(przejscia)
    .innerJoin(companies, eq(companies.id, przejscia.companyId))
    .innerJoin(
      companyMembers,
      and(
        eq(companyMembers.companyId, przejscia.companyId),
        eq(companyMembers.userId, widz.userId),
      ),
    )
    .where(sql`${przejscia.dzien} >= current_date - make_interval(days => ${dni})`)
    .groupBy(companies.slug, przejscia.cel);

  const wynik = new Map<string, PodsumowaniePrzejsc[]>();
  for (const w of wiersze) {
    const pozycja = { cel: w.cel, ile: Number(w.ile) };
    const lista = wynik.get(w.slug);
    if (lista) lista.push(pozycja);
    else wynik.set(w.slug, [pozycja]);
  }
  return wynik;
}
