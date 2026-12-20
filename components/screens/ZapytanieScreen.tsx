"use client";

import Link from "next/link";
import {
  type DomyslneWartosciZapytania,
  FormularzZapytania,
} from "@/components/FormularzZapytania";

interface ZapytanieScreenProps {
  firma: {
    slug: string;
    nazwa: string;
    miasto: string;
    powiat: string;
  };
  zalogowany: boolean;
  czyUslugodawca?: boolean;
  przyjmujeZapytania?: boolean;
  wolneTerminy?: readonly string[];
  domyslneWartosci?: DomyslneWartosciZapytania;
  domyslneZapytanie?: DomyslneWartosciZapytania;
}

export function ZapytanieScreen({
  firma,
  zalogowany,
  czyUslugodawca = false,
  przyjmujeZapytania = true,
  wolneTerminy = [],
  domyslneZapytanie,
}: ZapytanieScreenProps) {
  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-12 pb-16 max-w-[920px]">
        <p className="m-0 mb-3.5 text-[14px] text-[#6A5C70]">
          <Link href="/lokale" className="text-[#6A5C70] hover:text-[#241C2B]">
            Katalog
          </Link>{" "}
          &nbsp;›&nbsp;{" "}
          <Link href={`/f/${firma.slug}`} className="text-[#6A5C70] hover:text-[#241C2B]">
            {firma.nazwa}
          </Link>{" "}
          &nbsp;›&nbsp; Zapytanie
        </p>

        <h1 className="m-0 mb-2.5 font-fraunces font-normal text-[36px] sm:text-[44px] tracking-tight">
          Zapytaj o termin i wycenę
        </h1>
        <p className="m-0 mb-8 text-[17px] leading-[1.6] text-[#3E3344] max-w-[64ch]">
          Wiadomość trafi bezpośrednio do <strong>{firma.nazwa}</strong> ({firma.miasto}, powiat{" "}
          {firma.powiat}). Odpowiedź zobaczysz w zakładce Wiadomości oraz na swoim e-mailu.
        </p>

        <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-6 sm:p-9 shadow-xs">
          {przyjmujeZapytania ? (
            <FormularzZapytania
              firma={{ slug: firma.slug, nazwa: firma.nazwa }}
              zalogowany={zalogowany}
              adresPowrotu={`/f/${firma.slug}/zapytanie`}
              domyslneWartosci={domyslneZapytanie}
              czyUslugodawca={czyUslugodawca}
              wolneTerminy={wolneTerminy}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <p className="m-0 text-[16px] leading-[1.6] text-[#3E3344]">
                <strong>{firma.nazwa}</strong> nie podaje publicznego adresu e-mail, więc nie
                przyjmuje wiadomości przez formularz. Skontaktuj się z obiektem telefonicznie na
                stronie profilu albo wystaw bezpłatne zlecenie dla firm z okolicy.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/f/${firma.slug}`}
                  className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#241C2B] px-6 text-[15px] font-semibold text-white hover:opacity-90"
                >
                  Wróć do danych kontaktowych
                </Link>
                <Link
                  href={`/dodaj-zlecenie?miejscowosc=${encodeURIComponent(firma.miasto)}`}
                  className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#F0A62E] px-6 text-[15px] font-bold text-[#241C2B] hover:bg-[#e29922]"
                >
                  Wystaw zlecenie dla okolicy
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
