"use server";

import { revalidatePath } from "next/cache";
/**
 * Akcje panelu moderacji: przyjęcie wpisu i odesłanie go z komentarzem.
 *
 * Co tu jest: ustalenie widza, walidacja wejścia, zawiadomienie właściciela
 * i tłumaczenie wyniku na stan formularza. SQL-u nie ma ani jednej linii,
 * bo cały mieszka w `lib/db/queries/moderacja.ts` — zasada 3 z CLAUDE.md.
 *
 * KOLEJNOŚĆ JEST CZĘŚCIĄ PROJEKTU: najpierw decyzja, potem list. Decyzja ma
 * zapaść także wtedy, gdy poczta leży, bo wpis czekający w kolejce blokuje
 * człowieka po drugiej stronie. Nieudana wysyłka kończy się ostrzeżeniem
 * dla moderatora, a nie cofnięciem decyzji: cofnięta zgoda z powodu awarii
 * Resenda byłaby najgorszym z możliwych wyników.
 */
import { headers } from "next/headers";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type Decyzja,
  edytujFirmeModeratora,
  pobierzAdresataDecyzji,
  rozstrzygnij,
  rozstrzygnijPrzejecie,
  utworzImprezeModeratora,
  utworzOgloszenieModeratora,
  utworzZlecenieModeratora,
  zmienStatusFirmyModerator,
} from "@/lib/db/queries/moderacja";
import { pobierzDopasowaneFirmyDoZlecenia } from "@/lib/db/queries/requests";
import { dodajZdjecieModeratora } from "@/lib/db/queries/zdjecia";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { odswiezKatalog } from "@/lib/odswiez-katalog";
import { pobierzNadawce } from "@/lib/poczta";
import { decyzjaModeracjiWpisu, noweZlecenieDlaFirmy } from "@/lib/poczta/szablony";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import {
  daneDecyzjiModeracji,
  daneEdycjiFirmyModeratora,
  daneNowegoOgloszeniaModeratora,
  daneNowejImprezyModeratora,
  daneZmianyStatusuFirmy,
} from "@/lib/validators/moderacja";
import { daneNowegoZlecenia } from "@/lib/validators/zlecenia";
import { MAKS_ZDJEC } from "@/lib/zdjecia/granice";
import { przygotujZdjecie } from "@/lib/zdjecia/obrobka";
import { sciezkaZdjecia, wyslijZdjecie } from "@/lib/zdjecia/skladowanie";

export async function rozstrzygnijZgloszenie(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneDecyzjiModeracji.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());

  const decyzja: Decyzja =
    wynik.data.decyzja === "zgoda"
      ? { rodzaj: "zgoda" }
      : { rodzaj: "odmowa", powod: wynik.data.powod };

  const rozstrzygniete = await rozstrzygnij(widz, wynik.data.zgloszenieId, decyzja);
  if (!rozstrzygniete.ok) {
    /*
     * Jedna odpowiedź na brak uprawnień i na zgłoszenie rozstrzygnięte
     * przez kogoś innego w międzyczasie. Dla moderatora wniosek jest ten
     * sam: nie ma tu nic do zrobienia, odśwież listę.
     */
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Tego zgłoszenia już nie ma w kolejce. Odśwież listę.",
    };
  }

  const wpis = rozstrzygniete.dane;
  odswiezKatalog();
  revalidatePath("/moderacja");

  const adresat = await pobierzAdresataDecyzji(widz, wpis.subjectKind, wpis.subjectId);
  if (!adresat.ok || adresat.dane === null) {
    /*
     * Decyzja zapadła, tylko nie ma komu o niej napisać: zgłoszenie dotyczy
     * przedmiotu, którego ta funkcja jeszcze nie rozpoznaje (impreza,
     * zlecenie). Mówimy o tym wprost, zamiast milczeć, bo moderator ma
     * wiedzieć, że właściciel się nie dowie.
     */
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Decyzja zapisana, ale nie wysłaliśmy powiadomienia: nie znaleźliśmy adresata.",
    };
  }

  try {
    const nadawca = await pobierzNadawce();
    const baza = adresAplikacji();
    const docelowyPanel = wpis.subjectKind === "request" ? `${baza}/moje` : `${baza}/panel`;
    await nadawca.wyslij(
      decyzjaModeracjiWpisu(adresat.dane.email, adresat.dane.nazwaFirmy, decyzja, docelowyPanel),
    );

    if (decyzja.rodzaj === "zgoda" && wpis.subjectKind === "request") {
      const dopasowanie = await pobierzDopasowaneFirmyDoZlecenia(widz, wpis.subjectId, 35);
      if (dopasowanie && dopasowanie.emails.length > 0) {
        const adresZlecenia = `${baza}/zlecenia/${wpis.subjectId}`;
        await Promise.allSettled(
          dopasowanie.emails.map((email) =>
            nadawca.wyslij(
              noweZlecenieDlaFirmy({
                do: email,
                okazja: dopasowanie.okazja,
                liczbaOsob: dopasowanie.liczbaOsob,
                dataWydarzenia: dopasowanie.dataWydarzenia,
                okolica: dopasowanie.okolica,
                adresZlecenia,
              }),
            ),
          ),
        );
      }
    }
  } catch {
    /*
     * Awaria poczty nie cofa decyzji. Właściciel i tak zobaczy stan wpisu
     * w panelu, bo panel czyta z bazy, a nie ze skrzynki. Moderator dostaje
     * ostrzeżenie, żeby wiedział, że list nie poszedł, i mógł napisać sam.
     */
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Decyzja zapisana, ale powiadomienie nie poszło na ${adresat.dane.email}. Napisz ręcznie.`,
    };
  }

  return {
    status: "informacja",
    tresc:
      decyzja.rodzaj === "zgoda"
        ? `„${adresat.dane.nazwaFirmy}” jest w katalogu. Właściciel dostał powiadomienie.`
        : `„${adresat.dane.nazwaFirmy}” wróciła do poprawki. Właściciel dostał Twój komentarz.`,
  };
}

export async function zmienStatusFirmy(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneZmianyStatusuFirmy.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zmienione = await zmienStatusFirmyModerator(widz, wynik.data.companyId, wynik.data.akcja);
  if (!zmienione.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Brak uprawnień lub firma nie istnieje.",
    };
  }

  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");
  revalidatePath(`/f/${zmienione.dane.slug}`);

  const komunikat =
    wynik.data.akcja === "zatwierdz"
      ? `„${zmienione.dane.nazwa}” zatwierdzona i widoczna w katalogu.`
      : wynik.data.akcja === "zawies"
        ? `„${zmienione.dane.nazwa}” została zawieszona i ukryta z katalogu.`
        : `„${zmienione.dane.nazwa}” została przywrócona do katalogu.`;

  return { status: "informacja", tresc: komunikat };
}

export async function dodajOgloszenieModeratora(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowegoOgloszeniaModeratora.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await utworzOgloszenieModeratora(widz, wynik.data);
  if (!zapis.ok) {
    const komunikat =
      zapis.powod === "nieznany-wlasciciel"
        ? "Nie znaleziono użytkownika o podanym adresie e-mail."
        : zapis.powod === "miejscowosc-bez-wspolrzednych"
          ? "Wybierz miejscowość z listy podpowiedzi."
          : zapis.powod === "nieznana-kategoria"
            ? "Wybierz poprawną kategorię."
            : "Nie masz uprawnień do dodania ogłoszenia jako moderator.";
    return { status: "bledy", bledy: { _: [komunikat] }, wartosci: {} };
  }

  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");
  revalidatePath(`/f/${zapis.dane.slug}`);

  return {
    status: "informacja",
    tresc: `Dodano ogłoszenie „${zapis.dane.nazwa}”.`,
    odnosnik: {
      tekst: "Zobacz profil w katalogu",
      adres: `/f/${zapis.dane.slug}`,
    },
  };
}

export async function dodajImprezeModeratora(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowejImprezyModeratora.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await utworzImprezeModeratora(widz, wynik.data);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { _: ["Nie udało się dodać imprezy. Sprawdź wybrany lokal i datę."] },
      wartosci: Object.fromEntries(
        Object.entries(wejscie).map(([k, v]) => [k, typeof v === "string" ? v : ""]),
      ),
    };
  }

  revalidatePath("/moderacja");
  revalidatePath("/imprezy");
  revalidatePath(`/imprezy/${zapis.dane.slug}`);

  return {
    status: "informacja",
    tresc: `Impreza „${zapis.dane.nazwa}” jest już widoczna w zapowiedziach.`,
    odnosnik: {
      tekst: "Zobacz imprezę",
      adres: `/imprezy/${zapis.dane.slug}`,
    },
  };
}

export async function dodajZlecenieModeratora(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowegoZlecenia.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await utworzZlecenieModeratora(widz, wynik.data);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { _: ["Nie udało się dodać zlecenia. Sprawdź miejscowość i okazję."] },
      wartosci: {},
    };
  }

  revalidatePath("/moderacja");
  revalidatePath("/zlecenia");

  return {
    status: "informacja",
    tresc: "Zlecenie zostało dodane i zatwierdzone na giełdzie.",
    odnosnik: {
      tekst: "Zobacz zlecenie",
      adres: `/zlecenia/${zapis.dane.id}`,
    },
  };
}

export async function edytujFirme(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneEdycjiFirmyModeratora.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await edytujFirmeModeratora(widz, wynik.data);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { _: ["Nie udało się zapisać zmian firmy."] },
      wartosci: {},
    };
  }

  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");
  revalidatePath(`/f/${zapis.dane.slug}`);

  return {
    status: "informacja",
    tresc: `Zapisano zmiany w „${zapis.dane.nazwa}”.`,
  };
}

export async function dodajZdjecieModeratoraAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const companyId = dane.get("companyId");
  const plik = dane.get("zdjecie");

  if (typeof companyId !== "string" || !/^[0-9a-f-]{36}$/i.test(companyId)) {
    return { status: "bledy", bledy: { _: ["Nieprawidłowa firma."] }, wartosci: {} };
  }
  if (!(plik instanceof File) || plik.size === 0) {
    return { status: "bledy", bledy: { _: ["Wybierz plik ze zdjęciem."] }, wartosci: {} };
  }

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj !== "moderator") {
    return { status: "bledy", bledy: { _: ["Brak uprawnień moderatora."] }, wartosci: {} };
  }

  const obrobione = await przygotujZdjecie(Buffer.from(await plik.arrayBuffer()), plik.type);
  if (!obrobione.ok) {
    return {
      status: "bledy",
      bledy: { _: ["Nieobsługiwany lub zbyt duży plik zdjęcia."] },
      wartosci: {},
    };
  }

  const sciezka = sciezkaZdjecia(companyId, Date.now());
  const wyslane = await wyslijZdjecie(sciezka, obrobione.zdjecie.dane);
  if (!wyslane.ok) {
    console.error(`Moderator photo upload error for ${companyId}:`, wyslane.blad.opis);
    return {
      status: "bledy",
      bledy: { _: [`Nie udało się wysłać zdjęcia. Napisz na ${KONTAKT_EMAIL}.`] },
      wartosci: {},
    };
  }

  const zapis = await dodajZdjecieModeratora(widz, companyId, {
    sciezka,
    szerokosc: obrobione.zdjecie.szerokosc,
    wysokosc: obrobione.zdjecie.wysokosc,
    kluczWysylki: crypto.randomUUID(),
  });

  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: {
        _: [
          zapis.powod === "limit-zdjec"
            ? `Firma ma już maksymalną liczbę ${MAKS_ZDJEC} zdjęć.`
            : "Brak uprawnień do dodania zdjęcia.",
        ],
      },
      wartosci: {},
    };
  }

  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");

  return { status: "informacja", tresc: "Zdjęcie zostało dodane do profilu firmy." };
}

export async function rozstrzygnijPrzejecieAkcja(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wniosekId = dane.get("wniosekId");
  const decyzja = dane.get("decyzja");
  if (
    typeof wniosekId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(wniosekId) ||
    (decyzja !== "zatwierdz" && decyzja !== "odrzuc")
  ) {
    return { status: "bledy", bledy: { _: ["Nieprawidłowe dane wniosku."] }, wartosci: {} };
  }

  const widz = await widzZZadania(await headers());
  const wynik = await rozstrzygnijPrzejecie(widz, wniosekId, decyzja);
  if (!wynik.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Wniosku już nie ma albo brak uprawnień.",
    };
  }

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij({
      do: wynik.dane.wnioskujacyEmail,
      temat:
        decyzja === "zatwierdz"
          ? `Przejęcie profilu „${wynik.dane.nazwaFirmy}” zatwierdzone`
          : `Wniosek o przejęcie profilu „${wynik.dane.nazwaFirmy}”`,
      html:
        decyzja === "zatwierdz"
          ? `<p>Twój wniosek o przejęcie profilu <strong>${wynik.dane.nazwaFirmy}</strong> został zatwierdzony. Możesz już zarządzać nim w <a href="${adresAplikacji()}/panel">panelu firmy</a>.</p>`
          : `<p>Twój wniosek o przejęcie profilu <strong>${wynik.dane.nazwaFirmy}</strong> nie został zatwierdzony. Jeśli to pomyłka, skontaktuj się z nami.</p>`,
    });
  } catch {
    // Awaria poczty nie cofa decyzji.
  }

  odswiezKatalog();
  revalidatePath("/moderacja");
  revalidatePath("/lokale");
  revalidatePath("/uslugodawcy");

  return {
    status: "informacja",
    tresc:
      decyzja === "zatwierdz"
        ? `Przekazano profil „${wynik.dane.nazwaFirmy}” użytkownikowi ${wynik.dane.wnioskujacyEmail}.`
        : `Odrzucono wniosek o przejęcie „${wynik.dane.nazwaFirmy}”.`,
  };
}
