import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { adresAplikacji } from "@/lib/adres";
import { zapiszLosListuDoFirmy, zapiszOdpowiedzFirmyZMaila } from "@/lib/db/queries/zapytania";
import type { Widz } from "@/lib/permissions";
import { pobierzNadawce } from "@/lib/poczta";
import {
  weryfikujPodpisResend,
  wyciagnijIdZapytania,
  wyczyscOdpowiedzZMaila,
} from "@/lib/poczta/odpowiedzi";
import { odpowiedzNaZapytanieDlaKlienta } from "@/lib/poczta/szablony";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import { zdarzenieDoreczenia } from "@/lib/validators/poczta";

/**
 * Webhook odbioru poczty z Resend (`POST /api/webhooks/resend-inbound`).
 *
 * Kiedy nieprzejęta firma z katalogu odpowie bezpośrednio na powiadomienie e-mail
 * (adres `zapytanie+<uuid>@<RESEND_INBOUND_DOMENA>`), ten endpoint zapisuje jej
 * odpowiedź w wątku klienta na Gościnnie i wysyła klientowi powiadomienie.
 *
 * Ten sam adres przyjmuje zdarzenia `email.delivered` i `email.bounced`, czyli
 * los naszych listów do firm. Trzeba je zaznaczyć przy webhooku w panelu Resend.
 */
const WIDZ_WEBHOOK: Widz = {
  rodzaj: "moderator",
  userId: "00000000-0000-4000-8000-000000000000",
};

type ZdarzenieResendInbound = {
  type?: string;
  data?: {
    email_id?: string;
    id?: string;
    from?: string | null;
    to?: string[] | string | null;
    cc?: string[] | string | null;
    subject?: string | null;
    text?: string | null;
    html?: string | null;
  };
};

function normalizujListeAdresow(wartosc: string[] | string | null | undefined): string[] {
  if (!wartosc) return [];
  return Array.isArray(wartosc) ? wartosc : [wartosc];
}

function wyciagnijCzystyAdres(surowy: string | null | undefined): string {
  if (!surowy) return "";
  const wNawiasie = surowy.match(/<([^>]+)>/);
  return (wNawiasie?.[1] ?? surowy).trim().toLowerCase();
}

function czyAdresSystemowy(email: string): boolean {
  if (!email) return true;
  if (email.startsWith("mailer-daemon@") || email.startsWith("postmaster@")) return true;
  const domenaInbound = process.env.RESEND_INBOUND_DOMENA?.trim().toLowerCase();
  if (domenaInbound && email.endsWith(`@${domenaInbound}`)) return true;
  const nadawcaApp = wyciagnijCzystyAdres(process.env.POCZTA_NADAWCA);
  if (nadawcaApp && email === nadawcaApp) return true;
  if (email === KONTAKT_EMAIL.toLowerCase()) return true;
  return false;
}

async function pobierzTrescZResend(
  emailId: string | undefined,
  aktualnyTekst: string | null | undefined,
  aktualnyHtml: string | null | undefined,
): Promise<{ text: string | null; html: string | null }> {
  if (aktualnyTekst?.trim() || aktualnyHtml?.trim()) {
    return { text: aktualnyTekst ?? null, html: aktualnyHtml ?? null };
  }
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!emailId || !apiKey) {
    return { text: aktualnyTekst ?? null, html: aktualnyHtml ?? null };
  }

  try {
    const odpowiedz = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!odpowiedz.ok) return { text: null, html: null };
    const dane = (await odpowiedz.json()) as { text?: string | null; html?: string | null };
    return { text: dane.text ?? null, html: dane.html ?? null };
  } catch {
    return { text: null, html: null };
  }
}

export async function POST(request: NextRequest) {
  const suroweCialo = await request.text();
  const svixId = request.headers.get("svix-id");

  const podpisOk = weryfikujPodpisResend(
    suroweCialo,
    {
      id: svixId,
      timestamp: request.headers.get("svix-timestamp"),
      signature: request.headers.get("svix-signature"),
    },
    process.env.RESEND_WEBHOOK_SECRET,
  );
  if (!podpisOk) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let zdarzenie: ZdarzenieResendInbound;
  try {
    zdarzenie = JSON.parse(suroweCialo) as ZdarzenieResendInbound;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const los = zdarzenieDoreczenia.safeParse(zdarzenie);
  if (los.success) {
    const zapisLosu = await zapiszLosListuDoFirmy(
      WIDZ_WEBHOOK,
      los.data.data.email_id,
      los.data.type === "email.delivered"
        ? { rodzaj: "doreczony" }
        : { rodzaj: "odbity", powod: los.data.data.bounce?.message ?? "" },
    );
    return NextResponse.json({ status: "ok", zapisano: zapisLosu.ok && zapisLosu.dane });
  }

  if (zdarzenie.type !== "email.received" || !zdarzenie.data) {
    return NextResponse.json({ status: "ignored" });
  }

  const dane = zdarzenie.data;
  const nadawcaEmail = wyciagnijCzystyAdres(dane.from);
  if (czyAdresSystemowy(nadawcaEmail)) {
    return NextResponse.json({ status: "ignored", reason: "system_sender" });
  }

  const adresyOdbiorcow = [...normalizujListeAdresow(dane.to), ...normalizujListeAdresow(dane.cc)];
  const zapytanieId = wyciagnijIdZapytania(adresyOdbiorcow, dane.subject);
  if (!zapytanieId) {
    return NextResponse.json({ status: "ignored", reason: "missing_inquiry_id" });
  }

  const emailId = dane.email_id ?? dane.id ?? svixId ?? "";
  if (!emailId) {
    return NextResponse.json({ status: "ignored", reason: "missing_event_id" });
  }

  const { text, html } = await pobierzTrescZResend(dane.email_id ?? dane.id, dane.text, dane.html);
  const czystaTresc = wyczyscOdpowiedzZMaila(text, html);
  if (!czystaTresc) {
    return NextResponse.json({ status: "ignored", reason: "empty_body" });
  }

  const zapis = await zapiszOdpowiedzFirmyZMaila(WIDZ_WEBHOOK, {
    zapytanieId,
    idZdarzeniaPoczty: emailId,
    nadawcaEmail,
    tresc: czystaTresc,
  });

  if (!zapis.ok) {
    return NextResponse.json({ status: "ignored", reason: zapis.powod });
  }

  if (zapis.dane.zapisano) {
    try {
      const nadawca = await pobierzNadawce();
      const adresWiadomosci = `${adresAplikacji()}/wiadomosci?watek=${encodeURIComponent(zapis.dane.zapytanieId)}`;
      await nadawca.wyslij(
        odpowiedzNaZapytanieDlaKlienta({
          do: zapis.dane.nadawcaEmail,
          nazwaFirmy: zapis.dane.firmaNazwa,
          odpowiedz: czystaTresc,
          adresWiadomosci,
        }),
      );
    } catch (blad) {
      console.error(
        `Wysyłka powiadomienia e-mail do klienta po odpowiedzi z webhooka dla zapytania ${zapis.dane.zapytanieId} nie powiodła się:`,
        blad,
      );
    }
  }

  return NextResponse.json({
    status: "ok",
    zapisano: zapis.dane.zapisano,
    zapytanieId: zapis.dane.zapytanieId,
  });
}
