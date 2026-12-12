import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { zapiszWyszukiwanie } from "@/lib/db/queries/wyszukiwania";
import { daneWyszukiwaniaSchemat } from "@/lib/validators/wyszukiwania";

const WZORZEC_BOTA = /bot|crawl|spider|slurp|headless|lighthouse|pingdom/i;

/**
 * POST /api/wyszukiwania — zapisuje anonimowy agregat zapytania z wyszukiwarki.
 *
 * Liczy wyłącznie treść kryteriów i informację, czy zwrócono wyniki, bez
 * danych osobowych. Błąd zapisu nie przerywa działania wyszukiwarki.
 */
export async function POST(zadanie: NextRequest) {
  const ua = zadanie.headers.get("user-agent") ?? "";
  if (WZORZEC_BOTA.test(ua)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: unknown;
  try {
    body = await zadanie.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const wejscie = daneWyszukiwaniaSchemat.safeParse(body);
  if (!wejscie.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    await zapiszWyszukiwanie({ rodzaj: "anonim" }, wejscie.data);
  } catch (blad) {
    console.error("Nie udało się zapisać wyszukiwania", blad);
  }

  return new NextResponse(null, { status: 204 });
}
