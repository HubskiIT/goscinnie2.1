"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import {
  odpowiedzNaZapytanie,
  utworzZapytaniaZbiorcze,
  utworzZapytanie,
  wyslijWiadomoscCzatu,
} from "@/lib/db/queries/zapytania";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { adresDodajZlecenieZKontekstem } from "@/lib/kontekst-klienta";
import { pobierzNadawce } from "@/lib/poczta";
import {
  nowaWiadomoscWCzacie,
  noweZapytanieDlaFirmy,
  odpowiedzNaZapytanieDlaKlienta,
  potwierdzenieZapytaniaDlaKlienta,
} from "@/lib/poczta/szablony";
import { bezpiecznyPowrot, TRASY } from "@/lib/trasy";
import {
  daneOdpowiedziNaZapytanie,
  daneWiadomosciCzatu,
  daneZapytaniaDoFirmy,
  daneZapytaniaZbiorczego,
} from "@/lib/validators/zapytania";

export async function wyslijZapytanieDoFirmy(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneZapytaniaDoFirmy.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj === "anonim") {
    const powrot =
      bezpiecznyPowrot(wejscie.adresPowrotu) ?? `/f/${wynik.data.companySlug}/zapytanie`;
    redirect(`${TRASY.rejestracjaKlienta}?powrot=${encodeURIComponent(powrot)}`);
  }

  const zapis = await utworzZapytanie(widz, wynik.data);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { _: ["Nie udało się wysłać zapytania. Sprawdź, czy firma jest aktywna."] },
      wartosci: {},
    };
  }

  const baza = adresAplikacji();
  const adresWiadomosci = `${baza}/wiadomosci`;
  const sciezkaZlecenia = adresDodajZlecenieZKontekstem({
    goscie: wynik.data.liczbaOsob,
    termin: wynik.data.dataWydarzenia,
    opis: wynik.data.wiadomosc,
  });

  try {
    const nadawca = await pobierzNadawce();
    await Promise.allSettled([
      nadawca.wyslij(
        noweZapytanieDlaFirmy({
          do: zapis.dane.wlascicielEmail,
          nazwaFirmy: zapis.dane.firmaNazwa,
          imieKlienta: wynik.data.imie,
          telefonKlienta: wynik.data.telefon,
          dataWydarzenia: wynik.data.dataWydarzenia,
          liczbaOsob: wynik.data.liczbaOsob,
          wiadomosc: wynik.data.wiadomosc,
          adresWiadomosci,
        }),
      ),
      nadawca.wyslij(
        potwierdzenieZapytaniaDlaKlienta({
          do: zapis.dane.nadawcaEmail,
          nazwyFirm: [zapis.dane.firmaNazwa],
          dataWydarzenia: wynik.data.dataWydarzenia,
          liczbaOsob: wynik.data.liczbaOsob,
          adresWiadomosci,
          adresDodajZlecenie: `${baza}${sciezkaZlecenia}`,
        }),
      ),
    ]);
  } catch {
    // Awaria poczty nie cofa zapisu wiadomości w bazie.
  }

  revalidatePath("/wiadomosci");
  return {
    status: "informacja",
    tresc: `Zapytanie do „${zapis.dane.firmaNazwa}” zostało wysłane. Potwierdzenie wysłaliśmy także na Twój e-mail.`,
    odnosnik: { tekst: "Przejdź do wiadomości", adres: "/wiadomosci" },
  };
}

export async function wyslijZapytanieZbiorcze(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneZapytaniaZbiorczego.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  if (widz.rodzaj === "anonim") {
    const powrot = bezpiecznyPowrot(wejscie.adresPowrotu) ?? TRASY.krotkaLista;
    redirect(`${TRASY.rejestracjaKlienta}?powrot=${encodeURIComponent(powrot)}`);
  }

  const zapis = await utworzZapytaniaZbiorcze(widz, wynik.data);
  if (!zapis.ok || zapis.dane.wyslane.length === 0) {
    return {
      status: "bledy",
      bledy: {
        _: [
          "Nie udało się wysłać zapytań do wybranych obiektów. Sprawdź, czy na liście są aktywne firmy z katalogu.",
        ],
      },
      wartosci: {},
    };
  }

  const baza = adresAplikacji();
  const adresWiadomosci = `${baza}/wiadomosci`;
  const sciezkaZlecenia = adresDodajZlecenieZKontekstem({
    goscie: wynik.data.liczbaOsob,
    termin: wynik.data.dataWydarzenia,
    opis: wynik.data.wiadomosc,
  });

  try {
    const nadawca = await pobierzNadawce();
    await Promise.allSettled([
      ...zapis.dane.wyslane.map((wpis) =>
        nadawca.wyslij(
          noweZapytanieDlaFirmy({
            do: wpis.wlascicielEmail,
            nazwaFirmy: wpis.firmaNazwa,
            imieKlienta: wynik.data.imie,
            telefonKlienta: wynik.data.telefon,
            dataWydarzenia: wynik.data.dataWydarzenia,
            liczbaOsob: wynik.data.liczbaOsob,
            wiadomosc: wynik.data.wiadomosc,
            adresWiadomosci,
          }),
        ),
      ),
      nadawca.wyslij(
        potwierdzenieZapytaniaDlaKlienta({
          do: zapis.dane.nadawcaEmail,
          nazwyFirm: zapis.dane.wyslane.map((w) => w.firmaNazwa),
          dataWydarzenia: wynik.data.dataWydarzenia,
          liczbaOsob: wynik.data.liczbaOsob,
          adresWiadomosci,
          adresDodajZlecenie: `${baza}${sciezkaZlecenia}`,
        }),
      ),
    ]);
  } catch {
    // Awaria poczty nie cofa zapisu wiadomości w bazie.
  }

  revalidatePath("/wiadomosci");
  return {
    status: "informacja",
    tresc: `Wysłaliśmy Twoje zapytanie naraz do ${zapis.dane.wyslane.length} obiektów: ${zapis.dane.wyslane
      .map((w) => `„${w.firmaNazwa}”`)
      .join(", ")}. Odpowiedzi zbierzesz w zakładce Wiadomości.`,
    odnosnik: { tekst: "Otwórz Wiadomości", adres: "/wiadomosci" },
  };
}

export async function odpowiedzNaWiadomosc(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneOdpowiedziNaZapytanie.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const zapis = await odpowiedzNaZapytanie(widz, wynik.data.zapytanieId, wynik.data.odpowiedz);
  if (!zapis.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Nie masz uprawnień do odpowiedzi na tę wiadomość.",
    };
  }

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij(
      odpowiedzNaZapytanieDlaKlienta({
        do: zapis.dane.nadawcaEmail,
        nazwaFirmy: zapis.dane.firmaNazwa,
        odpowiedz: wynik.data.odpowiedz,
        adresWiadomosci: `${adresAplikacji()}/wiadomosci`,
      }),
    );
  } catch {
    // Awaria poczty nie cofa zapisu odpowiedzi w bazie.
  }

  revalidatePath("/wiadomosci");
  return { status: "informacja", tresc: "Odpowiedź została zapisana i wysłana." };
}

export async function wyslijWiadomoscWCzacie(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneWiadomosciCzatu.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());
  const dopisekDaty = wynik.data.dataWydarzenia
    ? `\n[Interesujący termin: ${wynik.data.dataWydarzenia}]`
    : "";
  const pelnaTresc = `${wynik.data.tresc}${dopisekDaty}`;
  const zapis = await wyslijWiadomoscCzatu(
    widz,
    wynik.data.zapytanieId,
    pelnaTresc,
    wynik.data.rola,
    wynik.data.dataWydarzenia ?? null,
  );
  if (!zapis.ok) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: "Nie masz uprawnień do wysłania wiadomości w tej rozmowie.",
    };
  }

  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij(
      nowaWiadomoscWCzacie({
        do: zapis.dane.odbiorcaEmail,
        nadawcaNazwa: zapis.dane.nadawcaNazwa,
        tresc: wynik.data.tresc,
        adresWiadomosci: `${adresAplikacji()}/wiadomosci?watek=${encodeURIComponent(wynik.data.zapytanieId)}`,
      }),
    );
  } catch {
    // Awaria poczty nie cofa zapisu wiadomości w bazie.
  }

  revalidatePath("/wiadomosci");
  return { status: "informacja", tresc: "Wiadomość zapisana." };
}
