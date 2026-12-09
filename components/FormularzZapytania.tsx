"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { BladPola } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { WybierakDaty } from "@/components/WybierakDaty";
import { wyslijZapytanieDoFirmy } from "@/lib/akcje/zapytania";
import { STAN_POCZATKOWY, wartoscPola } from "@/lib/formularze";

export interface DomyslneWartosciZapytania {
  imie?: string;
  telefon?: string;
  dataWydarzenia?: string;
  liczbaOsob?: string;
  wiadomosc?: string;
}

interface FormularzZapytaniaProps {
  firma: { slug: string; nazwa: string };
  zalogowany: boolean;
  /**
   * Wersja do wąskiej kolumny na profilu lokalu: pola jedno pod drugim
   * i przycisk na pełną szerokość.
   */
  kompaktowy?: boolean;
  /** Dokąd wraca logowanie, gdy ktoś nie jest zalogowany. */
  adresPowrotu: string;
  /** Domyślne wartości z konta klienta lub z kontekstu imprezy / wyszukiwarki. */
  domyslneWartosci?: DomyslneWartosciZapytania | undefined;
  /** Czy odbiorcą jest usługodawca (dostosowuje podpowiedzi formularza). */
  czyUslugodawca?: boolean | undefined;
  /** Ogłoszone przez firmę wolne terminy do kliknięcia jednym ruchem. */
  wolneTerminy?: readonly string[] | undefined;
}

const POLA_SZKICU = ["imie", "telefon", "dataWydarzenia", "liczbaOsob", "wiadomosc"] as const;
type PoleSzkicu = (typeof POLA_SZKICU)[number];
type SzkicZapytania = Partial<Record<PoleSzkicu, string>>;

function kluczSzkicu(slug: string): string {
  return `goscinnie:szkic-zapytania:${slug}`;
}

function odczytajSzkic(slug: string): SzkicZapytania {
  try {
    const zapisany = sessionStorage.getItem(kluczSzkicu(slug));
    return zapisany === null ? {} : (JSON.parse(zapisany) as SzkicZapytania);
  } catch {
    return {};
  }
}

function zapiszSzkicZFormularza(slug: string, formularz: HTMLFormElement | null): void {
  if (!formularz) return;
  const dane = new FormData(formularz);
  const szkic: SzkicZapytania = {};
  for (const pole of POLA_SZKICU) {
    const wartosc = dane.get(pole);
    if (typeof wartosc === "string" && wartosc.trim() !== "") {
      szkic[pole] = wartosc;
    }
  }
  try {
    sessionStorage.setItem(kluczSzkicu(slug), JSON.stringify(szkic));
  } catch {
    // Brak dostępu do sessionStorage nie blokuje wysyłki.
  }
}

function wyczyscSzkic(slug: string): void {
  try {
    sessionStorage.removeItem(kluczSzkicu(slug));
  } catch {
    // Brak szkicu albo zablokowany magazyn.
  }
}

const KLASA_POLA =
  "text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border";
const KLASA_ETYKIETY = "block text-[14px] font-semibold text-[#3E3344] mb-1.5";

/**
 * Formularz zapytania do jednej firmy z automatycznym zapisem szkicu
 * przed logowaniem oraz podstawianiem danych klienta i parametrów imprezy.
 */
export function FormularzZapytania({
  firma,
  zalogowany,
  kompaktowy = false,
  adresPowrotu,
  domyslneWartosci,
  czyUslugodawca = false,
  wolneTerminy = [],
}: FormularzZapytaniaProps) {
  const [stan, akcja, czeka] = useActionState(wyslijZapytanieDoFirmy, STAN_POCZATKOWY);
  const [szkic, setSzkic] = useState<SzkicZapytania>({});
  const [gotowySzkic, setGotowySzkic] = useState(false);
  const formularzRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setSzkic(odczytajSzkic(firma.slug));
    setGotowySzkic(true);
  }, [firma.slug]);

  useEffect(() => {
    if (stan.status === "informacja" && stan.waga !== "ostrzezenie") {
      wyczyscSzkic(firma.slug);
    }
  }, [stan, firma.slug]);

  const wartosc = (pole: PoleSzkicu): string =>
    wartoscPola(stan, pole) || szkic[pole] || domyslneWartosci?.[pole] || "";

  const para = kompaktowy ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 sm:grid-cols-2 gap-4";

  return (
    <>
      {!zalogowany && (
        <div className="mb-5 rounded-[14px] border border-[#E2D5CA] bg-[#FEF4E4] p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-[14px] leading-[1.55] text-[#241C2B]">
            Wypełnij formularz — wpisana treść zapisze się automatycznie na czas logowania lub
            rejestracji.
          </p>
          <Link
            href={`/logowanie?powrot=${encodeURIComponent(adresPowrotu)}`}
            onClick={() => zapiszSzkicZFormularza(firma.slug, formularzRef.current)}
            className="flex min-h-[44px] items-center rounded-[10px] bg-[#F0A62E] px-5 text-[14px] font-bold text-[#241C2B] hover:bg-[#e29922]"
          >
            Zaloguj się
          </Link>
        </div>
      )}

      <KomunikatFormularza stan={stan} />

      <form
        key={gotowySzkic ? "z-szkicem" : "bez-szkicu"}
        ref={formularzRef}
        action={akcja}
        onSubmit={(zdarzenie) => {
          if (zalogowany) wyczyscSzkic(firma.slug);
          else zapiszSzkicZFormularza(firma.slug, zdarzenie.currentTarget);
        }}
        className="mt-4 flex flex-col gap-5"
      >
        <input type="hidden" name="companySlug" value={firma.slug} />
        <input type="hidden" name="adresPowrotu" value={adresPowrotu} />

        <div className={para}>
          <div>
            <label htmlFor="zap-imie" className={KLASA_ETYKIETY}>
              Twoje imię
            </label>
            <input
              id="zap-imie"
              name="imie"
              required
              defaultValue={wartosc("imie")}
              placeholder="np. Anna"
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="imie" />
          </div>

          <div>
            <label htmlFor="zap-tel" className={KLASA_ETYKIETY}>
              Telefon (opcjonalnie)
            </label>
            <input
              id="zap-tel"
              name="telefon"
              type="tel"
              defaultValue={wartosc("telefon")}
              placeholder="np. 600 100 200"
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="telefon" />
          </div>
        </div>

        <div className={para}>
          <div>
            <label htmlFor="zap-data" className={KLASA_ETYKIETY}>
              Interesujący Cię termin (opcjonalnie)
            </label>
            <WybierakDaty
              id="zap-data"
              nazwaPola="dataWydarzenia"
              wartoscPoczatkowa={wartosc("dataWydarzenia")}
              wolneTerminy={wolneTerminy}
              placeholder="Zaznacz datę w kalendarzu..."
            />
            <BladPola stan={stan} pole="dataWydarzenia" />
          </div>

          <div>
            <label htmlFor="zap-goscie" className={KLASA_ETYKIETY}>
              Szacowana liczba osób (opcjonalnie)
            </label>
            <input
              id="zap-goscie"
              name="liczbaOsob"
              type="number"
              min="1"
              defaultValue={wartosc("liczbaOsob")}
              placeholder="np. 80"
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="liczbaOsob" />
          </div>
        </div>

        <div>
          <label htmlFor="zap-wiadomosc" className={KLASA_ETYKIETY}>
            {czyUslugodawca ? "Wiadomość do usługodawcy" : "Wiadomość do firmy"}
          </label>
          <textarea
            id="zap-wiadomosc"
            name="wiadomosc"
            required
            rows={kompaktowy ? 4 : 5}
            defaultValue={wartosc("wiadomosc")}
            placeholder={
              czyUslugodawca
                ? "Napisz, o jaką uroczystość i miejscowość chodzi oraz czego potrzebujesz (np. liczba godzin, wariant usługi)..."
                : "Opisz krótko, jakiego terminu, menu lub układu sali szukasz..."
            }
            className={KLASA_POLA}
          />
          <BladPola stan={stan} pole="wiadomosc" />
        </div>

        <div>
          <button
            type="submit"
            disabled={czeka}
            className={`min-h-[44px] rounded-[12px] border-0 bg-[#F0A62E] px-7 text-[15px] font-bold text-[#241C2B] shadow-xs hover:bg-[#e29922] disabled:opacity-60 ${
              kompaktowy ? "w-full" : ""
            }`}
          >
            {czeka ? "Wysyłanie..." : "Wyślij zapytanie"}
          </button>
        </div>
      </form>
    </>
  );
}
