"use server";

import { headers } from "next/headers";

import type { ZodType } from "zod";
import { CENNIK, cena, NAZWY_OKRESOW, NAZWY_PLANOW, zlotePelne } from "@/content/cennik";
import { widzZZadania } from "@/lib/auth/widz";
import { zapiszZamowienieAbonamentu as zapiszZamowienie } from "@/lib/db/queries/zamowienia";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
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

/**
 * Zamówienie abonamentu z formularza na /cennik.
 *
 * Najważniejsza ścieżka w całym serwisie, bo jedyna, na której ktoś mówi
 * „chcę zapłacić”. Do 10 grudnia 2026 kończyła się komunikatem „serwis jest
 * w budowie” przy jednocześnie otwartym katalogu, który w pierwszym tygodniu
 * grudnia miał 5 540 wyświetleń w Google. Firma, która chciała kupić
 * abonament, odbijała się od atrapy, a my nie wiedzieliśmy, że przyszła.
 *
 * NIE POBIERA PIENIĘDZY i nie udaje, że pobiera. `utworzPlatnosc`
 * w lib/akcje/platnosc.ts istnieje, ale nie jest podpięte do żadnego ekranu
 * i wstawia `subscriptions.planId` jako zerowy identyfikator, którego nie ma
 * w tabeli `plans`, więc wywaliłoby się na kluczu obcym przy pierwszym
 * prawdziwym wywołaniu. Zamówienie jest więc zgłoszeniem woli zapłaty,
 * a fakturę wystawia się ręcznie. Przycisk na ekranie mówi dokładnie to.
 *
 * KOLEJNOŚĆ JEST CZĘŚCIĄ PROJEKTU: najpierw zapis, potem list. Awaria poczty
 * nie przewraca zapisu, bo wiersz w bazie jest tym, co zostaje, a list jest
 * tylko sposobem, żeby ktoś na niego spojrzał. Odwrotna kolejność znaczyłaby,
 * że chwilowa awaria Resenda odrzuca komuś zamówienie.
 *
 * CZŁOWIEK PO DRUGIEJ STRONIE NIE WIDZI AWARII POCZTY, inaczej niż przy
 * formularzu kontaktowym wyżej. Tam odbiorca komunikatu może napisać
 * bezpośrednio na podany adres i to go ratuje. Tutaj zamówienie jest już
 * zapisane i to jest cała prawda, jaka firmy dotyczy; komunikat o naszej
 * poczcie byłby dla niej wyłącznie niepokojący. Awaria idzie do dziennika
 * serwera, głośno, bo to my mamy z nią coś zrobić.
 *
 * KWOTA LICZONA NA SERWERZE, nie przyjmowana z formularza. Przeglądarka
 * podaje klasę, plan i okres, a `cena()` zamienia je na złotówki. Gdyby
 * kwota jechała w polu formularza, każdy mógłby zamówić plan za złotówkę
 * i mielibyśmy w skrzynce zamówienie nie do odróżnienia od prawdziwego.
 */
export async function wyslijZamowienieAbonamentu(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = schematAbonamentu.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const pola = wynik.data;
  const klasa = pola["a-klasa"];
  const plan = pola["a-plan"];
  const okres = pola["a-okres"];
  const kwotaZl = cena(klasa, okres, plan);

  const widz = await widzZZadania(await headers());

  const numer = await zapiszZamowienie(widz, {
    klasa,
    plan,
    okres,
    amountNetGrosze: kwotaZl * 100,
    nazwa: pola["a-nazwa"],
    nip: pola["a-nip"],
    ulica: pola["a-ulica"],
    kodMiasto: pola["a-kod-miasto"],
    email: pola["a-email"],
    /*
     * Firma dowiązywana tylko wtedy, gdy zamawiał ktoś, kto jest firmą.
     * Widz „klient” i „moderator” nie mają `companyId`, a „anonim” nie ma
     * nawet konta, i to jest najczęstszy przypadek, bo cennik jest publiczny.
     */
    companyId: widz.rodzaj === "firma" ? widz.companyId : null,
  });

  const wiersz = (etykieta: string, wartosc: string) =>
    `<tr><td style="padding:4px 16px 4px 0;color:#777">${etykieta}</td>` +
    `<td style="padding:4px 0"><strong>${ucieknijHtml(wartosc)}</strong></td></tr>`;

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij({
      do: KONTAKT_EMAIL,
      temat: `[Zamówienie abonamentu] ${pola["a-nazwa"]} — ${zlotePelne(kwotaZl)} netto`,
      html:
        `<p>Firma wypełniła zamówienie na stronie cennika. Pieniądze jeszcze nie wpłynęły: ` +
        `wystaw fakturę i włącz abonament ręcznie, kiedy wpłyną.</p><table>` +
        wiersz("Zamówienie", numer) +
        wiersz("Podmiot", pola["a-nazwa"]) +
        wiersz("NIP", pola["a-nip"]) +
        wiersz("Adres", `${pola["a-ulica"]}, ${pola["a-kod-miasto"]}`) +
        wiersz("E-mail", pola["a-email"]) +
        wiersz("Klasa", CENNIK[klasa].etykieta) +
        wiersz("Plan", NAZWY_PLANOW[plan]) +
        wiersz("Okres", NAZWY_OKRESOW[okres]) +
        wiersz("Kwota netto", zlotePelne(kwotaZl)) +
        `</table><p style="color:#999;font-size:13px">Kwota jest wyliczona na serwerze z cennika ` +
        `i zapisana przy zamówieniu, więc późniejsza zmiana cennika jej nie ruszy.</p>`,
    });
  } catch (blad) {
    console.error(`[zamowienie ${numer}] zapisane, powiadomienie nie poszło:`, blad);
  }

  return {
    status: "informacja",
    tresc:
      `Zamówienie przyjęte. Odezwiemy się na ${pola["a-email"]} z fakturą i ustalimy ` +
      "termin publikacji. Nie pobraliśmy żadnej opłaty.",
  };
}
