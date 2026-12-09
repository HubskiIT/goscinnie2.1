import { createHmac, timingSafeEqual } from "node:crypto";
import { KONTAKT_EMAIL } from "@/lib/serwis";

const MAKS_ZNAKOW_ODPOWIEDZI = 2000;
const TOLERANCJA_CZASU_S = 300;
const WZORZEC_UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const WZORZEC_ADRESU = new RegExp(`zapytanie\\+(${WZORZEC_UUID})@`, "i");
const WZORZEC_TEMATU = new RegExp(`#(${WZORZEC_UUID})`, "i");

export type SrodowiskoOdpowiedzi = Readonly<Record<string, string | undefined>>;

/**
 * Adres Reply-To dla powiadomień wysyłanych do nieprzejętych firm.
 *
 * Gdy ustawiono `RESEND_INBOUND_DOMENA` (np. `odpowiedz.goscinnie.pl`), odpowiedź
 * wraca pod `zapytanie+<uuid>@<domena>` i trafia automatycznie do wątku klienta
 * przez webhook `/api/webhooks/resend-inbound`. Bez tej zmiennej kierujemy
 * odpowiedź na `KONTAKT_EMAIL`, żeby żadna wiadomość nie odbiła się w próżnię.
 */
export function adresOdpowiedziNaZapytanie(
  zapytanieId: string,
  srodowisko: SrodowiskoOdpowiedzi = process.env,
): string {
  const domena = srodowisko.RESEND_INBOUND_DOMENA?.trim();
  if (!domena) return KONTAKT_EMAIL;
  return `zapytanie+${zapytanieId}@${domena}`;
}

/** Wyciąga UUID zapytania z listy adresów `to`/`cc` albo awaryjnie z tematu listu. */
export function wyciagnijIdZapytania(
  adresy: readonly string[],
  temat?: string | null,
): string | null {
  for (const adres of adresy) {
    const dopasowanie = adres.match(WZORZEC_ADRESU);
    if (dopasowanie?.[1]) return dopasowanie[1].toLowerCase();
  }
  if (temat) {
    const dopasowanieTematu = temat.match(WZORZEC_TEMATU);
    if (dopasowanieTematu?.[1]) return dopasowanieTematu[1].toLowerCase();
  }
  return null;
}

function htmlNaTekst(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"');
}

const LINIE_CYTATU = [
  /^on .+wrote:\s*$/i,
  /^w dniu .+napisa[łl].*:\s*$/i,
  /^dnia .+pisze:\s*$/i,
  /^-{2,}\s*(original message|wiadomość oryginalna|przekazana wiadomość)\s*-{2,}/i,
  /^(od|from|temat|subject|wysłano|sent|data|date):\s+/i,
  /^>/,
];

/**
 * Zwraca samą nową treść odpowiedzi z maila: odcina cytowany wątek,
 * zdejmuje HTML (gdy brak wersji tekstowej) i pilnuje limitu czatu.
 */
export function wyczyscOdpowiedzZMaila(tekst: string | null, html: string | null): string {
  const surowe = tekst && tekst.trim().length > 0 ? tekst : html ? htmlNaTekst(html) : "";
  const linie = surowe.replace(/\r\n/g, "\n").split("\n");
  const czyste: string[] = [];

  for (const linia of linie) {
    const przycieta = linia.trim();
    if (LINIE_CYTATU.some((wzorzec) => wzorzec.test(przycieta))) break;
    czyste.push(linia.replace(/[ \t]+$/g, ""));
  }

  const wynik = czyste
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (wynik.length <= MAKS_ZNAKOW_ODPOWIEDZI) return wynik;
  return `${wynik.slice(0, MAKS_ZNAKOW_ODPOWIEDZI - 1).trimEnd()}…`;
}

export function weryfikujPodpisResend(
  cialo: string,
  naglowki: { id: string | null; timestamp: string | null; signature: string | null },
  sekret: string | undefined,
  terazMs: number = Date.now(),
): boolean {
  if (!sekret || !naglowki.id || !naglowki.timestamp || !naglowki.signature) return false;
  const czasS = Number(naglowki.timestamp);
  if (!Number.isFinite(czasS)) return false;
  if (Math.abs(Math.floor(terazMs / 1000) - czasS) > TOLERANCJA_CZASU_S) return false;

  const klucz = Buffer.from(sekret.replace(/^whsec_/, ""), "base64");
  if (klucz.length === 0) return false;

  const oczekiwany = createHmac("sha256", klucz)
    .update(`${naglowki.id}.${naglowki.timestamp}.${cialo}`)
    .digest("base64");
  const bufOczekiwany = Buffer.from(oczekiwany);

  for (const czlon of naglowki.signature.split(/\s+/)) {
    const [wersja, podpis] = czlon.split(",", 2);
    if (wersja !== "v1" || !podpis) continue;
    const bufPodpis = Buffer.from(podpis);
    if (bufPodpis.length === bufOczekiwany.length && timingSafeEqual(bufPodpis, bufOczekiwany)) {
      return true;
    }
  }
  return false;
}
