"use client";

import Link from "next/link";
import { PasekFiltrow } from "@/components/PasekFiltrow";
import { dataDluga, zlote } from "@/content/format";
import { type KryteriaZlecen, PARAMETRY_ZLECEN } from "@/lib/filtry";
import type { ZlecenieDoPokazania } from "@/lib/zlecenia-widok";

interface ZleceniaScreenProps {
  /**
   * Zlecenia już przycięte do zakresu widza przez `zlecenieDoPokazania`.
   * Ekran nie dostaje pól, których ten człowiek nie ma prawa zobaczyć,
   * więc nie ma tu czego ukrywać ani czym przełączać.
   */
  zlecenia: readonly ZlecenieDoPokazania[];
  kryteria: KryteriaZlecen;
  /** Czy rysować ścieżkę składania oferty. Rozstrzyga o tym strona, nie ekran. */
  pelnyZakres: boolean;
}

export function ZleceniaScreen({ zlecenia, kryteria, pelnyZakres }: ZleceniaScreenProps) {
  const sąFiltry =
    kryteria.okazja !== null ||
    kryteria.powiat !== null ||
    kryteria.od !== null ||
    kryteria.do !== null;

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* Title */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-10">
          <div>
            <h1 className="m-0 mb-3 font-fraunces font-normal text-[36px] sm:text-[44px] md:text-[48px] tracking-tight">
              Giełda zleceń
            </h1>
            <p className="m-0 text-[17px] leading-[1.6] text-[#3E3344] max-w-[70ch]">
              Klient opisuje raz, czego szuka. Firmy odpowiadają ceną. Zlecenia są anonimowe do
              momentu, w którym klient sam doda ofertę do krótkiej listy.
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[34px] font-medium">
              {zlecenia.length} {zlecenia.length === 1 ? "otwarte" : "otwartych"}
            </div>
            <div className="text-[14px] text-[#6A5C70]">
              {kryteria.okazja === null && kryteria.powiat === null
                ? "na giełdzie"
                : "pasujących do filtrów"}
            </div>
          </div>
        </div>
      </section>

      {/* Filtry: stan w adresie, filtrowanie po stronie serwera */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-7">
        <PasekFiltrow
          adres="/zlecenia"
          pola={[
            {
              nazwa: PARAMETRY_ZLECEN.okazja,
              etykieta: "Okazja",
              rodzaj: "okazja",
              wartosc: kryteria.okazja ?? "",
            },
            {
              nazwa: PARAMETRY_ZLECEN.powiat,
              etykieta: "Powiat",
              rodzaj: "tekst",
              wartosc: kryteria.powiat ?? "",
              podpowiedz: "np. wrocławski",
            },
            {
              nazwa: PARAMETRY_ZLECEN.od,
              etykieta: "Termin od",
              rodzaj: "data",
              wartosc: kryteria.od ?? "",
            },
            {
              nazwa: PARAMETRY_ZLECEN.do,
              etykieta: "Termin do",
              rodzaj: "data",
              wartosc: kryteria.do ?? "",
            },
          ]}
        />
      </section>

      {/* Listing and Aside */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-7 flex flex-col lg:flex-row gap-[34px] items-start pb-16">
        <div className="grow w-full flex flex-col gap-[18px]">
          {zlecenia.length === 0 ? (
            <div className="m-0 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] leading-[1.7] text-[#6A5C70]">
              <p className="m-0 mb-4">
                {sąFiltry
                  ? "Żadne zlecenie nie pasuje do tych filtrów."
                  : "Nie ma jeszcze żadnego zlecenia na giełdzie."}{" "}
                <Link href="/zlecenia" className="font-semibold text-[#8A5405] underline">
                  {sąFiltry ? "Wyczyść filtry" : "Odśwież listę"}
                </Link>
              </p>
              <Link
                href="/dodaj-zlecenie"
                className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
              >
                Wystaw pierwsze zlecenie
              </Link>
            </div>
          ) : (
            zlecenia.map((zlecenie) => (
              <article
                key={zlecenie.id}
                className="border border-[#E2D5CA] rounded-[18px] bg-white p-6 sm:p-7 shadow-xs"
              >
                <div className="flex items-start justify-between gap-5 mb-5">
                  <h3 className="m-0 font-fraunces font-medium text-[23px]">
                    <Link
                      href={`/zlecenia/${zlecenie.id}`}
                      className="text-[#241C2B] hover:text-[#8A5405]"
                    >
                      {zlecenie.okazja}, {zlecenie.liczbaGosci} osób, powiat {zlecenie.powiat}
                    </Link>
                  </h3>
                  <Link
                    href={`/zlecenia/${zlecenie.id}`}
                    className="shrink-0 text-[13px] font-semibold text-[#8A5405] underline"
                  >
                    Szczegóły →
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-4 border-y border-[#EFE5DD] mb-5">
                  <div>
                    <div className="text-[12px] text-[#6A5C70] mb-1">Okazja</div>
                    <div className="text-[15px] font-semibold">{zlecenie.okazja}</div>
                  </div>
                  <div>
                    <div className="text-[12px] text-[#6A5C70] mb-1">Data wydarzenia</div>
                    <div className="text-[15px] font-semibold">{dataDluga(zlecenie.data)}</div>
                  </div>
                  <div>
                    <div className="text-[12px] text-[#6A5C70] mb-1">Liczba osób</div>
                    <div className="text-[15px] font-semibold">{zlecenie.liczbaGosci}</div>
                  </div>
                  <div>
                    <div className="text-[12px] text-[#6A5C70] mb-1">Lokalizacja</div>
                    <div className="text-[15px] font-semibold">powiat {zlecenie.powiat}</div>
                  </div>
                  <div>
                    <div className="text-[12px] text-[#6A5C70] mb-1">Budżet klienta</div>
                    {zlecenie.budzet.rodzaj === "jawny" ? (
                      <div className="text-[15px] font-bold text-[#3F5142]">
                        {zlecenie.budzet.grosze === null
                          ? "nie podano"
                          : zlote(zlecenie.budzet.grosze)}
                      </div>
                    ) : (
                      <div className="text-[13px] text-[#8B7F91] font-semibold italic">
                        w abonamencie
                      </div>
                    )}
                  </div>
                </div>

                {zlecenie.opis.rodzaj === "caly" && (
                  <p className="m-0 mb-5 text-[16px] leading-[1.7] text-[#3E3344] max-w-[78ch]">
                    {zlecenie.opis.tekst}
                  </p>
                )}

                {zlecenie.opis.rodzaj === "zajawka" && (
                  <div className="relative mb-5">
                    <p className="m-0 text-[16px] leading-[1.7] text-[#3E3344] max-w-[78ch] select-none">
                      {zlecenie.opis.tekst}
                      {zlecenie.opis.tekst.length < zlecenie.opis.znakowWCalosci && "..."}
                    </p>
                    <div className="absolute inset-x-0 -bottom-1 h-10 bg-gradient-to-b from-transparent to-white" />
                  </div>
                )}

                {zlecenie.opis.rodzaj === "brak" && (
                  <p className="m-0 mb-5 text-[15px] leading-[1.7] text-[#6A5C70] max-w-[78ch]">
                    Opis wydarzenia widzą firmy z katalogu. Zlecenia są anonimowe, więc klient
                    opisuje je raz, a nie każdemu z osobna.
                  </p>
                )}

                {pelnyZakres ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      href={`/zlecenia/${zlecenie.id}`}
                      className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-7 py-3.5 cursor-pointer shadow-xs"
                    >
                      Zobacz i złóż ofertę
                    </Link>
                    <span className="text-[13px] text-[#6A5C70]">
                      Jedna oferta na zlecenie. Konkurencja nie widzi Twojej ceny.
                    </span>
                  </div>
                ) : (
                  <div className="border border-[#E2D5CA] rounded-[14px] bg-[#F2E9E2] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-[15px] font-bold text-[#241C2B] mb-1">
                        {zlecenie.opis.rodzaj === "zajawka"
                          ? "Widzisz początek opisu wydarzenia"
                          : "Pełny opis i budżet w abonamencie"}
                      </div>
                      <div className="text-[13px] text-[#55485A]">
                        Pełny opis, budżet i składanie ofert są dla firm z abonamentem.
                      </div>
                    </div>
                    <Link
                      href="/dla-firm"
                      className="shrink-0 text-[14px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[10px] px-5 py-2.5 border-0 cursor-pointer shadow-2xs"
                    >
                      Dodaj firmę bezpłatnie
                    </Link>
                  </div>
                )}
              </article>
            ))
          )}
        </div>

        {/* Aside: Information for Vendors */}
        <aside className="w-full lg:w-[360px] shrink-0 sticky top-6 space-y-5">
          <div className="border border-[#E2D5CA] rounded-[18px] bg-white p-6 shadow-xs">
            <h3 className="font-fraunces text-[20px] font-medium mb-3">Zasady anonimowej giełdy</h3>
            <ul className="text-[14px] text-[#3E3344] leading-[1.6] space-y-2.5 pl-4 m-0 mb-5">
              <li>Klient opisuje wydarzenie raz, bez dzwonienia po 20 numerach.</li>
              <li>Firmy nie widzą wzajemnie swoich cen ani liczby zgłoszeń.</li>
              <li>Limit 10 ofert na jedno zlecenie — zyskują najszybsi.</li>
              <li>Dane kontaktowe klienta odblokowują się, gdy doda Cię do krótkiej listy.</li>
            </ul>
            <div className="border-t border-[#EFE5DD] pt-4">
              <div className="text-[13px] font-bold text-[#6A5C70] mb-1 uppercase tracking-wider">
                Czas powiadomień według planu:
              </div>
              <div className="text-[13px] text-[#3E3344] space-y-1">
                <div>
                  Wyróżniony: <strong>natychmiast (0 min)</strong>
                </div>
                <div>
                  Pełny: <strong>po 15 minutach</strong>
                </div>
                <div>
                  Start: <strong>po 60 minutach</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="border border-[#E2D5CA] rounded-[18px] bg-[#FAF6F2] p-6 shadow-2xs">
            <h4 className="font-fraunces text-[18px] font-medium mb-2">Sam szukasz wykonawcy?</h4>
            <p className="text-[14px] text-[#55485A] leading-[1.5] mb-4">
              Jako właściciel lokalu możesz potrzebować DJ-a, fotografa lub dekoratora na własne
              wydarzenie.
            </p>
            <Link
              href="/dodaj-zlecenie"
              className="w-full text-center text-[14px] font-bold text-[#241C2B] bg-white border border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[10px] py-2.5 cursor-pointer"
            >
              Wystaw zlecenie bezpłatnie →
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}
