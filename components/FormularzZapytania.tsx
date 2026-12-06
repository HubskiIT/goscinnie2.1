"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BladPola } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { wyslijZapytanieDoFirmy } from "@/lib/akcje/zapytania";
import { STAN_POCZATKOWY, wartoscPola } from "@/lib/formularze";

interface FormularzZapytaniaProps {
  firma: { slug: string; nazwa: string };
  zalogowany: boolean;
  /**
   * Wersja do wąskiej kolumny na profilu lokalu: pola jedno pod drugim
   * i przycisk na pełną szerokość. Osobna strona zapytania zostawia
   * układ dwukolumnowy na szerokim ekranie.
   */
  kompaktowy?: boolean;
  /** Dokąd wraca logowanie, gdy ktoś nie jest zalogowany. */
  adresPowrotu: string;
}

const KLASA_POLA =
  "text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border";
const KLASA_ETYKIETY = "block text-[14px] font-semibold text-[#3E3344] mb-1.5";

/**
 * Formularz zapytania do jednej firmy.
 *
 * Mieszka w osobnym komponencie, bo stoi w dwóch miejscach: na własnej
 * stronie `/f/[slug]/zapytanie` i wbudowany w profil lokalu. Wcześniej
 * profil miał tylko odnośnik do tej strony, czyli przeładowanie i kolejną
 * okazję do porzucenia w środku ścieżki konwersyjnej.
 *
 * Pola mają 16 px, bo przy mniejszej czcionce iOS sam powiększa stronę
 * przy wejściu w pole.
 */
export function FormularzZapytania({
  firma,
  zalogowany,
  kompaktowy = false,
  adresPowrotu,
}: FormularzZapytaniaProps) {
  const [stan, akcja, czeka] = useActionState(wyslijZapytanieDoFirmy, STAN_POCZATKOWY);
  const para = kompaktowy ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 sm:grid-cols-2 gap-4";

  return (
    <>
      {!zalogowany && (
        <div className="mb-5 rounded-[14px] border border-[#E2D5CA] bg-[#FEF4E4] p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="m-0 text-[15px] text-[#241C2B]">
            Aby wysłać zapytanie i odebrać odpowiedź od firmy, zaloguj się na swoje konto.
          </p>
          <Link
            href={`/logowanie?powrot=${encodeURIComponent(adresPowrotu)}`}
            className="flex min-h-[44px] items-center rounded-[10px] bg-[#F0A62E] px-5 text-[14px] font-bold text-[#241C2B] hover:bg-[#e29922]"
          >
            Zaloguj się
          </Link>
        </div>
      )}

      <KomunikatFormularza stan={stan} />

      <form action={akcja} className="mt-4 flex flex-col gap-5">
        <input type="hidden" name="companySlug" value={firma.slug} />

        <div className={para}>
          <div>
            <label htmlFor="zap-imie" className={KLASA_ETYKIETY}>
              Twoje imię
            </label>
            <input
              id="zap-imie"
              name="imie"
              required
              defaultValue={wartoscPola(stan, "imie")}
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
              defaultValue={wartoscPola(stan, "telefon")}
              placeholder="np. 600 100 200"
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="telefon" />
          </div>
        </div>

        <div className={para}>
          <div>
            <label htmlFor="zap-data" className={KLASA_ETYKIETY}>
              Planowana data (opcjonalnie)
            </label>
            <input
              id="zap-data"
              name="dataWydarzenia"
              type="date"
              defaultValue={wartoscPola(stan, "dataWydarzenia")}
              className={KLASA_POLA}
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
              defaultValue={wartoscPola(stan, "liczbaOsob")}
              placeholder="np. 80"
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="liczbaOsob" />
          </div>
        </div>

        <div>
          <label htmlFor="zap-wiadomosc" className={KLASA_ETYKIETY}>
            Wiadomość do firmy
          </label>
          <textarea
            id="zap-wiadomosc"
            name="wiadomosc"
            required
            rows={kompaktowy ? 4 : 5}
            defaultValue={wartoscPola(stan, "wiadomosc")}
            placeholder="Opisz krótko, jakiego terminu, menu lub usługi szukasz..."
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
