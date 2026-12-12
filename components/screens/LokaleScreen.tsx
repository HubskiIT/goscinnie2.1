"use client";

import { ArrowRight, Bookmark, Check, ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { PasekFiltrowLokali } from "@/components/PasekFiltrowLokali";
import { WyszukiwarkaLokali } from "@/components/WyszukiwarkaLokali";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { ZwijaneFiltry } from "@/components/ZwijaneFiltry";
import { cenaNaKarcie, odmiana, zajawka } from "@/content/format";
import type { Lokal } from "@/content/ogloszenia";
import { nazwaUdogodnienia } from "@/content/udogodnienia";
import { MAKS_KROTKA_LISTA, useKrotkaLista } from "@/hooks/use-krotka-lista";
import { adresDodajZlecenieZKontekstem, adresProfiluZKontekstem } from "@/lib/kontekst-klienta";
import { rejestrujWyszukiwanie } from "@/lib/rejestruj-wyszukiwanie";
import { czySaFiltry, type KryteriaLokali } from "@/lib/wyszukiwanie";

function naKarte(lokal: Lokal) {
  return {
    slug: lokal.slug,
    name: lokal.nazwa,
    city: lokal.miejscowosc.nazwa,
    location:
      lokal.miejscowosc.odlegloscOdCentrumKm === null
        ? `${lokal.miejscowosc.nazwa} · powiat ${lokal.miejscowosc.powiat}`
        : `${lokal.miejscowosc.nazwa} · ${lokal.miejscowosc.odlegloscOdCentrumKm} km od centrum`,
    /*
     * Cena własna, a bez niej cena najbliższej imprezy. Gdy nie ma żadnej,
     * karta nie pokazuje ceny wcale (zasady w `cenaNaKarcie`).
     */
    cena: cenaNaKarcie(lokal),
    zajawka: zajawka(lokal.opis),
    // Slug z adresu zamieniamy na napis dopiero tutaj. W danych i w filtrze
    // chodzi slug, na ekranie nazwa, i to jest jedyne miejsce styku.
    tags: lokal.udogodnienia.map(nazwaUdogodnienia),
    details: lokal.pojemnoscMax === null ? "" : `do ${lokal.pojemnoscMax} osób`,
    isImported: lokal.status === "visitcard",
    przykladowe: lokal.przykladowe,
    zdjecie: lokal.zdjecie ?? null,
  };
}

type Karta = ReturnType<typeof naKarte>;

interface LokaleScreenProps {
  lokale: readonly Lokal[];
  /**
   * Ile obiektów pasuje do wyszukiwania, łącznie z tymi spoza bieżącej
   * strony. Lista dostaje tylko pierwszą porcję, licznik pokazuje całość.
   */
  wszystkich: number;
  /** Adres kolejnej porcji albo `null`, gdy pokazujemy już wszystko. */
  adresWiecej: string | null;
  kryteria: KryteriaLokali;
  /** Promień automatycznie poszerzony, gdy w pierwotnym zasięgu było 0 obiektów. */
  poszerzonyPromienKm?: number | null;
  /**
   * Obiekty, które pasują do reszty kryteriów, a o zaznaczonych udogodnieniach
   * nic nie wiadomo, bo firma nie wypełniła szczegółów. Idą pod wyniki,
   * z adnotacją, zamiast znikać.
   */
  bezDanych?: readonly Lokal[];
  /** Ile obiektów ma dane udogodnienie, pod liczbę przy pigułce filtru. */
  liczniki?: Record<string, number>;
  /**
   * Nazwa wyszukiwanej miejscowości albo `null`, gdy nikt jej nie podał.
   *
   * Przychodzi gotowa z serwera, bo rejestr TERYT siedzi w spakowanym pliku,
   * którego nie wysyłamy do przeglądarki, a ten ekran jest kliencki.
   */
  okolica: string | null;
}

export function LokaleScreen({
  lokale,
  wszystkich,
  adresWiecej,
  kryteria,
  poszerzonyPromienKm = null,
  bezDanych = [],
  liczniki = {},
  okolica,
}: LokaleScreenProps) {
  const {
    lista: shortlist,
    pelna: shortlistPelna,
    czyNaLiscie,
    przelacz: toggleShortlist,
    uzupelnijDane,
    usun: usunZKrotkiejListy,
    wyczysc: wyczyscKrotkaListe,
  } = useKrotkaLista();
  const ileFiltrow =
    [
      kryteria.okazja ?? null,
      kryteria.rodzaj,
      kryteria.miejscowosc,
      kryteria.goscie,
      kryteria.cenaDoZl ?? null,
      kryteria.termin,
    ].filter((w) => w !== null).length +
    kryteria.udogodnienia.length +
    kryteria.cechySal.length;
  const adresZleceniaZKontekstem = adresDodajZlecenieZKontekstem({
    miejscowosc: kryteria.miejscowosc,
    goscie: kryteria.goscie,
    termin: kryteria.termin,
  });
  const parametryKrotkiejListy = new URLSearchParams();
  if (kryteria.termin) parametryKrotkiejListy.set("termin", kryteria.termin);
  if (kryteria.goscie !== null) parametryKrotkiejListy.set("goscie", String(kryteria.goscie));
  const adresKrotkiejListy = parametryKrotkiejListy.toString()
    ? `/krotka-lista?${parametryKrotkiejListy.toString()}`
    : "/krotka-lista";

  const venues = useMemo(() => lokale.map(naKarte), [lokale]);
  const kartyBezDanych = useMemo(() => bezDanych.map(naKarte), [bezDanych]);

  useEffect(() => {
    uzupelnijDane(
      [...venues, ...kartyBezDanych].map((v) => ({
        slug: v.slug,
        nazwa: v.name,
        zdjecie: v.zdjecie,
        lokalizacja: v.city,
        cena: v.cena?.glowna ?? null,
      })),
    );
  }, [uzupelnijDane, venues, kartyBezDanych]);

  const ostatnieZapytanie = useRef("");
  useEffect(() => {
    if (!czySaFiltry(kryteria)) return;
    const fraza = [...kryteria.udogodnienia, ...kryteria.cechySal].join(", ").trim().slice(0, 80);
    const kategoria = (kryteria.rodzaj ?? "").trim().toLowerCase();
    const okazja = (kryteria.okazja ?? "").trim().toLowerCase();
    const miejscowosc = (okolica ?? kryteria.miejscowosc ?? "").trim().toLowerCase();
    if (!fraza && !kategoria && !okazja && !miejscowosc) return;

    const dane = {
      sekcja: "lokale" as const,
      fraza,
      kategoria,
      okazja,
      miejscowosc,
      maWyniki: wszystkich > 0,
    };
    const klucz = JSON.stringify(dane);
    if (ostatnieZapytanie.current === klucz) return;
    ostatnieZapytanie.current = klucz;
    rejestrujWyszukiwanie(dane);
  }, [kryteria, okolica, wszystkich]);

  const kartaLokalu = (venue: Karta) => {
    const isShortlisted = czyNaLiscie(venue.slug);
    const adresProfilu = adresProfiluZKontekstem(venue.slug, {
      termin: kryteria.termin,
      goscie: kryteria.goscie,
    });
    return (
      <article
        key={venue.slug}
        className="border border-[#E2D5CA] rounded-[18px] bg-white flex flex-col sm:flex-row overflow-hidden shadow-2xs hover:shadow-sm transition-shadow"
      >
        <ZdjecieFirmy
          adres={venue.zdjecie}
          nazwaFirmy={venue.name}
          className="w-full sm:w-[272px] h-[190px] sm:h-auto sm:min-h-[220px] shrink-0"
        />

        {/*
          `@container`, bo o układzie decyduje szerokość tej kolumny,
          a nie ekranu. Na telefonie i przy wąskiej kolumnie obok
          krótkiej listy cena stała obok nazwy i nie mieściła się:
          „Cena niepodana” wystawała poza kartę, a nazwa łamała się
          na trzy, cztery linie. Teraz cena idzie pod nazwę, a obok
          niej staje dopiero, gdy kolumna ma na to miejsce.
        */}
        <div className="@container grow min-w-0 p-6 flex flex-col">
          <div className="flex flex-col @md:flex-row @md:items-start @md:justify-between gap-2 @md:gap-5">
            <div className="min-w-0">
              <h3 className="m-0 mb-1.5 font-fraunces font-medium text-[23px]">
                <Link
                  href={adresProfilu}
                  className="text-[#241C2B] hover:text-[#8A5405] text-left bg-transparent border-0 cursor-pointer p-0 font-inherit"
                >
                  {venue.name}
                </Link>
              </h3>
              <p className="m-0 mb-2 text-[14px] text-[#6A5C70]">{venue.location}</p>
              {venue.przykladowe ? <EtykietaPrzykladu /> : null}
            </div>
            {venue.cena ? (
              <div className="@md:text-right @md:shrink-0 @md:max-w-[45%]">
                <div className="font-fraunces text-[20px] @md:text-[22px] font-medium leading-tight">
                  {venue.cena.glowna}
                </div>
                {venue.cena.dopisek ? (
                  <div className="text-[13px] text-[#6A5C70] mt-0.5">{venue.cena.dopisek}</div>
                ) : null}
              </div>
            ) : null}
          </div>

          {venue.zajawka ? (
            <p className="m-0 mt-1 text-[15px] leading-[1.6] text-[#3E3344] line-clamp-3">
              {venue.zajawka}
            </p>
          ) : null}

          <div className="flex gap-2 flex-wrap my-3.5">
            {venue.tags.map((t) => (
              <span
                key={t}
                className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5"
              >
                {t}
              </span>
            ))}
          </div>

          <div className="mt-auto pt-3 flex flex-wrap items-center gap-3.5 border-t border-[#EFE5DD]">
            {venue.isImported ? (
              <Link
                href={adresProfilu}
                className="text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[10px] px-5 py-2.5 hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent"
              >
                Zobacz wpis / Przejmij profil
              </Link>
            ) : (
              <Link
                href={adresProfilu}
                className="text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[10px] px-5 py-2.5 hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent"
              >
                Zapytaj o ofertę
              </Link>
            )}
            <button
              type="button"
              onClick={() =>
                toggleShortlist({
                  slug: venue.slug,
                  nazwa: venue.name,
                  zdjecie: venue.zdjecie,
                  lokalizacja: venue.city,
                  cena: venue.cena?.glowna ?? null,
                })
              }
              disabled={!isShortlisted && shortlistPelna}
              className={`inline-flex items-center gap-1.5 text-[14px] rounded-[10px] px-3.5 py-2 border cursor-pointer transition-colors disabled:opacity-50 ${
                isShortlisted
                  ? "bg-[#E7EDE7] text-[#3F5142] font-semibold border-[#5E7360]/40"
                  : "bg-[#FBF7F4] text-[#3E3344] border-[#E2D5CA] hover:border-[#241C2B] hover:text-[#241C2B]"
              }`}
            >
              {isShortlisted ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Na krótkiej liście</span>
                </>
              ) : shortlistPelna ? (
                <span>Lista pełna ({MAKS_KROTKA_LISTA})</span>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 shrink-0 text-[#6A5C70]" aria-hidden="true" />
                  <span>Dodaj do krótkiej listy</span>
                </>
              )}
            </button>
            <span className="ml-auto text-[13px] text-[#6A5C70]">{venue.details}</span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* Breadcrumbs & Title */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-6 sm:pt-10">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link
            href="/"
            className="text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
          >
            Gościnnie
          </Link>{" "}
          &nbsp;›&nbsp; Sale i lokale
          {okolica === null ? null : <>&nbsp;›&nbsp; {okolica} i okolice</>}
        </p>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-1 sm:gap-6 md:gap-10">
          <div>
            <h1 className="m-0 font-fraunces font-normal text-[30px] sm:text-[44px] md:text-[48px] tracking-tight">
              {okolica === null ? "Sale i lokale" : `Sale i lokale: ${okolica}`}
            </h1>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[24px] sm:text-[34px] font-medium">
              {wszystkich} {odmiana(wszystkich, "obiekt", "obiekty", "obiektów")}
            </div>
            {/*
             * Promień pokazujemy tylko wtedy, gdy jest od czego go liczyć.
             * Wcześniej stało tu „w promieniu 30 km” niezależnie od wszystkiego,
             * także przy pustym polu miejscowości i przy ustawionym suwaku 10 km.
             */}
            {okolica === null ? null : (
              <div className="text-[14px] text-[#6A5C70]">
                {poszerzonyPromienKm !== null
                  ? `w promieniu ${poszerzonyPromienKm} km (poszerzono automatycznie)`
                  : kryteria.promienKm === 0
                    ? "tylko ta miejscowość"
                    : `w promieniu ${kryteria.promienKm} km`}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-4 sm:pt-6">
        <ZwijaneFiltry ileWlaczonych={ileFiltrow}>
          <WyszukiwarkaLokali kryteria={kryteria} />
          <PasekFiltrowLokali kryteria={kryteria} liczniki={liczniki} />
        </ZwijaneFiltry>
      </section>

      {/* Main Listing + Aside */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-5 sm:pt-[34px] pb-16 flex flex-col lg:flex-row gap-[34px] items-start">
        <div className="grow w-full flex flex-col gap-[18px]">
          {poszerzonyPromienKm !== null && okolica !== null ? (
            <div className="rounded-[14px] border border-[#E2D5CA] bg-[#FEF4E4] px-5 py-3.5 text-[14px] leading-[1.6] text-[#3E3344]">
              W samym wybranym zasięgu wokół <strong>{okolica}</strong> nie mamy jeszcze obiektów.
              Automatycznie poszerzyliśmy wyszukiwanie do <strong>{poszerzonyPromienKm} km</strong>,
              żeby pokazać najbliższe dostępne miejsca.
            </div>
          ) : null}

          {/*
            Stan pusty należy się tylko wtedy, gdy nie ma czego pokazać w ogóle.
            Przy pustej liście dopasowanych, a niepustej liście „nie wiadomo”,
            komunikat „nie znaleźliśmy obiektów” stałby nad kilkunastoma
            obiektami i zaprzeczał temu, co widać niżej.
          */}
          {venues.length === 0 && kartyBezDanych.length === 0 ? (
            <div className="m-0 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] leading-[1.7] text-[#6A5C70]">
              <p className="m-0 mb-2 text-[17px] font-semibold text-[#241C2B]">
                {czySaFiltry(kryteria)
                  ? "Nie znaleźliśmy obiektów dla tych filtrów, ale możemy zebrać oferty za Ciebie."
                  : "Katalog w tej okolicy właśnie rośnie."}
              </p>
              <p className="m-0 mb-5">
                Opisz uroczystość w minutę, a wolne lokale i usługodawcy z okolicy wyślą Ci
                bezpośrednie wyceny. Bez prowizji i bez zobowiązań.{" "}
                <Link href="/lokale" className="font-semibold text-[#8A5405] underline">
                  {czySaFiltry(kryteria) ? "Wyczyść filtry" : "Odśwież listę"}
                </Link>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={adresZleceniaZKontekstem}
                  className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
                >
                  Wystaw bezpłatne zlecenie
                </Link>
                <Link
                  href="/rejestracja-firmy"
                  className="inline-block text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[12px] px-5 py-3"
                >
                  Prowadzisz lokal? Dodaj za 0 zł
                </Link>
              </div>
            </div>
          ) : null}

          {venues.map(kartaLokalu)}

          {adresWiecej ? (
            <div className="flex flex-col items-center gap-2 py-2">
              <Link
                href={adresWiecej}
                scroll={false}
                className="inline-block text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[12px] px-7 py-3"
              >
                Pokaż więcej obiektów
              </Link>
              <span className="text-[13px] text-[#6A5C70]">
                Widzisz {venues.length} z {wszystkich}
              </span>
            </div>
          ) : null}

          {kartyBezDanych.length > 0 ? (
            <section className="mt-4 border-t border-[#E2D5CA] pt-6 flex flex-col gap-[18px]">
              <div>
                <h2 className="m-0 mb-1.5 font-fraunces font-medium text-[22px]">
                  {kartyBezDanych.length}{" "}
                  {odmiana(kartyBezDanych.length, "obiekt", "obiekty", "obiektów")} bez tej
                  informacji
                </h2>
                <p className="m-0 text-[15px] leading-[1.6] text-[#3E3344] max-w-[70ch]">
                  Te miejsca pasują do reszty Twoich kryteriów, ale nie podały jeszcze, czy mają{" "}
                  {kryteria.udogodnienia.map(nazwaUdogodnienia).join(", ").toLowerCase()}. To nie
                  znaczy, że nie mają. Zapytaj bezpośrednio, odpowiedź przyjdzie od lokalu.
                </p>
              </div>
              {kartyBezDanych.map(kartaLokalu)}
            </section>
          ) : null}

          <div className="border border-dashed border-[#D9CCC2] rounded-[16px] p-[26px] text-center bg-[#FBF7F4]">
            <p className="m-0 mb-3.5 text-[15px] text-[#3E3344]">
              Nie widzisz tego, czego szukasz? Opisz swoją uroczystość, a firmy zgłoszą się same.
            </p>
            <Link
              href={adresZleceniaZKontekstem}
              className="inline-block text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] rounded-[10px] px-6 py-3"
            >
              Dodaj zlecenie
            </Link>
          </div>
        </div>

        {/* Aside: koszyk krótkiej listy */}
        <aside className="w-full lg:w-[390px] xl:w-[410px] shrink-0 lg:sticky lg:top-6">
          <div className="border border-[#E2D5CA] rounded-[20px] bg-white shadow-xs overflow-hidden">
            <div className="bg-[#F2E9E2] px-5 py-4 border-b border-[#E2D5CA] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bookmark className="w-4 h-4 text-[#8A5405] shrink-0" aria-hidden="true" />
                <h2 className="m-0 font-fraunces font-medium text-[19px] text-[#241C2B]">
                  Krótka lista
                </h2>
                <span className="inline-flex items-center justify-center rounded-full bg-[#241C2B] text-white text-[12px] font-bold px-2.5 py-0.5">
                  {shortlist.length} / {MAKS_KROTKA_LISTA}
                </span>
              </div>
              {shortlist.length > 0 && (
                <button
                  type="button"
                  onClick={wyczyscKrotkaListe}
                  className="text-[12.5px] font-semibold text-[#6A5C70] hover:text-[#241C2B] underline bg-transparent border-0 cursor-pointer p-0"
                >
                  Wyczyść
                </button>
              )}
            </div>

            {shortlist.length === 0 ? (
              <div className="p-5">
                <p className="m-0 text-[14px] leading-[1.6] text-[#6A5C70]">
                  Odkładaj interesujące Cię miejsca jak do koszyka (do {MAKS_KROTKA_LISTA} naraz) i
                  wyślij im wszystkim jedno wspólne zapytanie. Dopiero wybrane obiekty zobaczą Twój
                  kontakt.
                </p>
              </div>
            ) : (
              <>
                <ul className="m-0 p-2 list-none max-h-[380px] overflow-y-auto divide-y divide-[#EFE5DD]">
                  {shortlist.map((pozycja) => (
                    <li
                      key={pozycja.slug}
                      className="flex items-center gap-3 p-2.5 rounded-[12px] hover:bg-[#FBF7F4] transition-colors"
                    >
                      <Link
                        href={`/f/${pozycja.slug}`}
                        className="shrink-0 block rounded-[10px] overflow-hidden border border-[#E2D5CA]"
                        title={`Zobacz profil: ${pozycja.nazwa}`}
                      >
                        <ZdjecieFirmy
                          adres={pozycja.zdjecie ?? null}
                          nazwaFirmy={pozycja.nazwa}
                          className="w-14 h-14"
                        />
                      </Link>

                      <div className="min-w-0 grow">
                        <Link
                          href={`/f/${pozycja.slug}`}
                          className="group inline-flex items-center gap-1 max-w-full text-[14px] font-semibold text-[#241C2B] hover:text-[#8A5405] transition-colors"
                        >
                          <span className="truncate">{pozycja.nazwa}</span>
                          <ExternalLink
                            className="w-3 h-3 shrink-0 opacity-0 group-hover:opacity-75 text-[#8A5405] transition-opacity"
                            aria-hidden="true"
                          />
                        </Link>
                        <div className="text-[12px] text-[#6A5C70] truncate mt-0.5">
                          {[pozycja.lokalizacja, pozycja.cena].filter(Boolean).join(" · ") ||
                            "Zobacz szczegóły na profilu"}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => usunZKrotkiejListy(pozycja.slug)}
                        aria-label={`Usuń ${pozycja.nazwa} z krótkiej listy`}
                        title="Usuń z krótkiej listy"
                        className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[#6A5C70] hover:text-[#241C2B] hover:bg-[#F2E9E2] bg-transparent border-0 cursor-pointer transition-colors"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="p-4 bg-[#FBF7F4] border-t border-[#E2D5CA] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-[12px] text-[#6A5C70]">
                    <span>
                      Wybrano {shortlist.length} z {MAKS_KROTKA_LISTA} miejsc
                    </span>
                    {shortlistPelna && (
                      <span className="font-semibold text-[#8A5405]">Osiągnięto limit 10</span>
                    )}
                  </div>
                  <Link
                    href={adresKrotkiejListy}
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] text-[#241C2B] text-[14.5px] font-bold transition-colors shadow-xs"
                  >
                    <span>Zapytaj wszystkie naraz ({shortlist.length})</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </div>
        </aside>
      </section>

      {/* Direct Order CTA */}
      <section className="shrink-0 mx-6 sm:mx-12 md:mx-[130px] mt-11 border border-[#E2D5CA] rounded-[20px] bg-white p-8 md:p-10 flex flex-col md:flex-row items-center gap-6 md:gap-10 shadow-sm">
        <div className="grow">
          <h2 className="m-0 mb-2.5 font-fraunces font-medium text-[27px]">
            Nie chcesz przeglądać osiemnastu profili?
          </h2>
          <p className="m-0 text-[16px] leading-[1.65] text-[#3E3344] max-w-[70ch]">
            Opisz raz, czego szukasz. Zlecenie trafia do sal, które mają wolny termin i mieszczą
            Twoją liczbę gości. Odpowiedzi dostajesz na skrzynkę, bez podawania numeru telefonu.
          </p>
        </div>
        <Link
          href={adresZleceniaZKontekstem}
          className="shrink-0 text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-4 cursor-pointer"
        >
          Wystaw zlecenie
        </Link>
      </section>
    </div>
  );
}
