"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { poprosONoweHaslo } from "@/lib/akcje/haslo";
import { zalogujSie } from "@/lib/akcje/logowanie";
import { STAN_POCZATKOWY } from "@/lib/formularze";
import { bezpiecznyPowrot, TRASY } from "@/lib/trasy";

export function LogowanieScreen() {
  const [stanLogowania, akcjaLogowania, czekaLogowanie] = useActionState(
    zalogujSie,
    STAN_POCZATKOWY,
  );
  // Po udanej zmianie hasła wracamy tu z ?haslo=zmienione; przy przekierowaniu
  // z formularza zlecenia albo zapytania trzymamy ?powrot=...
  const parametry = useSearchParams();
  const haslZmienione = parametry.get("haslo") === "zmienione";
  const powrot = bezpiecznyPowrot(parametry.get("powrot"));
  const adresRejestracji = powrot
    ? `${TRASY.rejestracjaKlienta}?powrot=${encodeURIComponent(powrot)}`
    : TRASY.rejestracja;
  const [stanResetu, akcjaResetu, czekaReset] = useActionState(poprosONoweHaslo, STAN_POCZATKOWY);
  /** Czy pokazujemy pole na adres do resetu zamiast formularza logowania. */
  const [resetHasla, setResetHasla] = useState(false);
  /*
   * Pola startują puste.
   *
   * Wcześniej był tu wpisany na sztywno adres i hasło „password" z prototypu.
   * Po podłączeniu prawdziwego logowania taki formularz wysyłałby cudzy adres
   * przy pierwszym kliknięciu, a przeglądarka proponowałaby zapisanie go
   * w menedżerze haseł.
   */
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* Main Login Area */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-14 flex flex-col lg:flex-row gap-10 items-start">
        {/* Left Form */}
        <div className="w-full lg:w-[480px] shrink-0 border border-[#D9CCC2] rounded-[20px] bg-white p-7 sm:p-9 shadow-sm">
          <h1 className="m-0 mb-2.5 font-fraunces font-normal text-[34px] tracking-tight">
            Zaloguj się
          </h1>
          <p className="m-0 mb-6 text-[15px] leading-[1.6] text-[#6A5C70]">
            Zaloguj się do swojego konta klienta lub firmy w Gościnnie. Przeglądanie katalogu nie
            wymaga konta.
          </p>

          {haslZmienione && !resetHasla ? (
            <p
              role="status"
              className="m-0 mb-5 rounded-[12px] border border-[#C7D6C8] bg-[#E7EDE7] p-4 text-[15px] leading-[1.6] text-[#3F5142]"
            >
              Hasło zostało zmienione. Zaloguj się nowym hasłem.
            </p>
          ) : null}

          {resetHasla ? (
            /*
              Reset zamiast logowania, w tym samym miejscu na ekranie.
              Osobna podstrona byłaby kolejnym adresem do utrzymania, a tu
              chodzi o jedno pole i jeden przycisk.
            */
            <form action={akcjaResetu} className="flex flex-col gap-4.5">
              <KomunikatFormularza stan={stanResetu} />

              <p className="m-0 text-[15px] leading-[1.6] text-[#6A5C70]">
                Podaj adres, na który założono konto. Wyślemy sześciocyfrowy kod, którym ustawisz
                nowe hasło.
              </p>

              <div className="flex flex-col gap-2">
                <label htmlFor="reset-mail" className="text-[14px] font-semibold text-[#3E3344]">
                  Adres e-mail
                </label>
                <input
                  id="reset-mail"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  defaultValue={email}
                  className="text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border"
                />
              </div>

              <button
                type="submit"
                disabled={czekaReset}
                className="text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] p-4 cursor-pointer mt-1 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {czekaReset ? "Wysyłam..." : "Wyślij kod"}
              </button>

              <button
                type="button"
                onClick={() => setResetHasla(false)}
                className="text-[14px] text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
              >
                ← Wróć do logowania
              </button>
            </form>
          ) : (
            <form action={akcjaLogowania} className="flex flex-col gap-4.5">
              {powrot ? <input type="hidden" name="powrot" value={powrot} /> : null}
              <KomunikatFormularza stan={stanLogowania} />

              <div className="flex flex-col gap-2">
                <label htmlFor="log-mail" className="text-[14px] font-semibold text-[#3E3344]">
                  Adres e-mail
                </label>
                <input
                  id="log-mail"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="log-haslo" className="text-[14px] font-semibold text-[#3E3344]">
                    Hasło
                  </label>
                  <button
                    type="button"
                    onClick={() => setResetHasla(true)}
                    className="text-[13px] text-[#8A5405] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
                  >
                    Nie pamiętam hasła
                  </button>
                </div>
                <input
                  id="log-haslo"
                  name="haslo"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border"
                />
              </div>

              <label
                htmlFor="log-pamietaj"
                className="flex items-center gap-2.5 text-[14px] text-[#3E3344] cursor-pointer"
              >
                <input
                  id="log-pamietaj"
                  name="pamietaj"
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-[18px] h-[18px] accent-[#5E7360]"
                />
                Nie wylogowuj mnie na tym urządzeniu
              </label>

              <button
                type="submit"
                disabled={czekaLogowanie}
                className="text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] p-4 cursor-pointer mt-1 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {czekaLogowanie ? "Loguję..." : "Zaloguj się"}
              </button>
            </form>
          )}

          <div className="flex items-center gap-3.5 my-6">
            <span className="grow h-[1px] bg-[#EFE5DD]" />
            <span className="text-[13px] text-[#6A5C70]">nie masz jeszcze konta</span>
            <span className="grow h-[1px] bg-[#EFE5DD]" />
          </div>

          <Link
            href={adresRejestracji}
            className="block w-full text-center text-[16px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[12px] p-3.5 hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-white"
          >
            Załóż konto
          </Link>

          <p className="mt-4.5 mb-0 text-[13px] leading-[1.65] text-[#6A5C70]">
            Nie logujemy przez Facebooka ani Google. Wystarczy Twój adres e-mail i hasło, które
            szyfrujemy tak, że nawet my nie możemy go podejrzeć.
          </p>
        </div>

        {/* Right Quote Card */}
        <div className="grow w-full flex flex-col gap-5">
          <blockquote className="m-0 border border-[#E2D5CA] rounded-[20px] bg-[#F2E9E2] p-8 sm:p-11 shadow-sm flex flex-col justify-between gap-8">
            <div>
              <span
                aria-hidden="true"
                className="block font-fraunces text-[56px] leading-none text-[#C9B5A6] mb-3 select-none"
              >
                „
              </span>
              <p className="m-0 font-fraunces font-normal text-[23px] sm:text-[27px] leading-[1.45] tracking-tight text-[#241C2B]">
                Najlepsze spotkania zaczynają się od dobrego miejsca i życzliwych ludzi. My tylko
                pomagamy im się odnaleźć — prosto, bezpośrednio i bez zbędnych pośredników.
              </p>
            </div>
            <footer className="pt-5 border-t border-[#E2D5CA] flex flex-col gap-1">
              <span className="text-[15px] font-semibold text-[#241C2B]">Zespół Gościnnie</span>
              <span className="text-[14px] text-[#6A5C70]">
                Sale, lokale i usługodawcy na każdą okazję. Zero prowizji od umów.
              </span>
            </footer>
          </blockquote>
        </div>
      </section>
    </div>
  );
}
