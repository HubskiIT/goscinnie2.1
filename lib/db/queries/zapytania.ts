import { and, asc, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { rozstrzygnijOdbiorceFirm } from "@/lib/db/odbiorcy-firm";
import { zarezerwujZdarzenieAutomatyzacji } from "@/lib/db/queries/automatyzacja";
import type { Wynik } from "@/lib/db/queries/wynik";
import { companies } from "@/lib/db/schema/katalog";
import { users } from "@/lib/db/schema/tozsamosc";
import { inquiries, inquiryMessages } from "@/lib/db/schema/zapytania";
import {
  mozeModerowac,
  type PowodOdmowy,
  upewnijSieZeGalazUprawnienIstnieje,
  type Widz,
} from "@/lib/permissions";
import type { DaneZapytaniaDoFirmy, DaneZapytaniaZbiorczego } from "@/lib/validators/zapytania";

export type OdmowaZapytania = PowodOdmowy | "brak-adresu";
export type WynikZapytania<T> = { ok: true; dane: T } | { ok: false; powod: OdmowaZapytania };

export type WiadomoscCzatu = {
  id: string;
  odFirmy: boolean;
  tresc: string;
  utworzono: Date;
};

export type WiadomoscWIdoku = {
  id: string;
  firmaNazwa: string;
  firmaSlug: string;
  nadawcaImie: string;
  nadawcaEmail: string;
  nadawcaTelefon: string | null;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  wiadomosc: string;
  odpowiedz: string | null;
  odpowiedzianoO: Date | null;
  utworzono: Date;
  zaktualizowano: Date;
  wiadomosciCzatu: WiadomoscCzatu[];
};

export type SkrzynkaWiadomosci = {
  wyslane: WiadomoscWIdoku[];
  otrzymane: WiadomoscWIdoku[];
};

export async function utworzZapytanie(
  widz: Widz,
  dane: DaneZapytaniaDoFirmy,
): Promise<
  WynikZapytania<{
    id: string;
    firmaNazwa: string;
    firmaSlug: string;
    wlascicielEmail: string;
    nieprzejetyProfil: boolean;
    nadawcaEmail: string;
  }>
> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "utworzZapytanie");
  if (widz.rodzaj === "anonim") return { ok: false, powod: "brak-dostepu" };

  const [nadawca] = await db
    .select({ email: users.email, telefon: users.phone })
    .from(users)
    .where(eq(users.id, widz.userId))
    .limit(1);
  if (!nadawca) return { ok: false, powod: "brak-dostepu" };

  const [firma] = await db
    .select({
      id: companies.id,
      nazwa: companies.name,
      slug: companies.slug,
      status: companies.status,
      wlascicielEmail: users.email,
    })
    .from(companies)
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(eq(companies.slug, dane.companySlug))
    .limit(1);

  if (!firma || firma.status === "suspended") {
    return { ok: false, powod: "brak-dostepu" };
  }

  const odbiorca = (
    await rozstrzygnijOdbiorceFirm([{ id: firma.id, wlascicielEmail: firma.wlascicielEmail }])
  ).get(firma.id);

  if (!odbiorca || odbiorca.email === null) {
    return { ok: false, powod: "brak-adresu" };
  }

  const wstawione = await db.transaction(async (tx) => {
    const [wiersz] = await tx
      .insert(inquiries)
      .values({
        companyId: firma.id,
        senderUserId: widz.userId,
        senderName: dane.imie,
        senderEmail: nadawca.email,
        senderPhone: dane.telefon,
        eventDate: dane.dataWydarzenia,
        guests: dane.liczbaOsob,
        message: dane.wiadomosc,
        odbiorcaPowiadomienia: odbiorca.email,
      })
      .returning({ id: inquiries.id, utworzono: inquiries.createdAt });

    if (!wiersz) throw new Error("utworzZapytanie: zapis nie zwrócił wiersza.");

    await tx.insert(inquiryMessages).values({
      inquiryId: wiersz.id,
      senderUserId: widz.userId,
      fromCompany: false,
      body: dane.wiadomosc,
      createdAt: wiersz.utworzono,
    });

    return wiersz;
  });

  if (nadawca.telefon === null && dane.telefon !== null) {
    await db
      .update(users)
      .set({ phone: dane.telefon, updatedAt: new Date() })
      .where(and(eq(users.id, widz.userId), isNull(users.phone)));
  }

  return {
    ok: true,
    dane: {
      id: wstawione.id,
      firmaNazwa: firma.nazwa,
      firmaSlug: firma.slug,
      wlascicielEmail: odbiorca.email,
      nieprzejetyProfil: odbiorca.nieprzejetyProfil,
      nadawcaEmail: nadawca.email,
    },
  };
}

export type WpisZbiorczy = {
  id: string;
  firmaNazwa: string;
  firmaSlug: string;
  wlascicielEmail: string;
  nieprzejetyProfil: boolean;
};

export async function utworzZapytaniaZbiorcze(
  widz: Widz,
  dane: DaneZapytaniaZbiorczego,
): Promise<WynikZapytania<{ wyslane: WpisZbiorczy[]; nadawcaEmail: string }>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "utworzZapytaniaZbiorcze");
  if (widz.rodzaj === "anonim") return { ok: false, powod: "brak-dostepu" };

  const unikalneSlugi = [...new Set(dane.companySlugs)];
  if (unikalneSlugi.length === 0) return { ok: false, powod: "brak-dostepu" };

  const [nadawca] = await db
    .select({ email: users.email, telefon: users.phone })
    .from(users)
    .where(eq(users.id, widz.userId))
    .limit(1);
  if (!nadawca) return { ok: false, powod: "brak-dostepu" };

  const firmy = await db
    .select({
      id: companies.id,
      nazwa: companies.name,
      slug: companies.slug,
      wlascicielEmail: users.email,
    })
    .from(companies)
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(and(inArray(companies.slug, unikalneSlugi), ne(companies.status, "suspended")));

  if (firmy.length === 0) {
    return { ok: false, powod: "brak-dostepu" };
  }

  const mapaOdbiorcow = await rozstrzygnijOdbiorceFirm(firmy);
  const firmyZAdresem = firmy.flatMap((firma) => {
    const odbiorca = mapaOdbiorcow.get(firma.id);
    if (!odbiorca || odbiorca.email === null) return [];
    return [
      { ...firma, odbiorcaEmail: odbiorca.email, nieprzejetyProfil: odbiorca.nieprzejetyProfil },
    ];
  });

  if (firmyZAdresem.length === 0) {
    return { ok: false, powod: "brak-adresu" };
  }

  const wyslane = await db.transaction(async (tx) => {
    const utworzone: WpisZbiorczy[] = [];
    for (const firma of firmyZAdresem) {
      const [wiersz] = await tx
        .insert(inquiries)
        .values({
          companyId: firma.id,
          senderUserId: widz.userId,
          senderName: dane.imie,
          senderEmail: nadawca.email,
          senderPhone: dane.telefon,
          eventDate: dane.dataWydarzenia,
          guests: dane.liczbaOsob,
          message: dane.wiadomosc,
          odbiorcaPowiadomienia: firma.odbiorcaEmail,
        })
        .returning({ id: inquiries.id, utworzono: inquiries.createdAt });

      if (wiersz) {
        await tx.insert(inquiryMessages).values({
          inquiryId: wiersz.id,
          senderUserId: widz.userId,
          fromCompany: false,
          body: dane.wiadomosc,
          createdAt: wiersz.utworzono,
        });

        utworzone.push({
          id: wiersz.id,
          firmaNazwa: firma.nazwa,
          firmaSlug: firma.slug,
          wlascicielEmail: firma.odbiorcaEmail,
          nieprzejetyProfil: firma.nieprzejetyProfil,
        });
      }
    }
    return utworzone;
  });

  if (nadawca.telefon === null && dane.telefon !== null) {
    await db
      .update(users)
      .set({ phone: dane.telefon, updatedAt: new Date() })
      .where(and(eq(users.id, widz.userId), isNull(users.phone)));
  }

  return { ok: true, dane: { wyslane, nadawcaEmail: nadawca.email } };
}

export type WynikWysylkiPowiadomienia =
  | { ok: true; odbiorca: string; idListu: string | null }
  | { ok: false; odbiorca: string; blad: string };

/**
 * Zapisuje wynik wysyłki powiadomienia e-mail do firmy dla danego zapytania.
 * Pozwala wyłapać odrzucone wysyłki Resend i automatycznie je ponowić.
 */
export async function zapiszWynikPowiadomieniaFirmy(
  widz: Widz,
  zapytanieId: string,
  wynik: WynikWysylkiPowiadomienia,
): Promise<Wynik<boolean>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszWynikPowiadomieniaFirmy");
  if (widz.rodzaj === "anonim") return { ok: false, powod: "brak-dostepu" };

  const [wiersz] = await db
    .select({ id: inquiries.id, senderUserId: inquiries.senderUserId })
    .from(inquiries)
    .where(eq(inquiries.id, zapytanieId))
    .limit(1);

  if (!wiersz) return { ok: false, powod: "brak-dostepu" };
  if (wiersz.senderUserId !== widz.userId && !mozeModerowac(widz).wolno) {
    return { ok: false, powod: "brak-dostepu" };
  }

  const teraz = new Date();
  await db
    .update(inquiries)
    .set(
      wynik.ok
        ? {
            odbiorcaPowiadomienia: wynik.odbiorca,
            powiadomionoFirmeO: teraz,
            bladPowiadomienia: null,
            /*
             * Nowy list ma własny los. Doręczenie albo odbicie poprzedniego
             * nic o nim nie mówi, więc zaczynamy od czystego stanu.
             */
            idWiadomosciPoczty: wynik.idListu,
            doreczonoFirmieO: null,
            odbitoO: null,
            powodOdbicia: null,
            updatedAt: teraz,
          }
        : {
            odbiorcaPowiadomienia: wynik.odbiorca,
            powiadomionoFirmeO: null,
            bladPowiadomienia: wynik.blad.slice(0, 1000) || "Nieznany błąd wysyłki.",
            updatedAt: teraz,
          },
    )
    .where(eq(inquiries.id, zapytanieId));

  return { ok: true, dane: true };
}

export type LosListu =
  | { rodzaj: "doreczony" }
  | {
      rodzaj: "odbity";
      powod: string;
    };

/**
 * Zapisuje, co stało się z listem do firmy po przyjęciu go przez Resend.
 *
 * Zwraca `false`, gdy numeru listu nie zna żadne zapytanie. To codzienność,
 * a nie błąd: Resend zgłasza też kody logowania i listy do klientów.
 *
 * Odbicie wygrywa z doręczeniem. Serwer poczty potrafi przyjąć list, a dopiero
 * potem go odrzucić, i zdarzenia mogą dotrzeć do nas w dowolnej kolejności.
 */
export async function zapiszLosListuDoFirmy(
  widz: Widz,
  idListu: string,
  los: LosListu,
): Promise<Wynik<boolean>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const teraz = new Date();
  const zmienione = await db
    .update(inquiries)
    .set(
      los.rodzaj === "doreczony"
        ? { doreczonoFirmieO: teraz, updatedAt: teraz }
        : {
            doreczonoFirmieO: null,
            odbitoO: teraz,
            powodOdbicia: los.powod.slice(0, 1000) || "Serwer poczty nie podał powodu.",
            updatedAt: teraz,
          },
    )
    .where(
      and(
        eq(inquiries.idWiadomosciPoczty, idListu),
        los.rodzaj === "doreczony" ? isNull(inquiries.odbitoO) : undefined,
      ),
    )
    .returning({ id: inquiries.id });

  return { ok: true, dane: zmienione.length > 0 };
}

type SurowyWierszZapytania = Omit<WiadomoscWIdoku, "wiadomosciCzatu">;

const KOLUMNY_ZAPYTANIA = {
  id: inquiries.id,
  firmaNazwa: companies.name,
  firmaSlug: companies.slug,
  nadawcaImie: inquiries.senderName,
  nadawcaEmail: inquiries.senderEmail,
  nadawcaTelefon: inquiries.senderPhone,
  dataWydarzenia: inquiries.eventDate,
  liczbaOsob: inquiries.guests,
  wiadomosc: inquiries.message,
  odpowiedz: inquiries.replyText,
  odpowiedzianoO: inquiries.repliedAt,
  utworzono: inquiries.createdAt,
  zaktualizowano: inquiries.updatedAt,
};

function dolaczHistorieCzatu(
  wiersze: SurowyWierszZapytania[],
  mapaWiadomosci: Map<string, WiadomoscCzatu[]>,
): WiadomoscWIdoku[] {
  return wiersze.map((w) => {
    const zapisane = mapaWiadomosci.get(w.id);
    if (zapisane && zapisane.length > 0) {
      return { ...w, wiadomosciCzatu: zapisane };
    }

    const zapasowe: WiadomoscCzatu[] = [
      {
        id: `${w.id}-start`,
        odFirmy: false,
        tresc: w.wiadomosc,
        utworzono: w.utworzono,
      },
    ];
    if (w.odpowiedz) {
      zapasowe.push({
        id: `${w.id}-odp`,
        odFirmy: true,
        tresc: w.odpowiedz,
        utworzono: w.odpowiedzianoO ?? w.zaktualizowano,
      });
    }
    return { ...w, wiadomosciCzatu: zapasowe };
  });
}

export async function pobierzMojeWiadomosci(widz: Widz): Promise<SkrzynkaWiadomosci> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzMojeWiadomosci");
  if (widz.rodzaj === "anonim") return { wyslane: [], otrzymane: [] };

  const suroweWyslane = await db
    .select(KOLUMNY_ZAPYTANIA)
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .where(eq(inquiries.senderUserId, widz.userId))
    .orderBy(desc(inquiries.updatedAt), desc(inquiries.createdAt))
    .limit(50);

  let suroweOtrzymane: SurowyWierszZapytania[] = [];
  if (widz.rodzaj === "firma") {
    suroweOtrzymane = await db
      .select(KOLUMNY_ZAPYTANIA)
      .from(inquiries)
      .innerJoin(companies, eq(companies.id, inquiries.companyId))
      .where(eq(inquiries.companyId, widz.companyId))
      .orderBy(desc(inquiries.updatedAt), desc(inquiries.createdAt))
      .limit(50);
  } else if (mozeModerowac(widz).wolno) {
    suroweOtrzymane = await db
      .select(KOLUMNY_ZAPYTANIA)
      .from(inquiries)
      .innerJoin(companies, eq(companies.id, inquiries.companyId))
      .where(ne(companies.status, "suspended"))
      .orderBy(desc(inquiries.updatedAt), desc(inquiries.createdAt))
      .limit(50);
  }

  const idiki = [...new Set([...suroweWyslane, ...suroweOtrzymane].map((w) => w.id))];
  const mapaWiadomosci = new Map<string, WiadomoscCzatu[]>();

  if (idiki.length > 0) {
    const wierszeCzatu = await db
      .select({
        id: inquiryMessages.id,
        inquiryId: inquiryMessages.inquiryId,
        odFirmy: inquiryMessages.fromCompany,
        tresc: inquiryMessages.body,
        utworzono: inquiryMessages.createdAt,
      })
      .from(inquiryMessages)
      .where(inArray(inquiryMessages.inquiryId, idiki))
      .orderBy(asc(inquiryMessages.createdAt));

    for (const m of wierszeCzatu) {
      const lista = mapaWiadomosci.get(m.inquiryId) ?? [];
      lista.push({
        id: m.id,
        odFirmy: m.odFirmy,
        tresc: m.tresc,
        utworzono: m.utworzono,
      });
      mapaWiadomosci.set(m.inquiryId, lista);
    }
  }

  return {
    wyslane: dolaczHistorieCzatu(suroweWyslane, mapaWiadomosci),
    otrzymane: dolaczHistorieCzatu(suroweOtrzymane, mapaWiadomosci),
  };
}

export async function wyslijWiadomoscCzatu(
  widz: Widz,
  zapytanieId: string,
  tresc: string,
  nadawcaRola?: "klient" | "firma",
  nowaDataWydarzenia?: string | null,
): Promise<
  Wynik<{
    zapytanieId: string;
    wiadomoscId: string;
    utworzono: Date;
    odFirmy: boolean;
    odbiorcaEmail: string | null;
    nieprzejetyProfil: boolean;
    nadawcaNazwa: string;
    firmaNazwa: string;
    firmaSlug: string;
    nadawcaEmail: string;
    klientTelefon: string | null;
    dataWydarzenia: string | null;
    liczbaOsob: number | null;
  }>
> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "wyslijWiadomoscCzatu");
  if (widz.rodzaj === "anonim") return { ok: false, powod: "brak-dostepu" };

  const [wiersz] = await db
    .select({
      id: inquiries.id,
      companyId: inquiries.companyId,
      senderUserId: inquiries.senderUserId,
      nadawcaImie: inquiries.senderName,
      nadawcaEmail: inquiries.senderEmail,
      klientTelefon: inquiries.senderPhone,
      dataWydarzenia: inquiries.eventDate,
      liczbaOsob: inquiries.guests,
      repliedAt: inquiries.repliedAt,
      firmaNazwa: companies.name,
      firmaSlug: companies.slug,
      wlascicielEmail: users.email,
    })
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .innerJoin(users, eq(users.id, companies.ownerUserId))
    .where(eq(inquiries.id, zapytanieId))
    .limit(1);

  if (!wiersz) return { ok: false, powod: "brak-dostepu" };

  const czyNadawca = wiersz.senderUserId === widz.userId;
  const czyFirma = widz.rodzaj === "firma" && widz.companyId === wiersz.companyId;
  const czyMod = mozeModerowac(widz).wolno;

  if (!czyNadawca && !czyFirma && !czyMod) {
    return { ok: false, powod: "brak-dostepu" };
  }

  let odFirmy: boolean;
  if (nadawcaRola === "firma") {
    if (!czyFirma && !czyMod) return { ok: false, powod: "brak-dostepu" };
    odFirmy = true;
  } else if (nadawcaRola === "klient") {
    if (!czyNadawca) return { ok: false, powod: "brak-dostepu" };
    odFirmy = false;
  } else {
    odFirmy = czyFirma || (!czyNadawca && czyMod);
  }

  const teraz = new Date();
  const zapisana = await db.transaction(async (tx) => {
    const [nowa] = await tx
      .insert(inquiryMessages)
      .values({
        inquiryId: zapytanieId,
        senderUserId: widz.userId,
        fromCompany: odFirmy,
        body: tresc,
        createdAt: teraz,
      })
      .returning({ id: inquiryMessages.id, utworzono: inquiryMessages.createdAt });

    if (!nowa) throw new Error("wyslijWiadomoscCzatu: zapis nie zwrócił wiersza.");

    if (odFirmy && wiersz.repliedAt === null) {
      await tx
        .update(inquiries)
        .set({
          replyText: tresc,
          repliedAt: teraz,
          updatedAt: teraz,
          ...(nowaDataWydarzenia ? { eventDate: nowaDataWydarzenia } : {}),
        })
        .where(eq(inquiries.id, zapytanieId));
    } else {
      await tx
        .update(inquiries)
        .set({
          updatedAt: teraz,
          ...(nowaDataWydarzenia ? { eventDate: nowaDataWydarzenia } : {}),
        })
        .where(eq(inquiries.id, zapytanieId));
    }

    return nowa;
  });

  const odbiorcaFirmy = odFirmy
    ? null
    : (
        await rozstrzygnijOdbiorceFirm([
          { id: wiersz.companyId, wlascicielEmail: wiersz.wlascicielEmail },
        ])
      ).get(wiersz.companyId);

  return {
    ok: true,
    dane: {
      zapytanieId: wiersz.id,
      wiadomoscId: zapisana.id,
      utworzono: zapisana.utworzono,
      odFirmy,
      odbiorcaEmail: odFirmy ? wiersz.nadawcaEmail : (odbiorcaFirmy?.email ?? null),
      nieprzejetyProfil: odFirmy ? false : (odbiorcaFirmy?.nieprzejetyProfil ?? false),
      nadawcaNazwa: odFirmy ? wiersz.firmaNazwa : wiersz.nadawcaImie,
      firmaNazwa: wiersz.firmaNazwa,
      firmaSlug: wiersz.firmaSlug,
      nadawcaEmail: wiersz.nadawcaEmail,
      klientTelefon: wiersz.klientTelefon,
      dataWydarzenia: nowaDataWydarzenia ?? wiersz.dataWydarzenia,
      liczbaOsob: wiersz.liczbaOsob,
    },
  };
}

export async function odpowiedzNaZapytanie(
  widz: Widz,
  zapytanieId: string,
  odpowiedz: string,
): Promise<Wynik<{ nadawcaEmail: string; firmaNazwa: string }>> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "odpowiedzNaZapytanie");
  const wynik = await wyslijWiadomoscCzatu(widz, zapytanieId, odpowiedz, "firma");
  if (!wynik.ok) return wynik;

  return {
    ok: true,
    dane: { nadawcaEmail: wynik.dane.nadawcaEmail, firmaNazwa: wynik.dane.firmaNazwa },
  };
}

export type WynikOdpowiedziZMaila =
  | {
      zapisano: false;
      zapytanieId: string;
      nadawcaEmail: string;
      firmaNazwa: string;
      firmaSlug: string;
    }
  | {
      zapisano: true;
      wiadomoscId: string;
      zapytanieId: string;
      nadawcaEmail: string;
      firmaNazwa: string;
      firmaSlug: string;
    };

/**
 * Zapisuje w czacie odpowiedź firmy przysłaną bezpośrednio e-mailem (webhook Resend Inbound).
 * Idempotentnie po `idZdarzeniaPoczty`, dzięki czemu powtórzone wywołania webhooka nie dublują wiadomości.
 */
export async function zapiszOdpowiedzFirmyZMaila(
  widz: Widz,
  dane: {
    zapytanieId: string;
    idZdarzeniaPoczty: string;
    nadawcaEmail: string;
    tresc: string;
  },
): Promise<Wynik<WynikOdpowiedziZMaila>> {
  const rozstrzygniecie = mozeModerowac(widz);
  if (!rozstrzygniecie.wolno) return { ok: false, powod: rozstrzygniecie.powod };

  const tresc = dane.tresc.trim();
  if (!tresc) return { ok: false, powod: "brak-dostepu" };

  const [wiersz] = await db
    .select({
      id: inquiries.id,
      ownerUserId: companies.ownerUserId,
      nadawcaEmail: inquiries.senderEmail,
      repliedAt: inquiries.repliedAt,
      firmaNazwa: companies.name,
      firmaSlug: companies.slug,
    })
    .from(inquiries)
    .innerJoin(companies, eq(companies.id, inquiries.companyId))
    .where(eq(inquiries.id, dane.zapytanieId))
    .limit(1);

  if (!wiersz) return { ok: false, powod: "brak-dostepu" };

  if (dane.nadawcaEmail.trim().toLowerCase() === wiersz.nadawcaEmail.trim().toLowerCase()) {
    return { ok: false, powod: "brak-dostepu" };
  }

  const rezerwacja = await zarezerwujZdarzenieAutomatyzacji(
    widz,
    `inbound-email:${dane.idZdarzeniaPoczty}`,
  );
  if (!rezerwacja.ok) return rezerwacja;
  if (!rezerwacja.dane) {
    return {
      ok: true,
      dane: {
        zapisano: false,
        zapytanieId: wiersz.id,
        nadawcaEmail: wiersz.nadawcaEmail,
        firmaNazwa: wiersz.firmaNazwa,
        firmaSlug: wiersz.firmaSlug,
      },
    };
  }

  const teraz = new Date();
  const zapisana = await db.transaction(async (tx) => {
    const [nowa] = await tx
      .insert(inquiryMessages)
      .values({
        inquiryId: wiersz.id,
        senderUserId: wiersz.ownerUserId,
        fromCompany: true,
        body: tresc,
        createdAt: teraz,
      })
      .returning({ id: inquiryMessages.id });

    if (!nowa) throw new Error("zapiszOdpowiedzFirmyZMaila: zapis nie zwrócił wiersza.");

    if (wiersz.repliedAt === null) {
      await tx
        .update(inquiries)
        .set({ replyText: tresc, repliedAt: teraz, updatedAt: teraz })
        .where(eq(inquiries.id, wiersz.id));
    } else {
      await tx.update(inquiries).set({ updatedAt: teraz }).where(eq(inquiries.id, wiersz.id));
    }

    return nowa;
  });

  return {
    ok: true,
    dane: {
      zapisano: true,
      wiadomoscId: zapisana.id,
      zapytanieId: wiersz.id,
      nadawcaEmail: wiersz.nadawcaEmail,
      firmaNazwa: wiersz.firmaNazwa,
      firmaSlug: wiersz.firmaSlug,
    },
  };
}
