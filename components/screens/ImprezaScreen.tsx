"use client";

import Link from "next/link";
import { useState } from "react";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { PodgladZdjec, ZdjecieDoPowiekszenia } from "@/components/PodgladZdjec";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { dataDluga, dzienTygodnia, zlote } from "@/content/format";
import { adresZapytaniaZImprezy } from "@/lib/kontekst-klienta";
import { czesciMenu } from "@/lib/menu-imprezy";
import { wyjscie } from "@/lib/trasy";
import { udzialZdjecia, ukladGalerii, type ZdjecieGalerii } from "@/lib/uklad-galerii";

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
  /** Menu zwykłym tekstem, w układzie z lib/menu-imprezy.ts. */
  menu: string | null;
  dlaDoroslych: boolean;
  /** Zdjęcia lokalu, najwyżej trzy. Pusta lista: nagłówek bez zdjęć. */
  zdjecia: readonly ZdjecieGalerii[];
  przykladowe: boolean;
};

export type LokalImprezy = {
  slug: string;
  nazwa: string;
  miejscowosc: string;
  /** Czy lokal podał stronę. Bez niej nie ma dokąd przechodzić. */
  maStrone: boolean;
  /** Doprecyzowanie położenia, gdy jest znane. Puste przy firmach z bazy. */
  dopisek: string | null;
};

interface ImprezaScreenProps {
  impreza: ImprezaDoPokazania;
  lokal: LokalImprezy;
  /** Slug tej imprezy, pod licznik przejść. */
  slug: string;
}

export function ImprezaScreen({ impreza, lokal, slug }: ImprezaScreenProps) {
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
      {/*
        Menu stoi w kodzie po rezerwacji, bo na telefonie wszystko idzie jedno
        pod drugim i długa lista dań spychałaby cenę i przycisk na sam dół.
        Na szerokim ekranie siatka stawia je pod opisem, obok rezerwacji.
      */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] gap-x-14 items-start pb-16">
        <main className="min-w-0">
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
        <aside className="mb-10 lg:mb-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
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
              href={adresZapytaniaZImprezy(lokal.slug, {
                nazwaImprezy: impreza.nazwa,
                data: impreza.data,
                goscie: ticketCount,
              })}
              className="block text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] p-4 cursor-pointer shadow-sm text-center"
            >
              Zapytaj o miejsca w lokalu
            </Link>

            {/*
             * Przejście na stronę organizatora stoi tu, bo karta imprezy to
             * miejsce o najwyższej intencji w całym serwisie: ktoś czyta
             * o konkretnym wieczorze, z datą i ceną. Pod zapytaniem, nie nad
             * nim, z tego samego powodu co na profilu lokalu.
             */}
            {lokal.maStrone ? (
              <a
                href={wyjscie(lokal.slug, "impreza", slug)}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="block text-center text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] rounded-[12px] px-5 py-3 hover:bg-[#241C2B] hover:text-white transition-colors"
              >
                Rezerwacja u organizatora
              </a>
            ) : null}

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

        <MenuImprezy menu={impreza.menu} />
      </section>
    </div>
  );
}

/**
 * Menu imprezy, część po części. Bez menu nie ma nic, także nagłówka:
 * „brak menu” przy każdej imprezie byłby szumem, a nie informacją.
 *
 * Kolumny gazetowe, a nie siatka: części mają bardzo różną długość i w siatce
 * krótka lista deserów zostawiałaby dziurę obok długiej listy przystawek.
 */
function MenuImprezy({ menu }: { menu: string | null }) {
  const czesci = czesciMenu(menu);
  if (czesci.length === 0) return null;

  return (
    <section aria-labelledby="menu-imprezy" className="min-w-0 lg:col-start-1">
      <h2 id="menu-imprezy" className="m-0 mb-4 font-fraunces font-medium text-[26px]">
        Menu
      </h2>
      <div className="border border-[#E2D5CA] rounded-[20px] bg-white px-6 pt-6 sm:px-8 sm:pt-8 sm:columns-2 gap-10">
        {czesci.map((czesc) => (
          <div key={czesc.nazwa} className="break-inside-avoid pb-7">
            <h3 className="m-0 mb-2 font-fraunces font-medium text-[19px] text-[#8A5405]">
              {czesc.nazwa}
            </h3>
            <ul className="m-0 p-0 list-none">
              {czesc.pozycje.map((pozycja) => (
                <li
                  key={pozycja}
                  className="py-2 border-b border-[#EFE5DD] last:border-b-0 text-[15px] leading-[1.5] text-[#3E3344]"
                >
                  {pozycja}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

interface ZdjeciaImprezyProps {
  zdjecia: readonly ZdjecieGalerii[];
  nazwaLokalu: string;
}

/**
 * Nagłówek strony imprezy: plakat i zdjęcia lokalu.
 *
 * Bez zdjęć nagłówka nie ma wcale. Pusty beżowy prostokąt na pierwszym
 * ekranie wyglądał jak niewczytana strona.
 *
 * POLE MA PROPORCJE ZDJĘCIA, A NIE ODWROTNIE
 *
 * Były tu już dwa podejścia. Sztywny pasek ucinał zdjęcia, a szerokie pole
 * ze zdjęciem w całości zostawiało po bokach beżowe ramki, najgorsze przy
 * pionowym plakacie. Teraz szerokość pola wynika z proporcji zdjęcia
 * (lib/uklad-galerii.ts), więc nie ma czego dopełniać.
 *
 * `h-full` z `object-cover` wyrównuje tylko odstępy między zdjęciami, czyli
 * kilka pikseli. Na telefonie główne stoi na całą szerokość, reszta pod nim.
 */
function ZdjeciaImprezy({ zdjecia, nazwaLokalu }: ZdjeciaImprezyProps) {
  const [pierwsze, ...pozostale] = zdjecia;
  if (!pierwsze) return null;

  const uklad = ukladGalerii(zdjecia);

  return (
    <PodgladZdjec zdjecia={zdjecia.map((z) => z.adres)} nazwa={nazwaLokalu}>
      <div className="flex flex-col sm:flex-row gap-2" style={{ maxWidth: uklad.maksSzerokosc }}>
        <ZdjecieDoPowiekszenia
          indeks={0}
          etykieta={`Powiększ zdjęcie 1 z ${zdjecia.length}`}
          udzial={uklad.udzialGlownego}
          className="sm:basis-0 min-w-0 rounded-[16px] overflow-hidden"
        >
          <ZdjecieFirmy
            adres={pierwsze.adres}
            nazwaFirmy={nazwaLokalu}
            wymiary={pierwsze}
            className="block w-full h-full"
          />
        </ZdjecieDoPowiekszenia>

        {pozostale.length > 0 ? (
          <div
            className={`flex gap-2 min-w-0 sm:basis-0 ${uklad.kolumna ? "sm:flex-col" : ""}`}
            style={{ flexGrow: uklad.udzialReszty }}
          >
            {pozostale.map((zdjecie, i) => (
              <ZdjecieDoPowiekszenia
                key={zdjecie.adres}
                indeks={i + 1}
                etykieta={`Powiększ zdjęcie ${i + 2} z ${zdjecia.length}`}
                udzial={udzialZdjecia(zdjecie)}
                className={`basis-0 min-w-0 rounded-[16px] overflow-hidden ${uklad.kolumna ? "sm:basis-auto sm:grow-0!" : ""}`}
              >
                <ZdjecieFirmy
                  adres={zdjecie.adres}
                  nazwaFirmy={nazwaLokalu}
                  wymiary={zdjecie}
                  className="block w-full h-full"
                />
              </ZdjecieDoPowiekszenia>
            ))}
          </div>
        ) : null}
      </div>
    </PodgladZdjec>
  );
}
