"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BladPola } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { dataDluga, zlote } from "@/content/format";
import { odpowiedzFirmyAkcja } from "@/lib/akcje/pozyskania";
import type { PodgladPozyskania } from "@/lib/db/queries/pozyskania";
import { STAN_POCZATKOWY } from "@/lib/formularze";
import { domenaZrodla } from "@/lib/pozyskania/szkic-maila";

interface Props {
  token: string;
  podglad: PodgladPozyskania;
}

/**
 * Strona, którą firma otwiera z naszego maila.
 *
 * Najpierw pokazujemy wpis tak, jak będzie wyglądał, potem pytamy.
 * Pytanie przed treścią byłoby prośbą o zgodę w ciemno.
 */
export function PodgladPozyskaniaScreen({ token, podglad }: Props) {
  const [stan, akcja, czeka] = useActionState(odpowiedzFirmyAkcja, STAN_POCZATKOWY);
  const odpowiedziano = stan.status === "informacja" && stan.waga !== "ostrzezenie";

  return (
    <main className="w-full max-w-[960px] mx-auto px-6 sm:px-10 py-10 text-[#241C2B]">
      <Naglowek podglad={podglad} />

      <article className="border border-[#E2D5CA] rounded-[18px] bg-white p-6 sm:p-8">
        <p className="m-0 mb-1 text-[13px] font-semibold uppercase tracking-wide text-[#6A5C70]">
          {podglad.kategoria} · {podglad.miejscowosc}
        </p>
        <h1 className="m-0 mb-4 font-fraunces font-normal text-[32px] sm:text-[40px] tracking-tight">
          {podglad.nazwaFirmy}
        </h1>

        {podglad.zdjecia.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
            {podglad.zdjecia.map((adres) => (
              // Zdjęcia spod adresu źródła: przed zgodą nie ma ich kopii u nas.
              // biome-ignore lint/performance/noImgElement: obce źródło, poza konfiguracją next/image
              <img
                key={adres}
                src={adres}
                alt={`Zdjęcie z ogłoszenia ${podglad.nazwaFirmy}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full aspect-[4/3] object-cover rounded-[12px] bg-[#F2E9E2]"
              />
            ))}
          </div>
        ) : null}

        <p className="m-0 mb-4 text-[16px] leading-[1.7] whitespace-pre-line">
          {podglad.opisFirmy}
        </p>

        <dl className="m-0 mb-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
          {podglad.adres ? (
            <>
              <dt className="text-[#6A5C70]">Adres</dt>
              <dd className="m-0">{podglad.adres}</dd>
            </>
          ) : null}
          {podglad.telefon ? (
            <>
              <dt className="text-[#6A5C70]">Telefon</dt>
              <dd className="m-0">{podglad.telefon}</dd>
            </>
          ) : null}
          {podglad.www ? (
            <>
              <dt className="text-[#6A5C70]">Strona</dt>
              <dd className="m-0">{domenaZrodla(podglad.www)}</dd>
            </>
          ) : null}
        </dl>

        {podglad.imprezaNazwa && podglad.imprezaData ? (
          <section className="mt-6 rounded-[14px] bg-[#FBF7F4] border border-[#E2D5CA] p-5">
            <p className="m-0 mb-1 text-[13px] font-semibold text-[#6A5C70]">
              {podglad.okazja ?? "Impreza"}
            </p>
            <h2 className="m-0 mb-2 font-fraunces font-normal text-[24px]">
              {podglad.imprezaNazwa}
            </h2>
            <p className="m-0 mb-3 text-[15px]">
              {dataDluga(podglad.imprezaData)}, od {podglad.imprezaGodzinaOd?.slice(0, 5)}
              {podglad.imprezaGodzinaDo ? ` do ${podglad.imprezaGodzinaDo.slice(0, 5)}` : ""}
              {podglad.imprezaCena !== null ? ` · ${zlote(podglad.imprezaCena)} za osobę` : ""}
            </p>
            {podglad.imprezaOpis ? (
              <p className="m-0 text-[15px] leading-[1.7] whitespace-pre-line">
                {podglad.imprezaOpis}
              </p>
            ) : null}
          </section>
        ) : null}

        <p className="m-0 mt-6 text-[13px] text-[#6A5C70]">
          Treść i zdjęcia pochodzą z Państwa ogłoszenia w serwisie {domenaZrodla(podglad.zrodloUrl)}
          .
        </p>
      </article>

      {podglad.czekaNaOdpowiedz && !odpowiedziano ? (
        <section className="mt-8 border border-[#F0A62E] rounded-[18px] bg-[#FEF4E4] p-6 sm:p-8">
          <h2 className="m-0 mb-2 font-fraunces font-normal text-[26px]">
            Czy możemy to opublikować?
          </h2>
          <p className="m-0 mb-4 text-[15px] leading-[1.6] text-[#3E3344]">
            Wpis jest bezpłatny i nie zobowiązuje do niczego. Bez zgody nie pokażemy go nikomu.
            Jeśli coś trzeba poprawić, napiszcie to poniżej. Poprawimy przed publikacją.
          </p>
          <KomunikatFormularza stan={stan} />
          <form action={akcja} className="flex flex-col gap-4 mt-4">
            <input type="hidden" name="token" value={token} />
            <div>
              <label
                htmlFor="uwagi"
                className="block text-[13px] font-semibold text-[#3E3344] mb-1"
              >
                Uwagi do wpisu (opcjonalnie)
              </label>
              <textarea
                id="uwagi"
                name="uwagi"
                rows={3}
                className="text-[15px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] px-3.5 py-2.5 w-full box-border"
              />
              <BladPola stan={stan} pole="uwagi" />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                name="odpowiedz"
                value="zgoda"
                disabled={czeka}
                className="text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 border-0 rounded-[12px] px-6 py-3.5 cursor-pointer"
              >
                Tak, publikujcie
              </button>
              <button
                type="submit"
                name="odpowiedz"
                value="odmowa"
                disabled={czeka}
                className="text-[15px] font-semibold text-[#3E3344] bg-white border border-[#D9CCC2] hover:bg-[#F2E9E2] disabled:opacity-60 rounded-[12px] px-5 py-3.5 cursor-pointer"
              >
                Nie, dziękuję
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="mt-8">
          <KomunikatFormularza stan={stan} />
        </section>
      )}
    </main>
  );
}

function Naglowek({ podglad }: { podglad: PodgladPozyskania }) {
  const tekst: Record<PodgladPozyskania["status"], string | null> = {
    nowe: "Podgląd moderatora. Firma zobaczy przyciski zgody dopiero po oznaczeniu maila jako wysłanego.",
    wyslane: "To jest podgląd. Ten wpis nie jest jeszcze nigdzie widoczny.",
    zgoda: "Dziękujemy za zgodę. Wpis zostanie opublikowany w ciągu jednego dnia roboczego.",
    opublikowane: "Wpis jest opublikowany.",
    odmowa: null,
    wstrzymane: null,
  };
  const komunikat = tekst[podglad.status];

  return (
    <div className="mb-6 rounded-[12px] border border-[#D9CCC2] bg-[#F2E9E2] p-4 text-[15px] text-[#3E3344]">
      <p className="m-0">{komunikat}</p>
      {podglad.status === "opublikowane" && podglad.slugFirmy ? (
        <p className="m-0 mt-2">
          <Link href={`/f/${podglad.slugFirmy}`} className="font-semibold underline">
            Zobacz wpis w katalogu
          </Link>
        </p>
      ) : null}
    </div>
  );
}
