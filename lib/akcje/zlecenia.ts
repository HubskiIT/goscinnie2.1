"use server";

/**
 * Wystawienie zlecenia przez klienta z auto-moderacją czystych zgłoszeń,
 * potwierdzeniem e-mail dla autora oraz celowanym powiadomieniem firm
 * w okolicy dopiero po akceptacji zlecenia.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  type OdmowaZlecenia,
  pobierzDopasowaneFirmyDoZlecenia,
  utworzZlecenie,
} from "@/lib/db/queries/requests";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { type PrzyjetyList, pobierzNadawce } from "@/lib/poczta";
import { noweZlecenieDlaFirmy, potwierdzenieZleceniaDlaKlienta } from "@/lib/poczta/szablony";
import { TRASY } from "@/lib/trasy";
import { daneNowegoZlecenia } from "@/lib/validators/zlecenia";

const KOMUNIKAT_ODMOWY: Record<OdmowaZlecenia, string> = {
  "brak-dostepu": "Żeby wystawić zlecenie, musisz być zalogowany.",
  "brak-abonamentu": "Ta czynność wymaga aktywnego abonamentu.",
  "oferta-juz-zlozona": "To zgłoszenie już istnieje.",
  "limit-planu-wyczerpany": "Wyczerpałeś limit w swoim planie.",
  "zlecenie-nie-przyjmuje-ofert": "To zlecenie nie przyjmuje już zgłoszeń.",
  "nieznana-okazja": "Wybierz okazję z listy.",
  "niezgodna-wlasna-okazja":
    "Własną nazwę okazji podaje się tylko przy wyborze „Inna okazja”, i wtedy jest wymagana.",
  "miejscowosc-bez-wspolrzednych":
    "Tej miejscowości nie mamy na mapie, więc firmy nie znalazłyby Twojego zlecenia. " +
    "Wybierz najbliższą większą miejscowość.",
};

export async function dodajZlecenie(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneNowegoZlecenia.safeParse(wejscie);

  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj === "anonim") {
    redirect(`${TRASY.rejestracjaKlienta}?powrot=${encodeURIComponent(TRASY.dodajZlecenie)}`);
  }

  const zapis = await utworzZlecenie(widz, wynik.data);

  if (!zapis.ok) {
    const pole = zapis.powod === "miejscowosc-bez-wspolrzednych" ? "cityId" : "_";
    return {
      status: "bledy",
      bledy: { [pole]: [KOMUNIKAT_ODMOWY[zapis.powod]] },
      wartosci: {},
    };
  }

  const baza = adresAplikacji();

  try {
    const nadawca = await pobierzNadawce();
    const wysylki: Promise<PrzyjetyList>[] = [];

    if (zapis.dane.autorEmail) {
      wysylki.push(
        nadawca.wyslij(
          potwierdzenieZleceniaDlaKlienta({
            do: zapis.dane.autorEmail,
            okazja: zapis.dane.nazwaOkazji,
            liczbaOsob: wynik.data.liczbaOsob,
            dataWydarzenia: wynik.data.dataWydarzenia,
            aktywneOdRazu: zapis.dane.zaakceptowane,
            adresMoje: `${baza}${TRASY.moje}`,
          }),
        ),
      );
    }

    // Powiadomienia do firm wysyłamy wyłącznie wtedy, gdy zlecenie jest już
    // widoczne na giełdzie (przeszło auto-moderację). Zlecenia zatrzymane do
    // ręcznego sprawdzenia powiadomią firmy w chwili akceptacji przez moderatora.
    if (zapis.dane.zaakceptowane) {
      const dopasowanie = await pobierzDopasowaneFirmyDoZlecenia(widz, zapis.dane.id, 35);
      if (dopasowanie && dopasowanie.emails.length > 0) {
        const adresZlecenia = `${baza}/zlecenia/${zapis.dane.id}`;
        for (const email of dopasowanie.emails) {
          wysylki.push(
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
          );
        }
      }
    }

    if (wysylki.length > 0) {
      const wyniki = await Promise.allSettled(wysylki);
      for (const w of wyniki) {
        if (w.status === "rejected") {
          console.error(
            `Wysyłka powiadomienia przy zleceniu ${zapis.dane.id} nie powiodła się:`,
            w.reason,
          );
        }
      }
    }
  } catch (blad) {
    console.error(`Inicjalizacja poczty przy zleceniu ${zapis.dane.id} nie powiodła się:`, blad);
  }

  redirect(TRASY.moje);
}
