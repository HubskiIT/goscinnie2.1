"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BladPola } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { zglosUsuniecieAkcja } from "@/lib/akcje/pozyskania";
import type { WpisDlaFirmy } from "@/lib/db/queries/pozyskania";
import { STAN_POCZATKOWY } from "@/lib/formularze";
import { KONTAKT_EMAIL } from "@/lib/serwis";

interface Props {
  token: string;
  wpis: WpisDlaFirmy;
}

/**
 * Strona, którą firma otwiera z naszego maila.
 *
 * Wpis jest już w katalogu. Ta strona mówi, gdzie go znaleźć, jak przejąć
 * go na własne konto i jak go usunąć jednym kliknięciem.
 */
export function PodgladPozyskaniaScreen({ token, wpis }: Props) {
  const [stan, akcja, czeka] = useActionState(zglosUsuniecieAkcja, STAN_POCZATKOWY);
  const usunieto =
    wpis.status === "usuniete" || (stan.status === "informacja" && stan.waga !== "ostrzezenie");

  return (
    <main className="w-full max-w-[760px] mx-auto px-6 sm:px-10 py-12 text-[#241C2B]">
      <p className="m-0 mb-1 text-[13px] font-semibold uppercase tracking-wide text-[#6A5C70]">
        {wpis.miejscowosc}
      </p>
      <h1 className="m-0 mb-6 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
        {wpis.nazwaFirmy} w Gościnnie
      </h1>

      {usunieto ? (
        <section className="rounded-[18px] border border-[#D9CCC2] bg-white p-6 sm:p-8">
          <KomunikatFormularza stan={stan} />
          <p className="m-0 text-[16px] leading-[1.6]">
            Wpis został usunięty z katalogu i nie jest nigdzie widoczny. Nie napiszemy do Państwa
            ponownie. Jeśli to pomyłka, prosimy o wiadomość na {KONTAKT_EMAIL}.
          </p>
        </section>
      ) : (
        <>
          <section className="rounded-[18px] border border-[#E2D5CA] bg-white p-6 sm:p-8 mb-6">
            <h2 className="m-0 mb-3 font-fraunces font-normal text-[24px]">Państwa wpis</h2>
            <p className="m-0 mb-4 text-[16px] leading-[1.6] text-[#3E3344]">
              Wpis jest bezpłatny i widoczny dla osób szukających miejsca na imprezę.
            </p>
            <div className="flex flex-wrap gap-3">
              {wpis.slugFirmy ? (
                <Link
                  href={`/f/${wpis.slugFirmy}`}
                  className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] rounded-[12px] px-5 py-3"
                >
                  Zobacz profil
                </Link>
              ) : null}
              {wpis.slugImprezy ? (
                <Link
                  href={`/imprezy/${wpis.slugImprezy}`}
                  className="text-[15px] font-semibold text-[#3E3344] bg-white border border-[#D9CCC2] hover:bg-[#F2E9E2] rounded-[12px] px-5 py-3"
                >
                  {wpis.imprezaNazwa ?? "Zobacz imprezę"}
                </Link>
              ) : null}
            </div>
          </section>

          <section className="rounded-[18px] border border-[#E2D5CA] bg-white p-6 sm:p-8 mb-6">
            <h2 className="m-0 mb-3 font-fraunces font-normal text-[24px]">
              Chcą Państwo zarządzać wpisem?
            </h2>
            <p className="m-0 text-[16px] leading-[1.6] text-[#3E3344]">
              Żeby samodzielnie edytować opis, dodać zdjęcia i odpowiadać na zapytania klientów,
              wystarczy{" "}
              <Link href="/rejestracja-firmy" className="font-semibold underline">
                założyć konto firmy
              </Link>{" "}
              i napisać do nas na {KONTAKT_EMAIL} z adresem tego konta. Przekażemy wpis.
            </p>
          </section>

          <section className="rounded-[18px] border border-[#D9CCC2] bg-[#FBF7F4] p-6 sm:p-8">
            <h2 className="m-0 mb-3 font-fraunces font-normal text-[22px]">Usunięcie wpisu</h2>
            <p className="m-0 mb-4 text-[15px] leading-[1.6] text-[#3E3344]">
              Jeśli nie chcą Państwo być w katalogu, wpis zniknie od razu po kliknięciu.
            </p>
            <KomunikatFormularza stan={stan} />
            <form action={akcja} className="flex flex-col gap-4 mt-2">
              <input type="hidden" name="token" value={token} />
              <div>
                <label
                  htmlFor="uwagi"
                  className="block text-[13px] font-semibold text-[#3E3344] mb-1"
                >
                  Powód (opcjonalnie)
                </label>
                <textarea
                  id="uwagi"
                  name="uwagi"
                  rows={2}
                  className="text-[15px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] px-3.5 py-2.5 w-full box-border"
                />
                <BladPola stan={stan} pole="uwagi" />
              </div>
              <button
                type="submit"
                disabled={czeka}
                className="self-start text-[15px] font-semibold text-[#3E3344] bg-white border border-[#D9CCC2] hover:bg-[#F2E9E2] disabled:opacity-60 rounded-[12px] px-5 py-3 cursor-pointer"
              >
                {czeka ? "Usuwam..." : "Usuńcie nasz wpis"}
              </button>
            </form>
          </section>
        </>
      )}
    </main>
  );
}
