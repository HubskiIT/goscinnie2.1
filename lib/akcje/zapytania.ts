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
  zapiszWynikPowiadomieniaFirmy,
} from "@/lib/db/queries/zapytania";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { adresDodajZlecenieZKontekstem } from "@/lib/kontekst-klienta";
import { pobierzNadawce } from "@/lib/poczta";
import { celOdpowiedziNaZapytanie } from "@/lib/poczta/odpowiedzi";
import {
  nowaWiadomoscWCzacie,
  noweZapytanieDlaFirmy,
  noweZapytanieDlaNieprzejetejFirmy,
  odpowiedzNaZapytanieDlaKlienta,
  potwierdzenieZapytaniaDlaKlienta,
} from "@/lib/poczta/szablony";
import { bezpiecznyPowrot, TRASY, przejecieProfilu as trasaPrzejecia } from "@/lib/trasy";
import {
  daneOdpowiedziNaZapytanie,
  daneWiadomosciCzatu,
  daneZapytaniaDoFirmy,
  daneZapytaniaZbiorczego,
} from "@/lib/validators/zapytania";

function tekstBledu(blad: unknown): string {
  if (blad instanceof Error) return blad.message;
  return String(blad);
}

function zbudujEmailZapytaniaDoFirmy(dane: {
  baza: string;
  zapytanieId: string;
  odbiorcaEmail: string;
  nieprzejetyProfil: boolean;
  nazwaFirmy: string;
  firmaSlug: string;
  imieKlienta: string;
  emailKlienta: string;
  telefonKlienta: string | null;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  wiadomosc: string;
  adresWiadomosci: string;
}) {
  const cel = celOdpowiedziNaZapytanie(dane.zapytanieId, dane.emailKlienta);

  if (dane.nieprzejetyProfil) {
    return noweZapytanieDlaNieprzejetejFirmy({
      do: dane.odbiorcaEmail,
      replyTo: cel.replyTo,
      odpowiedzPrzezSerwis: cel.przezSerwis,
      zapytanieId: dane.zapytanieId,
      nazwaFirmy: dane.nazwaFirmy,
      imieKlienta: dane.imieKlienta,
      emailKlienta: dane.emailKlienta,
      telefonKlienta: dane.telefonKlienta,
      dataWydarzenia: dane.dataWydarzenia,
      liczbaOsob: dane.liczbaOsob,
      wiadomosc: dane.wiadomosc,
      adresWizytowki: `${dane.baza}/f/${dane.firmaSlug}`,
      adresPrzejecia: `${dane.baza}${trasaPrzejecia(dane.firmaSlug)}`,
    });
  }

  return noweZapytanieDlaFirmy({
    do: dane.odbiorcaEmail,
    replyTo: cel.replyTo,
    nazwaFirmy: dane.nazwaFirmy,
    imieKlienta: dane.imieKlienta,
    emailKlienta: dane.emailKlienta,
    telefonKlienta: dane.telefonKlienta,
    dataWydarzenia: dane.dataWydarzenia,
    liczbaOsob: dane.liczbaOsob,
    wiadomosc: dane.wiadomosc,
    adresWiadomosci: dane.adresWiadomosci,
  });
}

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
    const komunikat =
      zapis.powod === "brak-adresu"
        ? "Ten obiekt nie podał publicznego adresu e-mail, więc nie przyjmuje zapytań przez formularz. Zadzwoń bezpośrednio pod numer na profilu albo wystaw zlecenie na giełdzie."
        : "Nie udało się wysłać zapytania. Sprawdź, czy firma jest aktywna.";
    return {
      status: "bledy",
      bledy: { _: [komunikat] },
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

  let powiadomionoFirme = false;
  try {
    const nadawca = await pobierzNadawce();
    const [wynikFirmy, wynikKlienta] = await Promise.allSettled([
      nadawca.wyslij(
        zbudujEmailZapytaniaDoFirmy({
          baza,
          zapytanieId: zapis.dane.id,
          odbiorcaEmail: zapis.dane.wlascicielEmail,
          nieprzejetyProfil: zapis.dane.nieprzejetyProfil,
          nazwaFirmy: zapis.dane.firmaNazwa,
          firmaSlug: zapis.dane.firmaSlug,
          imieKlienta: wynik.data.imie,
          emailKlienta: zapis.dane.nadawcaEmail,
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

    if (wynikFirmy.status === "fulfilled") {
      powiadomionoFirme = true;
      await zapiszWynikPowiadomieniaFirmy(widz, zapis.dane.id, {
        ok: true,
        odbiorca: zapis.dane.wlascicielEmail,
        idListu: wynikFirmy.value.id,
      });
    } else {
      const powod = tekstBledu(wynikFirmy.reason);
      console.error(
        `Wysyłka zapytania ${zapis.dane.id} do firmy (${zapis.dane.wlascicielEmail}) nie powiodła się:`,
        wynikFirmy.reason,
      );
      await zapiszWynikPowiadomieniaFirmy(widz, zapis.dane.id, {
        ok: false,
        odbiorca: zapis.dane.wlascicielEmail,
        blad: powod,
      });
    }

    if (wynikKlienta.status === "rejected") {
      console.error(
        `Wysyłka potwierdzenia zapytania ${zapis.dane.id} do klienta (${zapis.dane.nadawcaEmail}) nie powiodła się:`,
        wynikKlienta.reason,
      );
    }
  } catch (blad) {
    const powod = tekstBledu(blad);
    console.error(`Inicjalizacja poczty przy zapytaniu ${zapis.dane.id} nie powiodła się:`, blad);
    await zapiszWynikPowiadomieniaFirmy(widz, zapis.dane.id, {
      ok: false,
      odbiorca: zapis.dane.wlascicielEmail,
      blad: powod,
    });
  }

  revalidatePath("/wiadomosci");
  if (!powiadomionoFirme) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Zapisaliśmy Twoje zapytanie do „${zapis.dane.firmaNazwa}” w zakładce Wiadomości, ale doręczenie powiadomienia e-mail do firmy chwilowo się nie udało. System ponowi wysyłkę automatycznie.`,
      odnosnik: { tekst: "Przejdź do wiadomości", adres: "/wiadomosci" },
    };
  }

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
    const komunikat =
      !zapis.ok && zapis.powod === "brak-adresu"
        ? "Wybrane obiekty nie podały publicznych adresów e-mail, więc nie przyjmują zapytań przez formularz. Skontaktuj się z nimi telefonicznie albo wystaw zlecenie na giełdzie."
        : "Nie udało się wysłać zapytań do wybranych obiektów. Sprawdź, czy na liście są aktywne firmy z katalogu.";
    return {
      status: "bledy",
      bledy: { _: [komunikat] },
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

  let liczbaDoreczonych = 0;
  try {
    const nadawca = await pobierzNadawce();
    const wynikiFirm = await Promise.allSettled(
      zapis.dane.wyslane.map((wpis) =>
        nadawca.wyslij(
          zbudujEmailZapytaniaDoFirmy({
            baza,
            zapytanieId: wpis.id,
            odbiorcaEmail: wpis.wlascicielEmail,
            nieprzejetyProfil: wpis.nieprzejetyProfil,
            nazwaFirmy: wpis.firmaNazwa,
            firmaSlug: wpis.firmaSlug,
            imieKlienta: wynik.data.imie,
            emailKlienta: zapis.dane.nadawcaEmail,
            telefonKlienta: wynik.data.telefon,
            dataWydarzenia: wynik.data.dataWydarzenia,
            liczbaOsob: wynik.data.liczbaOsob,
            wiadomosc: wynik.data.wiadomosc,
            adresWiadomosci,
          }),
        ),
      ),
    );

    for (let i = 0; i < zapis.dane.wyslane.length; i += 1) {
      const wpis = zapis.dane.wyslane[i];
      const rezultat = wynikiFirm[i];
      if (!wpis || !rezultat) continue;

      if (rezultat.status === "fulfilled") {
        liczbaDoreczonych += 1;
        await zapiszWynikPowiadomieniaFirmy(widz, wpis.id, {
          ok: true,
          odbiorca: wpis.wlascicielEmail,
          idListu: rezultat.value.id,
        });
      } else {
        console.error(
          `Wysyłka zbiorczego zapytania ${wpis.id} do firmy (${wpis.wlascicielEmail}) nie powiodła się:`,
          rezultat.reason,
        );
        await zapiszWynikPowiadomieniaFirmy(widz, wpis.id, {
          ok: false,
          odbiorca: wpis.wlascicielEmail,
          blad: tekstBledu(rezultat.reason),
        });
      }
    }

    try {
      await nadawca.wyslij(
        potwierdzenieZapytaniaDlaKlienta({
          do: zapis.dane.nadawcaEmail,
          nazwyFirm: zapis.dane.wyslane.map((w) => w.firmaNazwa),
          dataWydarzenia: wynik.data.dataWydarzenia,
          liczbaOsob: wynik.data.liczbaOsob,
          adresWiadomosci,
          adresDodajZlecenie: `${baza}${sciezkaZlecenia}`,
        }),
      );
    } catch (bladKlienta) {
      console.error(
        `Wysyłka potwierdzenia zapytania zbiorczego do klienta (${zapis.dane.nadawcaEmail}) nie powiodła się:`,
        bladKlienta,
      );
    }
  } catch (blad) {
    const powod = tekstBledu(blad);
    console.error("Inicjalizacja poczty przy zapytaniu zbiorczym nie powiodła się:", blad);
    for (const wpis of zapis.dane.wyslane) {
      await zapiszWynikPowiadomieniaFirmy(widz, wpis.id, {
        ok: false,
        odbiorca: wpis.wlascicielEmail,
        blad: powod,
      });
    }
  }

  revalidatePath("/wiadomosci");
  if (liczbaDoreczonych < zapis.dane.wyslane.length) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `Zapisaliśmy Twoje zapytania w zakładce Wiadomości (doręczono od razu: ${liczbaDoreczonych} z ${zapis.dane.wyslane.length}). Pozostałe powiadomienia system ponowi automatycznie.`,
      odnosnik: { tekst: "Otwórz Wiadomości", adres: "/wiadomosci" },
    };
  }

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
  } catch (blad) {
    console.error(
      `Wysyłka odpowiedzi na zapytanie ${wynik.data.zapytanieId} do klienta nie powiodła się:`,
      blad,
    );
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

  if (zapis.dane.odbiorcaEmail) {
    try {
      const nadawca = await pobierzNadawce();
      const baza = adresAplikacji();
      const adresWiadomosci = `${baza}/wiadomosci?watek=${encodeURIComponent(wynik.data.zapytanieId)}`;
      const emailDoWyslania =
        !zapis.dane.odFirmy && zapis.dane.nieprzejetyProfil
          ? zbudujEmailZapytaniaDoFirmy({
              baza,
              zapytanieId: zapis.dane.zapytanieId,
              odbiorcaEmail: zapis.dane.odbiorcaEmail,
              nieprzejetyProfil: true,
              nazwaFirmy: zapis.dane.firmaNazwa,
              firmaSlug: zapis.dane.firmaSlug,
              imieKlienta: zapis.dane.nadawcaNazwa,
              emailKlienta: zapis.dane.nadawcaEmail,
              telefonKlienta: zapis.dane.klientTelefon,
              dataWydarzenia: zapis.dane.dataWydarzenia,
              liczbaOsob: zapis.dane.liczbaOsob,
              wiadomosc: wynik.data.tresc,
              adresWiadomosci,
            })
          : nowaWiadomoscWCzacie({
              do: zapis.dane.odbiorcaEmail,
              nadawcaNazwa: zapis.dane.nadawcaNazwa,
              tresc: wynik.data.tresc,
              adresWiadomosci,
            });
      await nadawca.wyslij(emailDoWyslania);
    } catch (blad) {
      console.error(
        `Wysyłka powiadomienia o wiadomości w czacie ${wynik.data.zapytanieId} nie powiodła się:`,
        blad,
      );
    }
  }

  revalidatePath("/wiadomosci");
  return { status: "informacja", tresc: "Wiadomość zapisana." };
}
