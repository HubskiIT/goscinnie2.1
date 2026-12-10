"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface FooterProps {
  dark?: boolean;
}

export function Footer({ dark }: FooterProps) {
  const sciezka = usePathname();
  const ciemna = dark ?? sciezka === "/";
  if (ciemna) {
    const dolnyOdstep = sciezka === "/" ? "py-8" : "pt-8 pb-[88px]";
    return (
      <footer className="grow shrink-0 bg-[#241C2B] text-[#D5C7D0]">
        <div
          className={`w-full max-w-[1440px] mx-auto box-border px-5 sm:px-8 lg:px-[110px] xl:px-[130px] ${dolnyOdstep} sm:py-[62px] flex flex-col md:flex-row gap-12 md:gap-[90px]`}
        >
          <div className="w-full md:w-[300px] shrink-0">
            <div className="font-fraunces text-[26px] text-[#FBF7F4] mb-3.5 font-semibold">
              Gościnnie
            </div>
            <p className="m-0 text-[14px] leading-[1.7]">
              Miejsca i ludzie na każdą okazję. Nie pobieramy prowizji od umów zawartych przez
              serwis.
            </p>
          </div>

          {/*
           * Na telefonie pelna stopka miala 832 px, czyli jeden ekran. Kolumny
           * nawigacyjne powielaja menu i pasek dolny, wiec od breakpointu sm
           * w gore pokazujemy je w calosci, a nizej tylko odnosniki prawne.
           */}
          <nav aria-label="Informacje prawne" className="sm:hidden flex flex-wrap gap-x-5">
            <Link
              href="/regulamin"
              className="flex items-center min-h-[44px] text-[14px] text-[#D5C7D0] hover:text-white"
            >
              Regulamin
            </Link>
            <Link
              href="/polityka-prywatnosci"
              className="flex items-center min-h-[44px] text-[14px] text-[#D5C7D0] hover:text-white"
            >
              Polityka prywatności
            </Link>
            <Link
              href="/kontakt"
              className="flex items-center min-h-[44px] text-[14px] text-[#D5C7D0] hover:text-white"
            >
              Kontakt
            </Link>
          </nav>

          <div className="hidden sm:grid grid-cols-1 sm:grid-cols-3 gap-8 md:gap-10 grow">
            <div className="flex flex-col gap-2.5">
              <span className="text-[15px] font-bold text-[#FBF7F4]">Szukam</span>
              <Link
                href="/okazje/wesele"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Sale weselne
              </Link>
              <Link
                href="/okazje/komunia"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Lokale na komunię
              </Link>
              <Link
                href="/uslugodawcy/dj"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                DJ i zespoły
              </Link>
              <Link
                href="/uslugodawcy/catering"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Catering
              </Link>
              <Link
                href="/imprezy"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Imprezy
              </Link>
              <Link
                href="/poradnik"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Poradnik
              </Link>
              <Link
                href="/dodaj-zlecenie"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Wystaw bezpłatne zlecenie
              </Link>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-[15px] font-bold text-[#FBF7F4]">Dla firm</span>
              <Link
                href="/dla-firm"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Jak to działa
              </Link>
              <Link
                href="/rejestracja-firmy"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Dodaj swoją firmę
              </Link>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-[15px] font-bold text-[#FBF7F4]">Serwis</span>
              <Link
                href="/o-nas"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                O Gościnnie
              </Link>
              <Link
                href="/regulamin"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Regulamin
              </Link>
              <Link
                href="/polityka-prywatnosci"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Polityka prywatności
              </Link>
              <Link
                href="/kontakt"
                className="text-left text-[14px] text-[#D5C7D0] hover:text-white bg-transparent border-0 cursor-pointer p-0"
              >
                Kontakt i zgłoszenia
              </Link>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  // Light beige footer
  return (
    <footer className="shrink-0 bg-[#F2E9E2] border-t border-[#E2D5CA]">
      <div className="w-full max-w-[1440px] mx-auto box-border px-5 sm:px-8 lg:px-[110px] xl:px-[130px] pt-8 sm:pt-[54px] pb-[88px] sm:pb-[34px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 md:gap-10">
          <div>
            <div className="font-fraunces text-[24px] font-semibold text-[#241C2B]">Gościnnie</div>
            <p className="mt-3 mb-0 text-[14px] leading-[1.7] text-[#55485A] max-w-[30ch]">
              Katalog miejsc i usługodawców na każdą okazję oraz giełda zleceń. Klient nie płaci
              nigdy.
            </p>
          </div>

          <div className="hidden sm:block">
            <div className="text-[13px] font-bold tracking-wider uppercase text-[#55485A] mb-4">
              Dla klientów
            </div>
            <Link
              href="/lokale"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Sale i lokale
            </Link>
            <Link
              href="/uslugodawcy"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Usługodawcy
            </Link>
            <Link
              href="/imprezy"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Imprezy
            </Link>
            <Link
              href="/poradnik"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Poradnik
            </Link>
            <Link
              href="/dodaj-zlecenie"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Wystaw zlecenie
            </Link>
          </div>

          <div className="hidden sm:block">
            <div className="text-[13px] font-bold tracking-wider uppercase text-[#55485A] mb-4">
              Dla firm
            </div>
            <Link
              href="/dla-firm"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Jak to działa
            </Link>
            <Link
              href="/rejestracja-firmy"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Dodaj swoją firmę
            </Link>
            <Link
              href="/zlecenia"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Giełda zleceń
            </Link>
            <Link
              href="/logowanie"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Zaloguj się
            </Link>
          </div>

          {/*
           * Kolumna „Popularne” znikła razem z sekcją „Przeglądaj dalej”
           * w katalogu. Miała cztery odnośniki z nazwami miast, z których każdy
           * prowadził na stronę ogólną: klikający „Sale weselne Kraków” dostawał
           * katalog bez Krakowa. Kotwica obiecująca miasto wymaga strony tego
           * miasta, a trasy /lokale/[rodzaj]/[miejscowosc] czekają na wpisy.
           */}

          <div className="hidden sm:block">
            <div className="text-[13px] font-bold tracking-wider uppercase text-[#55485A] mb-4">
              Serwis
            </div>
            <Link
              href="/o-nas"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              O Gościnnie
            </Link>
            <Link
              href="/regulamin"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Regulamin
            </Link>
            <Link
              href="/polityka-prywatnosci"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Polityka prywatności
            </Link>
            <Link
              href="/kontakt"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] mb-2.5 bg-transparent border-0 cursor-pointer p-0"
            >
              Kontakt
            </Link>
          </div>
        </div>

        {/*
         * Na telefonie pelna stopka miala 832 px, czyli jeden ekran. Kolumny
         * nawigacyjne powielaja menu i pasek dolny, wiec od breakpointu sm
         * w gore pokazujemy je w calosci, a nizej tylko odnosniki prawne.
         */}
        <nav aria-label="Informacje prawne" className="sm:hidden flex flex-wrap gap-x-5">
          <Link
            href="/regulamin"
            className="flex items-center min-h-[44px] text-[14px] text-[#3E3344] hover:text-[#241C2B]"
          >
            Regulamin
          </Link>
          <Link
            href="/polityka-prywatnosci"
            className="flex items-center min-h-[44px] text-[14px] text-[#3E3344] hover:text-[#241C2B]"
          >
            Polityka prywatności
          </Link>
          <Link
            href="/kontakt"
            className="flex items-center min-h-[44px] text-[14px] text-[#3E3344] hover:text-[#241C2B]"
          >
            Kontakt
          </Link>
        </nav>

        <div className="mt-6 sm:mt-[38px] pt-[22px] border-t border-[#E2D5CA] flex flex-col sm:flex-row justify-between gap-2 text-[13px] text-[#6A5C70]">
          {/*
           * Obok daty stała notatka „Dwie pozycje bez odnośnika czekają na
           * dokumenty prawne”. To była wiadomość do siebie samego, wystawiona
           * w stopce każdej strony serwisu, który ma już przyjmować prawdziwych
           * klientów.
           */}
          <span>© 2026 Gościnnie</span>
        </div>
      </div>
    </footer>
  );
}
