"use client";

import Link from "next/link";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { WyszukiwarkaLokali } from "@/components/WyszukiwarkaLokali";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { cenaNaKarcie, odmiana, zajawka } from "@/content/format";
import type { Lokal } from "@/content/ogloszenia";
import { nazwaUdogodnienia, UDOGODNIENIA } from "@/content/udogodnienia";
import { CECHY_SAL, nazwaCechySali, OKAZJE_KONFERENCYJNE } from "@/content/wyposazenie-sal";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";
import { adresDodajZlecenieZKontekstem, adresProfiluZKontekstem } from "@/lib/kontekst-klienta";
import {
  adresZPrzelaczonaCechaSali,
  adresZPrzelaczonym,
  czySaFiltry,
  type KryteriaLokali,
} from "@/lib/wyszukiwanie";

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
  const { lista: shortlist, czyNaLiscie, przelacz: toggleShortlist } = useKrotkaLista();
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

  const naKarte = (lokal: Lokal) => ({
    slug: lokal.slug,
    name: lokal.nazwa,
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
  });

  type Karta = ReturnType<typeof naKarte>;

  const venues = lokale.map(naKarte);
  const kartyBezDanych = bezDanych.map(naKarte);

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
              onClick={() => toggleShortlist({ slug: venue.slug, nazwa: venue.name })}
              className={`text-[15px] bg-transparent border-0 border-b pb-0.5 cursor-pointer transition-colors ${
                isShortlisted
                  ? "text-[#3F5142] font-semibold border-[#3F5142]"
                  : "text-[#3E3344] border-[#D9CCC2] hover:text-[#241C2B]"
              }`}
            >
              {isShortlisted ? "✓ Na krótkiej liście" : "Dodaj do krótkiej listy"}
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
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-10">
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

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-10">
          <div>
            <h1 className="m-0 mb-3 font-fraunces font-normal text-[36px] sm:text-[44px] md:text-[48px] tracking-tight">
              {okolica === null ? "Sale i lokale" : `Sale i lokale: ${okolica}`}
            </h1>
            <p className="m-0 text-[17px] leading-[1.6] text-[#3E3344] max-w-[62ch]">
              Obiekty, które przyjmują wesela, komunie, chrzciny, osiemnastki, przyjęcia firmowe i
              stypy. Każdy wpis prowadzi właściciel, ceny są podane od, bez prowizji dla serwisu.
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[34px] font-medium">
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
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-[30px]">
        <WyszukiwarkaLokali kryteria={kryteria} />

        {/*
          Pigułki filtrów.

          Pokazujemy tylko te, które mają pokrycie w danych: pigułka z zerem
          obiecuje zawężenie, po którym zostaje pusta strona, a pigułka
          zaznaczona zostaje widoczna zawsze, bo inaczej nie dałoby się jej
          odkliknąć. Liczba przy nazwie mówi, ile obiektów przetrwa kliknięcie,
          zanim ktokolwiek je wykona.
        */}
        <div className="mt-[18px] flex items-center gap-2.5 flex-wrap">
          {UDOGODNIENIA.filter(
            (u) => (liczniki[u.slug] ?? 0) > 0 || kryteria.udogodnienia.includes(u.slug),
          ).map((u) => {
            const zaznaczone = kryteria.udogodnienia.includes(u.slug);
            const ile = liczniki[u.slug] ?? 0;
            return (
              <Link
                key={u.slug}
                href={adresZPrzelaczonym(kryteria, u.slug)}
                aria-pressed={zaznaczone}
                className={`text-[14px] rounded-full px-4 py-2 cursor-pointer transition-all ${
                  zaznaczone
                    ? "font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] shadow-sm"
                    : "text-[#3E3344] bg-white border border-[#D9CCC2] hover:border-[#241C2B]"
                }`}
              >
                {u.nazwa}
                <span className="ml-1.5 text-[13px] text-[#6A5C70]">{ile}</span>
              </Link>
            );
          })}
        </div>

        {/*
          Filtry sal pokazują się dopiero przy okazji konferencyjnej.

          To są pytania organizatora konferencji: rzutnik, wi-fi, zaciemnienie,
          światło dzienne. Para szukająca sali weselnej nie pyta o flipchart,
          więc stały w pasku zawsze rozpraszałyby wszystkich pozostałych.
          Zaznaczona cecha zostaje widoczna także po zmianie okazji, bo
          inaczej nie dałoby się jej odkliknąć.
        */}
        {kryteria.okazja !== null && OKAZJE_KONFERENCYJNE.includes(kryteria.okazja) ? (
          <div className="mt-3 flex items-center gap-2.5 flex-wrap">
            <span className="text-[13px] text-[#6A5C70]">Sala:</span>
            {CECHY_SAL.map((cecha) => {
              const zaznaczone = kryteria.cechySal.includes(cecha.slug);
              return (
                <Link
                  key={cecha.slug}
                  href={adresZPrzelaczonaCechaSali(kryteria, cecha.slug)}
                  aria-pressed={zaznaczone}
                  className={`text-[14px] rounded-full px-4 py-2 cursor-pointer transition-all ${
                    zaznaczone
                      ? "font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] shadow-sm"
                      : "text-[#3E3344] bg-white border border-[#D9CCC2] hover:border-[#241C2B]"
                  }`}
                >
                  {cecha.nazwa}
                </Link>
              );
            })}
          </div>
        ) : kryteria.cechySal.length > 0 ? (
          <div className="mt-3 flex items-center gap-2.5 flex-wrap">
            <span className="text-[13px] text-[#6A5C70]">Sala:</span>
            {kryteria.cechySal.map((slug) => (
              <Link
                key={slug}
                href={adresZPrzelaczonaCechaSali(kryteria, slug)}
                aria-pressed="true"
                className="text-[14px] rounded-full px-4 py-2 cursor-pointer font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] shadow-sm"
              >
                {nazwaCechySali(slug)}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {/* Main Listing + Aside */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-[34px] pb-16 flex flex-col lg:flex-row gap-[34px] items-start">
        <div className="grow w-full flex flex-col gap-[18px]">
          {poszerzonyPromienKm !== null && okolica !== null ? (
            <div className="rounded-[14px] border border-[#E2D5CA] bg-[#FEF4E4] px-5 py-3.5 text-[14px] leading-[1.6] text-[#3E3344]">
              W samym wybranym zasięgu wokół <strong>{okolica}</strong> nie mamy jeszcze obiektów —
              automatycznie poszerzyliśmy wyszukiwanie do <strong>{poszerzonyPromienKm} km</strong>,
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
                  ? "Nie znaleźliśmy obiektów dla tych filtrów — możemy zebrać oferty za Ciebie."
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

        {/* Aside: krótka lista */}
        <aside className="w-full lg:w-[422px] shrink-0 lg:sticky lg:top-6">
          {/* Shortlist widget */}
          <div className="mt-[18px] border border-[#E2D5CA] rounded-[18px] bg-[#F2E9E2] p-[22px]">
            <div className="text-[16px] font-bold mb-2">Krótka lista ({shortlist.length})</div>
            <p className="m-0 mb-3.5 text-[14px] leading-[1.65] text-[#55485A]">
              Odkładaj obiekty na boku i wyślij jedno zapytanie do wszystkich naraz. Dopiero wtedy
              firma widzi Twoje dane kontaktowe.
            </p>
            <div className="flex gap-2 flex-wrap">
              {shortlist.map((pozycja) => (
                <span
                  key={pozycja.slug}
                  title={pozycja.nazwa}
                  className="w-11 h-11 rounded-[10px] bg-[#E4D9CF] border border-[#241C2B]/20 flex items-center justify-center font-bold text-[12px] text-[#241C2B]"
                >
                  {pozycja.nazwa.charAt(0)}
                </span>
              ))}
              {Array.from(
                { length: Math.max(0, 4 - shortlist.length) },
                (_, i) => `miejsce-${i}`,
              ).map((klucz) => (
                <span
                  key={klucz}
                  className="w-11 h-11 rounded-[10px] border border-dashed border-[#D9CCC2]"
                />
              ))}
            </div>
            {shortlist.length > 0 && (
              <Link
                href={adresKrotkiejListy}
                className="mt-3.5 block text-center w-full text-[14px] font-semibold text-[#241C2B] bg-white border border-[#241C2B] rounded-[8px] py-2.5 cursor-pointer hover:bg-[#241C2B] hover:text-white transition-colors"
              >
                Wyślij zapytanie do listy ({shortlist.length})
              </Link>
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
