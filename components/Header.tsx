"use client";

import { Bookmark, ChevronDown, Menu } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";
import { wylogujSie } from "@/lib/akcje/logowanie";
import { TRASY } from "@/lib/trasy";
import { MobileSidebar } from "./MobileSidebar";
import { PasekKategoriiUslugodawcow } from "./PasekKategoriiUslugodawcow";

interface HeaderProps {
  variant?: "public" | "dashboard-firm" | "dashboard-client" | "simple";
  /**
   * Czy ktoś jest zalogowany. Ustala to serwer w layoucie, bo ten komponent
   * jest kliencki i nie ma dostępu do ciasteczka sesji.
   *
   * Bez tego nagłówek zapraszał do logowania także kogoś, kto właśnie się
   * zalogował, i nie dawał żadnej drogi do wylogowania.
   */
  zalogowany?: boolean;
  /** Czy zalogowany użytkownik należy do firmy (kieruje na /panel zamiast /moje). */
  maFirme?: boolean;
  /** Czy zalogowany użytkownik ma rolę moderatora. */
  moderator?: boolean;
}

/**
 * Panel używa publicznego nagłówka z odnośnikiem do panelu i wylogowaniem.
 *
 * Warianty „dashboard-firm” i „dashboard-client” pochodzą z prototypu i mają
 * wpisane na sztywno inicjały, odnośnik do przykładowego lokalu, kalendarz
 * i abonament, których za nimi nie ma. Zostają w kodzie do czasu, aż panel
 * dostanie te funkcje naprawdę.
 */
function wariantZeSciezki(sciezka: string): NonNullable<HeaderProps["variant"]> {
  if (sciezka === "/logowanie") return "simple";
  return "public";
}

export function Header({
  variant,
  zalogowany = false,
  maFirme = false,
  moderator = false,
}: HeaderProps) {
  const sciezka = usePathname();
  const uzytyWariant = variant ?? wariantZeSciezki(sciezka);
  const { lista: krotkaLista } = useKrotkaLista();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pasekUslugodawcow, setPasekUslugodawcow] = useState(false);
  const [aktywnaKategoria, setAktywnaKategoria] = useState<string | undefined>(undefined);
  const naglowekRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setPasekUslugodawcow(false);
    if (sciezka.startsWith("/uslugodawcy/")) {
      const segment = sciezka.split("/")[2];
      setAktywnaKategoria(segment || undefined);
      return;
    }
    if (sciezka === "/uslugodawcy") {
      const kategoria = new URLSearchParams(window.location.search).get("kategoria");
      setAktywnaKategoria(kategoria || undefined);
      return;
    }
    setAktywnaKategoria(undefined);
  }, [sciezka]);

  useEffect(() => {
    if (!pasekUslugodawcow) return;

    if (sciezka === "/uslugodawcy") {
      const kategoria = new URLSearchParams(window.location.search).get("kategoria");
      setAktywnaKategoria(kategoria || undefined);
    }

    const zamknijPoKliknieciu = (zdarzenie: MouseEvent) => {
      if (naglowekRef.current && !naglowekRef.current.contains(zdarzenie.target as Node)) {
        setPasekUslugodawcow(false);
      }
    };

    const zamknijPoEscape = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === "Escape") {
        setPasekUslugodawcow(false);
      }
    };

    document.addEventListener("mousedown", zamknijPoKliknieciu);
    window.addEventListener("keydown", zamknijPoEscape);
    return () => {
      document.removeEventListener("mousedown", zamknijPoKliknieciu);
      window.removeEventListener("keydown", zamknijPoEscape);
    };
  }, [pasekUslugodawcow, sciezka]);

  if (uzytyWariant === "simple") {
    return (
      <>
        <header className="h-[84px] shrink-0 box-border px-6 sm:px-8 md:px-[130px] flex items-center justify-between border-b border-[#EADFD6] bg-[#FBF7F4]">
          <Link
            href="/"
            className="font-fraunces text-[25px] sm:text-[27px] font-semibold text-[#241C2B] tracking-tight bg-transparent border-0 cursor-pointer p-0"
          >
            Gościnnie
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer hidden sm:inline"
            >
              Wróć na stronę główną
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-full border border-[#D9CCC2] bg-white text-[#241C2B] hover:bg-[#F2E9E2] transition-colors cursor-pointer"
              aria-label="Wysuń pasek boczny"
            >
              <Menu className="w-5 h-5 text-[#241C2B]" />
              <span className="text-[13px] font-bold">Menu</span>
            </button>
          </div>
        </header>

        <MobileSidebar
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          variant={uzytyWariant}
          zalogowany={zalogowany}
          maFirme={maFirme}
        />
      </>
    );
  }

  if (uzytyWariant === "dashboard-firm") {
    return (
      <>
        <header className="h-[84px] shrink-0 box-border px-4 sm:px-6 md:px-[60px] flex items-center justify-between gap-4 md:gap-11 border-b border-[#EADFD6] bg-white">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-fraunces text-[23px] sm:text-[25px] font-semibold text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
            >
              Gościnnie
            </Link>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-[#E7EDE7] text-[#3F5142] text-[12px] font-bold">
              Panel firmy
            </span>
          </div>

          <nav className="hidden lg:flex gap-4 md:gap-7 grow items-center overflow-x-auto py-2">
            <Link
              href="/panel"
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap ${
                sciezka.startsWith("/panel")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Pulpit
            </Link>
            <Link
              href="/f/dwor-pod-lipami"
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap ${
                sciezka.startsWith("/f/")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Profil
            </Link>
            <Link
              href="/panel"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Kalendarz
            </Link>
            <Link
              href="/zlecenia"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Zlecenia
            </Link>
            <Link
              href="/wiadomosci"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Wiadomości
            </Link>
            <Link
              href="/cennik"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Abonament
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="w-[38px] h-[38px] rounded-full bg-[#E7EDE7] text-[#3F5142] text-[14px] font-bold flex items-center justify-center">
              DL
            </span>
            {/* Wylogowanie formularzem, bo unieważnia sesję po stronie
                serwera. Odnośnik do "/" tylko udawał, że to robi. */}
            <form action={wylogujSie} className="hidden sm:block">
              <button
                type="submit"
                className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
              >
                Wyloguj
              </button>
            </form>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-full border border-[#D9CCC2] bg-white text-[#241C2B] hover:bg-[#F2E9E2] transition-colors cursor-pointer"
              aria-label="Wysuń pasek boczny"
            >
              <Menu className="w-5 h-5 text-[#241C2B]" />
              <span className="text-[13px] font-bold">Menu</span>
            </button>
          </div>
        </header>

        <MobileSidebar
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          variant={uzytyWariant}
          zalogowany={zalogowany}
          maFirme={maFirme}
        />
      </>
    );
  }

  if (uzytyWariant === "dashboard-client") {
    return (
      <>
        <header className="h-[84px] shrink-0 box-border px-4 sm:px-6 md:px-[60px] flex items-center justify-between gap-4 md:gap-11 border-b border-[#EADFD6] bg-white">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-fraunces text-[23px] sm:text-[25px] font-semibold text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
            >
              Gościnnie
            </Link>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-[#EFE5DD] text-[#6A5C70] text-[12px] font-bold">
              Panel klienta
            </span>
          </div>

          <nav className="hidden lg:flex gap-4 md:gap-7 grow items-center overflow-x-auto py-2">
            <Link
              href="/moje"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Moje zlecenia
            </Link>
            <Link
              href="/moje"
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap ${
                sciezka === "/moje"
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Otrzymane oferty
            </Link>
            <Link
              href="/moje"
              className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap"
            >
              Krótka lista
            </Link>
            <Link
              href="/wiadomosci"
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 whitespace-nowrap ${
                sciezka === "/wiadomosci"
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Wiadomości
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="w-[38px] h-[38px] rounded-full bg-[#E7EDE7] text-[#3F5142] text-[14px] font-bold flex items-center justify-center">
              AK
            </span>
            {/* Wylogowanie formularzem, bo unieważnia sesję po stronie
                serwera. Odnośnik do "/" tylko udawał, że to robi. */}
            <form action={wylogujSie} className="hidden sm:block">
              <button
                type="submit"
                className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
              >
                Wyloguj
              </button>
            </form>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-full border border-[#D9CCC2] bg-white text-[#241C2B] hover:bg-[#F2E9E2] transition-colors cursor-pointer"
              aria-label="Wysuń pasek boczny"
            >
              <Menu className="w-5 h-5 text-[#241C2B]" />
              <span className="text-[13px] font-bold">Menu</span>
            </button>
          </div>
        </header>

        <MobileSidebar
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          variant={uzytyWariant}
          zalogowany={zalogowany}
          maFirme={maFirme}
        />
      </>
    );
  }

  // Public header
  return (
    <>
      <header
        ref={naglowekRef}
        className="relative z-30 shrink-0 border-b border-[#EADFD6] bg-[#FBF7F4]"
      >
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[110px] xl:px-[130px] h-[84px] box-border flex items-center justify-between gap-4 md:gap-10">
          <Link
            href="/"
            onClick={() => setPasekUslugodawcow(false)}
            className="font-fraunces text-[25px] sm:text-[27px] font-semibold text-[#241C2B] tracking-tight bg-transparent border-0 cursor-pointer p-0"
          >
            Gościnnie
          </Link>

          <nav className="hidden lg:flex gap-[30px] grow items-center">
            <Link
              href="/lokale"
              onClick={() => setPasekUslugodawcow(false)}
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 ${
                sciezka.startsWith("/lokale")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Lokale
            </Link>
            <button
              type="button"
              onClick={() => setPasekUslugodawcow((otwarty) => !otwarty)}
              aria-expanded={pasekUslugodawcow}
              aria-controls="pasek-uslugodawcy"
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 flex items-center gap-1 transition-colors ${
                sciezka.startsWith("/uslugodawcy") || pasekUslugodawcow
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              <span>Usługodawcy</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  pasekUslugodawcow ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            <Link
              href="/zlecenia"
              onClick={() => setPasekUslugodawcow(false)}
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 ${
                sciezka.startsWith("/zlecenia")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Zlecenia
            </Link>
            <Link
              href="/imprezy"
              onClick={() => setPasekUslugodawcow(false)}
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 ${
                sciezka.startsWith("/imprezy")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Imprezy
            </Link>
            <Link
              href="/poradnik"
              onClick={() => setPasekUslugodawcow(false)}
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 ${
                sciezka.startsWith("/poradnik")
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Poradnik
            </Link>
            <Link
              href="/dla-firm"
              onClick={() => setPasekUslugodawcow(false)}
              className={`text-[15px] cursor-pointer bg-transparent border-0 pb-1 ${
                sciezka === "/dla-firm"
                  ? "text-[#241C2B] font-bold border-b-2 border-[#241C2B]"
                  : "text-[#4A3D50] hover:text-[#241C2B]"
              }`}
            >
              Dla firm
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            {krotkaLista.length > 0 && (
              <Link
                href={TRASY.krotkaLista}
                onClick={() => setPasekUslugodawcow(false)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13.5px] font-semibold transition-colors ${
                  sciezka === TRASY.krotkaLista
                    ? "bg-[#241C2B] text-white border-[#241C2B]"
                    : "bg-[#F2E9E2] text-[#241C2B] border-[#E2D5CA] hover:border-[#241C2B]"
                }`}
                title="Otwórz wybrane obiekty na krótkiej liście"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#8A5405]" aria-hidden="true" />
                <span className="hidden sm:inline">Krótka lista</span>
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#241C2B] text-white text-[11.5px] font-bold">
                  {krotkaLista.length}
                </span>
              </Link>
            )}
            {zalogowany ? (
              <>
                {moderator && (
                  <Link
                    href="/moderacja"
                    className="text-[14px] font-bold text-[#8A5405] bg-[#FEF4E4] hover:bg-[#FDE6BF] rounded-full px-3.5 py-1.5 transition-colors hidden sm:inline"
                  >
                    Moderacja
                  </Link>
                )}
                <Link
                  href="/wiadomosci"
                  className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 hidden md:inline"
                >
                  Wiadomości
                </Link>
                <Link
                  href={maFirme ? "/panel" : "/moje"}
                  className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 hidden sm:inline"
                >
                  {maFirme ? "Mój panel" : "Moje zlecenia"}
                </Link>
                {/*
                Wylogowanie formularzem, nie odnośnikiem: unieważnia sesję po
                stronie serwera, więc musi być żądaniem POST. Odnośnik dałby się
                wywołać podglądem linków w komunikatorze albo prefetchem.
              */}
                <form action={wylogujSie}>
                  <button
                    type="submit"
                    className="text-[14px] sm:text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-full px-4 sm:px-5 py-2 sm:py-[10px] hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent"
                  >
                    Wyloguj
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link
                  href="/logowanie"
                  className="text-[15px] text-[#4A3D50] hover:text-[#241C2B] cursor-pointer bg-transparent border-0 hidden sm:inline"
                >
                  Zaloguj się
                </Link>
                <Link
                  href="/rejestracja"
                  className="text-[15px] font-semibold text-[#241C2B] hover:text-[#8A5405] cursor-pointer bg-transparent border-0 hidden md:inline"
                >
                  Załóż konto
                </Link>
                <Link
                  href="/rejestracja-firmy"
                  className="text-[14px] sm:text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-full px-4 sm:px-5 py-2 sm:py-[10px] hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent hidden lg:inline"
                >
                  Dodaj swoją firmę
                </Link>
              </>
            )}

            {/* Mobile Hamburger Button to slide out the sidebar */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-full border border-[#D9CCC2] bg-white text-[#241C2B] hover:bg-[#F2E9E2] transition-colors cursor-pointer shadow-xs"
              aria-label="Wysuń pasek boczny"
            >
              <Menu className="w-5 h-5 text-[#241C2B]" />
              <span className="text-[13px] font-bold">Menu</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {pasekUslugodawcow && (
            <motion.div
              id="pasek-uslugodawcy"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="hidden lg:block absolute left-0 right-0 top-full z-30 border-b border-[#E2D5CA] bg-[#FBF7F4] shadow-[0_22px_48px_-22px_rgba(36,28,43,0.22)]"
            >
              <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[110px] xl:px-[130px] py-6">
                <PasekKategoriiUslugodawcow
                  aktywnaKategoria={aktywnaKategoria}
                  poWyborze={() => setPasekUslugodawcow(false)}
                  wariant="dropdown"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <MobileSidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        variant={uzytyWariant}
        zalogowany={zalogowany}
        maFirme={maFirme}
      />
    </>
  );
}
