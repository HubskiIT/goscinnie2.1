/**
 * GET /api/cron/opiekun-klienta — cykliczny opiekun klienta uruchamiany przez Vercel Cron.
 *
 * Co robi automatycznie:
 *   1. Wygasza przeterminowane zlecenia (`open` -> `expired`).
 *   2. Przy zapytaniach bez odpowiedzi > 24h wysyła przypomnienie do lokalu
 *      oraz proponuje klientowi 1-klikowe wystawienie zlecenia na giełdzie.
 *   3. Przy otwartych zleceniach z 0 ofert > 24h automatycznie poszerza
 *      zasięg poszukiwań z 35 km do 65 km i powiadamia kolejne firmy oraz klienta.
 *   4. Przy zleceniach z ofertami czekającymi > 72h bez wyboru krótkiej listy
 *      wysyła klientowi podsumowanie z najniższą wyceną i linkiem do porównania.
 *
 * Każde zdarzenie jest rejestrowane w `automation_events` (`event_key` UNIQUE),
 * więc wielokrotne wywołanie endpointu jest całkowicie idempotentne.
 */
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { zlote } from "@/content/format";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  pobierzFirmyWPoszerzonymPasie,
  pobierzZapytaniaBezOdpowiedziDoEskalacji,
  pobierzZleceniaBezOfertDoPoszerzenia,
  pobierzZleceniaZOfertamiBezWyboru,
  wygasPrzeterminowaneZlecenia,
  zarezerwujZdarzenieAutomatyzacji,
} from "@/lib/db/queries/automatyzacja";
import { adresDodajZlecenieZKontekstem } from "@/lib/kontekst-klienta";
import { mozeModerowac, type Widz } from "@/lib/permissions";
import { pobierzNadawce } from "@/lib/poczta";
import { adresOdpowiedziNaZapytanie } from "@/lib/poczta/odpowiedzi";
import {
  eskalacjaZapytaniaNaGieldeDlaKlienta,
  noweZapytanieDlaNieprzejetejFirmy,
  noweZlecenieDlaFirmy,
  poszerzonoZasiegZleceniaDlaKlienta,
  przypomnienieOOfertachDlaKlienta,
  przypomnienieOZapytaniuDlaFirmy,
} from "@/lib/poczta/szablony";
import { przejecieProfilu as trasaPrzejecia } from "@/lib/trasy";

const WIDZ_CRON: Widz = {
  rodzaj: "moderator",
  userId: "00000000-0000-4000-8000-000000000000",
};

function rownySekret(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

async function czyAutoryzowaneWywolanie(zadanie: Request): Promise<boolean> {
  const sekret = process.env.CRON_SECRET?.trim();
  const naglowekAuth = zadanie.headers.get("authorization") ?? "";

  if (sekret) {
    if (rownySekret(naglowekAuth, `Bearer ${sekret}`)) return true;
  } else if ((zadanie.headers.get("user-agent") ?? "").startsWith("vercel-cron/")) {
    return true;
  }

  const widz = await widzZZadania(zadanie.headers);
  return mozeModerowac(widz).wolno;
}

export async function GET(zadanie: Request): Promise<NextResponse> {
  if (!(await czyAutoryzowaneWywolanie(zadanie))) {
    return NextResponse.json({ blad: "Brak autoryzacji." }, { status: 401 });
  }

  const baza = adresAplikacji();
  const nadawca = await pobierzNadawce();

  const wygaszone = await wygasPrzeterminowaneZlecenia(WIDZ_CRON);
  let eskalowaneZapytania = 0;
  let poszerzoneZlecenia = 0;
  let przypomnianeOferty = 0;

  const zapytania = await pobierzZapytaniaBezOdpowiedziDoEskalacji(WIDZ_CRON);
  if (zapytania.ok) {
    for (const zap of zapytania.dane) {
      const rezerwacja = await zarezerwujZdarzenieAutomatyzacji(
        WIDZ_CRON,
        `zapytanie-24h:${zap.id}`,
      );
      if (!rezerwacja.ok || !rezerwacja.dane) continue;

      const sciezkaZlecenia = adresDodajZlecenieZKontekstem({
        miejscowosc: zap.miejscowoscFirmy,
        goscie: zap.liczbaOsob,
        termin: zap.dataWydarzenia,
        opis: zap.wiadomosc,
      });

      await Promise.allSettled([
        nadawca.wyslij(
          zap.nieprzejetyProfil
            ? noweZapytanieDlaNieprzejetejFirmy({
                do: zap.wlascicielEmail,
                replyTo: adresOdpowiedziNaZapytanie(zap.id),
                zapytanieId: zap.id,
                nazwaFirmy: zap.nazwaFirmy,
                imieKlienta: zap.imieKlienta,
                telefonKlienta: zap.telefonKlienta,
                dataWydarzenia: zap.dataWydarzenia,
                liczbaOsob: zap.liczbaOsob,
                wiadomosc: zap.wiadomosc,
                adresWizytowki: `${baza}/f/${zap.firmaSlug}`,
                adresPrzejecia: `${baza}${trasaPrzejecia(zap.firmaSlug)}`,
              })
            : przypomnienieOZapytaniuDlaFirmy({
                do: zap.wlascicielEmail,
                nazwaFirmy: zap.nazwaFirmy,
                imieKlienta: zap.imieKlienta,
                adresWiadomosci: `${baza}/wiadomosci`,
              }),
        ),
        nadawca.wyslij(
          eskalacjaZapytaniaNaGieldeDlaKlienta({
            do: zap.emailKlienta,
            nazwaFirmy: zap.nazwaFirmy,
            adresDodajZlecenie: `${baza}${sciezkaZlecenia}`,
          }),
        ),
      ]);
      eskalowaneZapytania += 1;
    }
  }

  const bezOfert = await pobierzZleceniaBezOfertDoPoszerzenia(WIDZ_CRON);
  if (bezOfert.ok) {
    for (const zl of bezOfert.dane) {
      const rezerwacja = await zarezerwujZdarzenieAutomatyzacji(
        WIDZ_CRON,
        `zlecenie-poszerzenie:${zl.id}`,
      );
      if (!rezerwacja.ok || !rezerwacja.dane) continue;

      const szerszeFirmy = await pobierzFirmyWPoszerzonymPasie(
        WIDZ_CRON,
        zl.id,
        zl.liczbaOsob,
        35,
        65,
      );
      const emaileFirm = szerszeFirmy.ok ? szerszeFirmy.dane : [];

      if (emaileFirm.length > 0) {
        const adresZlecenia = `${baza}/zlecenia/${zl.id}`;
        await Promise.allSettled([
          ...emaileFirm.map((email) =>
            nadawca.wyslij(
              noweZlecenieDlaFirmy({
                do: email,
                okazja: zl.okazja,
                liczbaOsob: zl.liczbaOsob,
                dataWydarzenia: zl.dataWydarzenia,
                okolica: `${zl.miasto} i okolice do 65 km`,
                adresZlecenia,
              }),
            ),
          ),
          nadawca.wyslij(
            poszerzonoZasiegZleceniaDlaKlienta({
              do: zl.autorEmail,
              okazja: zl.okazja,
              nowyPromienKm: 65,
              powiadomionychFirm: emaileFirm.length,
              adresMoje: `${baza}/moje`,
            }),
          ),
        ]);
        poszerzoneZlecenia += 1;
      }
    }
  }

  const czekajaceOferty = await pobierzZleceniaZOfertamiBezWyboru(WIDZ_CRON);
  if (czekajaceOferty.ok) {
    for (const zl of czekajaceOferty.dane) {
      if (zl.liczbaOfert <= 0) continue;
      const rezerwacja = await zarezerwujZdarzenieAutomatyzacji(
        WIDZ_CRON,
        `zlecenie-oferty-72h:${zl.id}`,
      );
      if (!rezerwacja.ok || !rezerwacja.dane) continue;

      await Promise.allSettled([
        nadawca.wyslij(
          przypomnienieOOfertachDlaKlienta({
            do: zl.autorEmail,
            okazja: zl.okazja,
            liczbaOfert: zl.liczbaOfert,
            najnizszaCenaZlote: zlote(zl.najnizszaCenaGrosze),
            adresZlecenia: `${baza}/zlecenia/${zl.id}`,
          }),
        ),
      ]);
      przypomnianeOferty += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    wygaszoneZlecenia: wygaszone.ok ? wygaszone.dane : 0,
    eskalowaneZapytania,
    poszerzoneZlecenia,
    przypomnianeOferty,
  });
}
