/**
 * GET /api/cron/opiekun-klienta, czyli cykliczny opiekun klienta.
 *
 * Woła go raz dziennie usługa `goscinnie-cron` na Railwayu, obok usługi
 * `goscinnie`, która serwuje stronę. Patrz decyzja 012.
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

/**
 * Czy nagłówek `Authorization` niesie poprawny sekret crona.
 *
 * WCZEŚNIEJ BYŁA TU FURTKA PO NAGŁÓWKU `User-Agent`. Przy pustym
 * `CRON_SECRET` przepuszczała każde żądanie zaczynające się od
 * `vercel-cron/`, bo na Vercelu tego nagłówka nie da się podrobić z zewnątrz.
 * Na Railwayu, czyli tam, gdzie ten serwis stoi, nagłówek jest zwykłym
 * tekstem i ustawi go dowolny człowiek z curlem. Furtka otwierała więc
 * wysyłkę maili do klientów i do lokali każdemu, kto zna adres endpointu.
 *
 * Zostaje jedna droga maszynowa: wspólny sekret. Brak sekretu po stronie
 * serwera nie przepuszcza niczego, tylko głośno odmawia, bo cicha zgoda
 * przy brakującej konfiguracji jest dokładnie tym, co ta zmiana usuwa.
 */
export function czyPoprawnySekretCrona(
  naglowekAuth: string | null,
  sekret: string | undefined,
): boolean {
  const oczekiwany = sekret?.trim();
  if (!oczekiwany) return false;
  return rownySekret(naglowekAuth ?? "", `Bearer ${oczekiwany}`);
}

async function czyAutoryzowaneWywolanie(zadanie: Request): Promise<boolean> {
  if (czyPoprawnySekretCrona(zadanie.headers.get("authorization"), process.env.CRON_SECRET)) {
    return true;
  }

  // Ręczne uruchomienie z panelu moderacji zostaje: człowiek z sesją moderatora.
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
