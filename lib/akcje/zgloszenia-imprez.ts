"use server";

/**
 * Zgłoszenie imprezy bez konta i decyzja moderatora.
 *
 * Formularz jest otwarty dla każdego, więc chronią go trzy rzeczy: limit
 * zgłoszeń z jednego adresu, pole pułapka na roboty i to, że nic nie pokazuje
 * się w serwisie bez decyzji człowieka.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { dataDluga } from "@/content/format";
import { adresAplikacji } from "@/lib/adres";
import { adresIp, zuzyjProbe } from "@/lib/auth/limity";
import { widzZZadania } from "@/lib/auth/widz";
import {
  odrzucZgloszenieImprezy,
  opublikujZgloszenieImprezy,
  zapiszZgloszenieImprezy,
} from "@/lib/db/queries/zgloszenia-imprez";
import { bledyZod, type StanFormularza } from "@/lib/formularze";
import { type Email, pobierzNadawce } from "@/lib/poczta";
import { imprezaOpublikowana, noweZgloszenieImprezy } from "@/lib/poczta/szablony";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import { przejecieProfilu, impreza as trasaImprezy } from "@/lib/trasy";
import {
  daneZgloszeniaImprezy,
  decyzjaZgloszeniaImprezy,
} from "@/lib/validators/zgloszenia-imprez";
import { POLE_PLAKATU, przyjmijPlakat } from "@/lib/zdjecia/plakat";

const LIMIT_ZGLOSZEN = { proby: 5, oknoSekund: 60 * 60 } as const;

const PRZYJETE: StanFormularza = {
  status: "informacja",
  tresc:
    "Dziękujemy, zgłoszenie dotarło. Sprawdzimy je i odeślemy link do strony imprezy na podany adres e-mail.",
};

/** Mail pomocniczy: jego awaria nie cofa zgłoszenia ani publikacji. */
async function wyslijPoCichu(email: Email): Promise<boolean> {
  try {
    await (await pobierzNadawce()).wyslij(email);
    return true;
  } catch (blad) {
    console.error(`Mail „${email.temat}” nie wyszedł:`, blad);
    return false;
  }
}

export async function zglosImpreze(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  // Pole niewidoczne dla człowieka. Robot dostaje zwykłe podziękowanie.
  if (dane.get("adresFirmowy")) return PRZYJETE;

  const wejscie = Object.fromEntries(dane.entries());
  const wynik = daneZgloszeniaImprezy.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const naglowki = await headers();
  const proba = await zuzyjProbe(`zgloszenie-imprezy:ip:${adresIp(naglowki)}`, LIMIT_ZGLOSZEN);
  if (!proba.wolno) {
    return {
      status: "informacja",
      waga: "ostrzezenie",
      tresc: `To już kilka zgłoszeń w ciągu godziny. Spróbuj później albo napisz na ${KONTAKT_EMAIL}.`,
    };
  }

  const plakat = await przyjmijPlakat(dane, "zgloszenia");
  if (!plakat.ok) {
    return { status: "bledy", bledy: { [POLE_PLAKATU]: [plakat.komunikat] }, wartosci: {} };
  }

  const widz = await widzZZadania(naglowki);
  const zapis = await zapiszZgloszenieImprezy(widz, wynik.data, plakat.plakat);
  if (!zapis.ok) {
    return {
      status: "bledy",
      bledy: { cityId: ["Wybierz miejscowość z listy podpowiedzi."] },
      wartosci: {},
    };
  }

  await wyslijPoCichu(
    noweZgloszenieImprezy({
      do: KONTAKT_EMAIL,
      nazwaLokalu: wynik.data.nazwaLokalu,
      nazwaImprezy: wynik.data.nazwa,
      data: dataDluga(wynik.data.data),
      email: wynik.data.email,
      adresPanelu: new URL("/moderacja/zgloszenia-imprez", adresAplikacji()).toString(),
    }),
  );

  return PRZYJETE;
}

export async function rozpatrzZgloszenieImprezy(
  _poprzedni: StanFormularza,
  dane: FormData,
): Promise<StanFormularza> {
  const wejscie = Object.fromEntries(dane.entries());
  const wynik = decyzjaZgloszeniaImprezy.safeParse(wejscie);
  if (!wynik.success) return bledyZod(wynik.error, wejscie);

  const widz = await widzZZadania(await headers());

  if (wynik.data.akcja === "odrzuc") {
    const odrzucone = await odrzucZgloszenieImprezy(widz, wynik.data.zgloszenieId);
    revalidatePath("/moderacja/zgloszenia-imprez");
    return odrzucone.ok
      ? { status: "informacja", tresc: "Zgłoszenie odrzucone. Zgłaszający nie dostał maila." }
      : ostrzezenie("To zgłoszenie jest już rozpatrzone. Odśwież stronę.");
  }

  const publikacja = await opublikujZgloszenieImprezy(
    widz,
    wynik.data.zgloszenieId,
    wynik.data.companyId,
  );
  if (!publikacja.ok) {
    return ostrzezenie(
      publikacja.powod === "juz-rozpatrzone"
        ? "To zgłoszenie jest już rozpatrzone. Odśwież stronę."
        : "Nie udało się opublikować. Sprawdź, czy wybrany lokal jest aktywny w katalogu.",
    );
  }

  revalidatePath("/moderacja/zgloszenia-imprez");
  revalidatePath("/imprezy");

  const { dane: opublikowane } = publikacja;
  const adres = trasaImprezy(opublikowane.slugImprezy);
  const baza = adresAplikacji();
  const wyslano = await wyslijPoCichu(
    imprezaOpublikowana({
      do: opublikowane.email,
      nazwaImprezy: opublikowane.nazwaImprezy,
      nazwaLokalu: opublikowane.nazwaLokalu,
      adresImprezy: new URL(adres, baza).toString(),
      adresPrzejecia: opublikowane.profilPrzejety
        ? null
        : new URL(przejecieProfilu(opublikowane.slugLokalu), baza).toString(),
    }),
  );

  return {
    status: "informacja",
    waga: wyslano ? "neutralna" : "ostrzezenie",
    tresc: wyslano
      ? `„${opublikowane.nazwaImprezy}” jest w zapowiedziach. Zgłaszający dostał link.`
      : `„${opublikowane.nazwaImprezy}” jest w zapowiedziach, ale mail na ${opublikowane.email} nie wyszedł. Napisz do zgłaszającego ręcznie.`,
    odnosnik: { tekst: "Zobacz imprezę", adres },
  };
}

function ostrzezenie(tresc: string): StanFormularza {
  return { status: "informacja", waga: "ostrzezenie", tresc };
}
