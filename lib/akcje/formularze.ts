"use server";

import type { ZodType } from "zod";
import type { StanFormularza } from "@/lib/formularze";
import { pobierzNadawce } from "@/lib/poczta";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import {
  schematAbonamentu,
  schematKontaktu,
  schematOferty,
  schematRejestracji,
  schematZapytania,
  schematZgloszenia,
} from "@/lib/validators/formularze";

function ucieknijHtml(tekst: string): string {
  return tekst
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Wspólna obsługa: sprawdź pola, zwróć błędy albo komunikat o budowie.
 *
 * Walidacja dzieje się na serwerze, więc działa też z wyłączonym
 * JavaScriptem. Nic nie zapisujemy, bo nie ma jeszcze gdzie.
 */
function sprawdz(schemat: ZodType, dane: FormData): StanFormularza {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = schemat.safeParse(wejscie);
  if (!wynik.success) {
    const bledy: Record<string, string[]> = {};
    for (const problem of wynik.error.issues) {
      const pole = String(problem.path[0] ?? "_");
      const dotychczasowe = bledy[pole] ?? [];
      dotychczasowe.push(problem.message);
      bledy[pole] = dotychczasowe;
    }
    const wartosci: Record<string, string> = {};
    for (const [pole, wartosc] of Object.entries(wejscie)) {
      if (typeof wartosc === "string") wartosci[pole] = wartosc;
    }
    return { status: "bledy", bledy, wartosci };
  }
  return { status: "wbudowie" };
}

export async function wyslijZapytanie(_poprzedni: StanFormularza, dane: FormData) {
  return sprawdz(schematZapytania, dane);
}

export async function wyslijKontakt(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = schematKontaktu.safeParse(wejscie);
  if (!wynik.success) return sprawdz(schematKontaktu, dane);

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij({
      do: KONTAKT_EMAIL,
      temat: `[Kontakt Gościnnie] ${wynik.data["k-temat"]}`,
      html: `<p><strong>Od:</strong> ${ucieknijHtml(wynik.data["k-mail"])}</p><p><strong>Temat:</strong> ${ucieknijHtml(wynik.data["k-temat"])}</p><p>${ucieknijHtml(wynik.data["k-tresc"]).replaceAll("\n", "<br/>")}</p>`,
    });
  } catch (blad) {
    console.error("wyslijKontakt:", blad);
    return {
      status: "bledy",
      bledy: { _: [`Nie udało się wysłać wiadomości. Napisz bezpośrednio na ${KONTAKT_EMAIL}.`] },
      wartosci: {
        "k-temat": wynik.data["k-temat"],
        "k-mail": wynik.data["k-mail"],
        "k-tresc": wynik.data["k-tresc"],
      },
    };
  }

  return {
    status: "informacja",
    tresc: "Wiadomość została wysłana. Odpowiemy na podany adres e-mail.",
  };
}

export async function wyslijZgloszenie(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = schematZgloszenia.safeParse(wejscie);
  if (!wynik.success) return sprawdz(schematZgloszenia, dane);

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij({
      do: KONTAKT_EMAIL,
      temat: `[Zgłoszenie treści] ${wynik.data["z-adres"]}`,
      html: `<p><strong>Zgłaszany adres:</strong> ${ucieknijHtml(wynik.data["z-adres"])}</p><p><strong>Powód:</strong><br/>${ucieknijHtml(wynik.data["z-powod"]).replaceAll("\n", "<br/>")}</p>`,
    });
  } catch (blad) {
    console.error("wyslijZgloszenie:", blad);
    return {
      status: "bledy",
      bledy: { _: [`Nie udało się wysłać zgłoszenia. Napisz bezpośrednio na ${KONTAKT_EMAIL}.`] },
      wartosci: {
        "z-adres": wynik.data["z-adres"],
        "z-powod": wynik.data["z-powod"],
      },
    };
  }

  return {
    status: "informacja",
    tresc: "Zgłoszenie zostało przyjęte i przekazane do sprawdzenia.",
  };
}

export async function wyslijRejestracje(_poprzedni: StanFormularza, dane: FormData) {
  return sprawdz(schematRejestracji, dane);
}

export async function wyslijOferte(_poprzedni: StanFormularza, dane: FormData) {
  return sprawdz(schematOferty, dane);
}

export async function wyslijZamowienieAbonamentu(_poprzedni: StanFormularza, dane: FormData) {
  return sprawdz(schematAbonamentu, dane);
}
