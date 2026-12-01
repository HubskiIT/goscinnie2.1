"use client";

import Link from "next/link";
import { useState } from "react";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { PodgladZdjec, ZdjecieDoPowiekszenia } from "@/components/PodgladZdjec";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { dataDluga, dzienTygodnia, zlote } from "@/content/format";
/**
 * Impreza i jej lokal w zakresie, jakiego potrzebuje ten ekran.
 *
 * Własne typy zamiast `Impreza` i `Lokal` z content/ogloszenia.ts, bo ta
 * strona pokazuje dwie prawdziwe imprezy z bazy i przykłady z pliku naraz.
 * Wymaganie pełnego `Lokal` kazałoby podrabiać dla firmy z bazy piętnaście
 * pól, z których ten ekran używa dwóch, a każde podrobione pole jest
 * zaproszeniem do pokazania czegoś nieprawdziwego.
 */
export type ImprezaDoPokazania = {
  nazwa: string;
  okazja: string;
  data: string;
  godzinaOd: string;
  /** `null` znaczy „do ostatniego gościa”, a nie brak danych. */
  godzinaDo: string | null;
  /** `null` znaczy wstęp wolny, chyba że `cenaUOrganizatora`. */
  cenaBiletuGrosze: number | null;
  /** Ceny nie znamy: impreza z importu, ogłoszenie nie podało ceny. */
  cenaUOrganizatora: boolean;
  opis: string;
  dlaDoroslych: boolean;
  /** Zdjęcia lokalu, najwyżej trzy. Pusta lista: nagłówek bez zdjęć. */
  zdjecia: readonly string[];
  przykladowe: boolean;
};

export type LokalImprezy = {
  slug: string;
  nazwa: string;
  miejscowosc: string;
  /** Doprecyzowanie położenia, gdy jest znane. Puste przy firmach z bazy. */
  dopisek: string | null;
};

interface ImprezaScreenProps {
  impreza: ImprezaDoPokazania;
  lokal: LokalImprezy;
}

export function ImprezaScreen({ impreza, lokal }: ImprezaScreenProps) {
  const [ticketCount, setTicketCount] = useState(2);

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* Breadcrumb & Gallery */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-8">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link
            href="/imprezy"
            className="text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
          >
            Imprezy
          </Link>{" "}
          &nbsp;›&nbsp;{" "}
          {/*
            Okazja i miejscowość z danych. Wcześniej stało tu na sztywno
            „Andrzejki › Wrocław i okolice” przy każdej imprezie.
          */}
          {impreza.okazja} &nbsp;›&nbsp; {lokal.miejscowosc}
        </p>

        <ZdjeciaImprezy zdjecia={impreza.zdjecia} nazwaLokalu={lokal.nazwa} />
      </section>

      {/* Main Content Area */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-8 flex flex-col lg:flex-row gap-10 lg:gap-14 items-start pb-16">
        <main className="grow w-full">
          <div className="flex items-center gap-3 mb-3.5 flex-wrap">
            <span className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5 font-medium">
              {impreza.okazja}
            </span>
            <span className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5 font-medium">
              {dzienTygodnia(impreza.data)}
            </span>
            {impreza.dlaDoroslych ? (
              <span className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5 font-medium">
                dla dorosłych
              </span>
            ) : null}
          </div>

          <h1 className="m-0 mb-3 font-fraunces font-normal text-[36px] sm:text-[46px] tracking-tight">
            {impreza.nazwa}
          </h1>

          {impreza.przykladowe ? (
            <div className="mb-4">
              <EtykietaPrzykladu />
            </div>
          ) : null}
          <p className="m-0 mb-8 text-[17px] text-[#6A5C70]">
            {dataDluga(impreza.data)},{" "}
            {impreza.godzinaDo === null
              ? `od ${impreza.godzinaOd}`
              : `${impreza.godzinaOd} do ${impreza.godzinaDo}`}{" "}
            &nbsp;·&nbsp;{" "}
            {/*
              Adres lokalu z danych, nie wpisany na sztywno. Wcześniej
              każda impreza linkowała do „dwor-pod-lipami”, bo ekran
              powstał z jednego przykładu i nikt nie miał innego.
            */}
            <Link
              href={`/f/${lokal.slug}`}
              className="text-[#8A5405] hover:text-[#241C2B] underline bg-transparent border-0 cursor-pointer p-0 font-inherit"
            >
              {lokal.nazwa}
            </Link>
            , {lokal.miejscowosc}
            {lokal.dopisek === null ? "" : `, ${lokal.dopisek}`}
          </p>

          {/*
            Opis z danych imprezy. Wcześniej ten ekran pokazywał przy każdej
            imprezie ten sam wymyślony opis, listę „co jest w cenie”, plan
            wieczoru i dojazd do Kobierzyc, bo powstał z jednego przykładu.
            Przy prawdziwym lokalu to byłaby nieprawda o jego ofercie, więc
            pokazujemy tylko to, co lokal (albo ogłoszenie) naprawdę podał.
          */}
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">O imprezie</h2>
          <p className="m-0 mb-8 text-[16px] leading-[1.72] text-[#3E3344] max-w-[68ch] whitespace-pre-line">
            {impreza.opis}
          </p>
        </main>

        {/* Aside Booking */}
        <aside className="w-full lg:w-[360px] shrink-0">
          <div className="border border-[#D9CCC2] rounded-[20px] bg-white p-[26px] flex flex-col gap-4 shadow-sm">
            <div>
              {/*
                Brak ceny znaczy wstęp wolny, a nie brak danych, więc
                pokazujemy to słowami zamiast pustego miejsca albo zera
                złotych, które czyta się jak pomyłkę.
              */}
              <span
                className={`font-fraunces font-medium ${impreza.cenaUOrganizatora ? "text-[26px]" : "text-[34px]"}`}
              >
                {impreza.cenaUOrganizatora
                  ? "Cena u organizatora"
                  : impreza.cenaBiletuGrosze === null
                    ? "Wstęp wolny"
                    : zlote(impreza.cenaBiletuGrosze)}
              </span>{" "}
              {impreza.cenaBiletuGrosze === null ? null : (
                <span className="text-[15px] text-[#6A5C70]">od osoby</span>
              )}
            </div>
            <div className="h-[1px] bg-[#EFE5DD]" />

            {/* Bez znanej ceny nie ma czego mnożyć: suma byłaby zmyślona. */}
            {impreza.cenaUOrganizatora ? null : (
              <>
                <div className="flex gap-3">
                  <div className="grow flex flex-col gap-2">
                    <label htmlFor="i-osoby" className="text-[13px] text-[#6A5C70]">
                      Ile osób
                    </label>
                    <div className="flex items-center border-[1.5px] border-[#D9CCC2] rounded-[10px] bg-white">
                      <button
                        type="button"
                        onClick={() => setTicketCount(Math.max(1, ticketCount - 1))}
                        className="px-3 py-2 text-lg font-bold bg-transparent border-0 cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        id="i-osoby"
                        type="number"
                        value={ticketCount}
                        onChange={(e) =>
                          setTicketCount(Math.max(1, parseInt(e.target.value, 10) || 1))
                        }
                        className="w-full text-center border-0 p-0 text-[15px] font-semibold text-[#241C2B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setTicketCount(ticketCount + 1)}
                        className="px-3 py-2 text-lg font-bold bg-transparent border-0 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-[14px] text-[#6A5C70] flex justify-between pt-1">
                  <span>Suma:</span>
                  <strong className="text-[16px] text-[#241C2B] font-bold">
                    {zlote(ticketCount * (impreza.cenaBiletuGrosze ?? 0))}
                  </strong>
                </div>
              </>
            )}

            <Link
              href={`/f/${lokal.slug}/zapytanie`}
              className="block text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] p-4 cursor-pointer shadow-sm text-center"
            >
              Zapytaj o miejsca w lokalu
            </Link>

            <p className="m-0 text-[13px] leading-[1.6] text-[#6A5C70]">
              Rezerwację potwierdza lokal, płacisz na miejscu albo przelewem do niego. Serwis nie
              pośredniczy w płatności i nie pobiera prowizji.
            </p>
          </div>

          <div className="mt-[18px] border border-[#E2D5CA] rounded-[20px] bg-[#F2E9E2] p-[22px]">
            <div className="text-[15px] font-bold mb-2">{lokal.nazwa}</div>
            <p className="m-0 mb-3 text-[13px] text-[#55485A]">{lokal.miejscowosc}</p>
            <Link
              href={`/f/${lokal.slug}`}
              className="block text-left text-[14px] text-[#8A5405] hover:text-[#241C2B] py-1.5 bg-transparent border-0 cursor-pointer font-semibold"
            >
              Zobacz cały profil lokalu →
            </Link>
            <Link
              href="/imprezy"
              className="block text-left text-[14px] text-[#3E3344] hover:text-[#241C2B] pt-1.5 bg-transparent border-0 cursor-pointer"
            >
              Wszystkie zapowiedzi imprez
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}

interface ZdjeciaImprezyProps {
  zdjecia: readonly string[];
  nazwaLokalu: string;
}

/**
 * Nagłówek strony imprezy ze zdjęciami lokalu.
 *
 * Wcześniej stały tu trzy kolorowe prostokąty wpisane na sztywno, bo ekran
 * powstał z prototypu. Układ zależy od liczby zdjęć: jedno na całą
 * szerokość, dwa obok siebie, trzy jak w prototypie (duże i dwa małe).
 * Bez zdjęć nagłówka nie ma wcale. Pusty beżowy prostokąt na pierwszym
 * ekranie wyglądał jak niewczytana strona.
 */
function ZdjeciaImprezy({ zdjecia, nazwaLokalu }: ZdjeciaImprezyProps) {
  if (zdjecia.length === 0) return null;

  const [pierwsze, drugie, trzecie] = zdjecia;
  const kafel = (adres: string, indeks: number, className: string) => (
    <ZdjecieDoPowiekszenia
      key={adres}
      indeks={indeks}
      etykieta={`Powiększ zdjęcie ${indeks + 1} z ${zdjecia.length}`}
      className={`h-full ${className}`}
    >
      <ZdjecieFirmy adres={adres} nazwaFirmy={nazwaLokalu} className="w-full h-full" />
    </ZdjecieDoPowiekszenia>
  );

  return (
    <PodgladZdjec zdjecia={zdjecia} nazwa={nazwaLokalu}>
      <div
        className={`h-[240px] sm:h-[300px] grid gap-1.5 rounded-[16px] overflow-hidden ${
          zdjecia.length === 1
            ? "grid-cols-1"
            : zdjecia.length === 2
              ? "grid-cols-2"
              : "grid-cols-3"
        }`}
      >
        {pierwsze ? kafel(pierwsze, 0, zdjecia.length >= 3 ? "col-span-2" : "") : null}
        {drugie && !trzecie ? kafel(drugie, 1, "") : null}
        {drugie && trzecie ? (
          <div className="grid grid-rows-2 gap-1.5 min-h-0">
            {kafel(drugie, 1, "min-h-0")}
            {kafel(trzecie, 2, "min-h-0")}
          </div>
        ) : null}
      </div>
    </PodgladZdjec>
  );
}
