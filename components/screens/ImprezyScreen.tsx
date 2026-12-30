import Link from "next/link";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { LejekKonwersji } from "@/components/LejekKonwersji";
import { PasekFiltrow } from "@/components/PasekFiltrow";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { ZwijaneFiltry } from "@/components/ZwijaneFiltry";
import { CENA_U_ORGANIZATORA, odmiana, WSTEP_WOLNY } from "@/content/format";
import { type KryteriaImprez, PARAMETRY_IMPREZ } from "@/lib/filtry";
import { TRASY, zPowrotem } from "@/lib/trasy";

/**
 * Jeden kafelek zapowiedzi, gotowy do narysowania.
 *
 * Ekran dostaje go złożonego, a nie składa sam z surowej imprezy.
 * Wcześniej szukał lokalu w `content/ogloszenia.ts`, co działało wyłącznie
 * dla przykładów: prawdziwa impreza z bazy wskazuje firmę, której w tym
 * pliku nie ma, więc wypadała bez nazwy lokalu i bez miejscowości.
 */
export type PozycjaZapowiedzi = {
  slug: string;
  /** Dzień i skrót miesiąca na kartce z datą. */
  day: string;
  month: string;
  title: string;
  /** „Nazwa lokalu, miejscowość”. */
  place: string;
  time: string;
  tags: readonly string[];
  /** Gotowy napis z ceną albo „wstęp wolny”. */
  price: string;
  /** Główne zdjęcie lokalu. `null`, gdy lokal nie dodał żadnego. */
  zdjecie: string | null;
  /** Opis imprezy, taki jak podał lokal. Kafelek pokazuje jego początek. */
  opis: string;
  przykladowe: boolean;
};

interface ImprezyScreenProps {
  imprezy: readonly PozycjaZapowiedzi[];
  /** Ile imprez pasuje łącznie, także spoza bieżącej porcji. */
  wszystkich: number;
  /** Adres kolejnej porcji albo `null`, gdy pokazujemy już wszystko. */
  adresWiecej: string | null;
  kryteria: KryteriaImprez;
}

export function ImprezyScreen({ imprezy, wszystkich, adresWiecej, kryteria }: ImprezyScreenProps) {
  const sąFiltry =
    kryteria.okazja !== null ||
    kryteria.miejscowosc !== null ||
    kryteria.od !== null ||
    kryteria.do !== null;
  const events = imprezy;

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* Hero / Header */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-6 sm:pt-11">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-1 sm:gap-6 md:gap-10 sm:mb-8">
          <div>
            <div className="hidden sm:block text-[13px] font-bold tracking-wider uppercase text-[#3F5142] mb-3">
              Sylwester, karnawał, andrzejki
            </div>
            <h1 className="m-0 mb-1 sm:mb-3 font-fraunces font-normal text-[30px] sm:text-[44px] md:text-[48px] tracking-tight">
              Imprezy, na które można po prostu przyjść
            </h1>
            <p className="hidden sm:block m-0 text-[17px] leading-[1.6] text-[#3E3344] max-w-[72ch]">
              Andrzejki, mikołajki, sylwester, karnawał, walentynki, koncerty i kolacje tematyczne.
              Tu nie szukasz sali dla siebie, tylko kupujesz miejsce na imprezie otwartej, którą
              organizuje lokal. Serwis nie bierze prowizji od wejściówki.
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[24px] sm:text-[34px] font-medium">
              {wszystkich} {odmiana(wszystkich, "impreza", "imprezy", "imprez")}
            </div>
            <div className="text-[14px] text-[#6A5C70]">w najbliższych trzech miesiącach</div>
            <Link
              href={TRASY.zglosImpreze}
              className="mt-3 inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-5 py-3"
            >
              Dodaj swoją imprezę
            </Link>
          </div>
        </div>
      </section>

      {/* Filtry: stan w adresie, filtrowanie po stronie serwera */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-4 sm:pt-[30px]">
        <ZwijaneFiltry
          ileWlaczonych={
            [kryteria.okazja, kryteria.miejscowosc, kryteria.od, kryteria.do].filter(
              (w) => w !== null,
            ).length
          }
        >
          <PasekFiltrow
            adres="/imprezy"
            pola={[
              {
                nazwa: PARAMETRY_IMPREZ.okazja,
                etykieta: "Okazja",
                rodzaj: "okazja-imprezy",
                wartosc: kryteria.okazja ?? "",
              },
              {
                nazwa: PARAMETRY_IMPREZ.miejscowosc,
                etykieta: "Miejscowość",
                rodzaj: "tekst",
                wartosc: kryteria.miejscowosc ?? "",
                podpowiedz: "np. Wrocław",
              },
              {
                nazwa: PARAMETRY_IMPREZ.od,
                etykieta: "Od",
                rodzaj: "data",
                wartosc: kryteria.od ?? "",
              },
              {
                nazwa: PARAMETRY_IMPREZ.do,
                etykieta: "Do",
                rodzaj: "data",
                wartosc: kryteria.do ?? "",
              },
            ]}
          />
        </ZwijaneFiltry>
      </section>

      {/* Events Grid */}
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-5 sm:pt-7">
        {events.length === 0 ? (
          <div className="m-0 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] leading-[1.7] text-[#6A5C70]">
            <p className="m-0 mb-4">
              {sąFiltry
                ? "Żadna impreza nie pasuje do tych filtrów."
                : "Nie ma jeszcze żadnej zapowiedzianej imprezy."}{" "}
              <Link href="/imprezy" className="font-semibold text-[#8A5405] underline">
                {sąFiltry ? "Wyczyść filtry" : "Odśwież listę"}
              </Link>
            </p>
            <Link
              href={TRASY.zglosImpreze}
              className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
            >
              Dodaj swoją imprezę
            </Link>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((e) => (
            <article
              key={e.slug}
              className="border border-[#E2D5CA] rounded-[18px] bg-white overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow"
            >
              {/*
                Zdjęcie prowadzi do strony imprezy z pełnym opisem, tak jak
                tytuł i przycisk. Ludzie klikają w obrazek pierwszy, a wcześniej
                kliknięcie nic nie robiło. Dla czytnika ekranu link jest ukryty,
                bo tytuł niżej prowadzi w to samo miejsce.
              */}
              <Link
                href={`/imprezy/${e.slug}`}
                tabIndex={-1}
                aria-hidden="true"
                className="block h-[152px] relative"
              >
                {/*
                  Zdjęcie sali, w której odbędzie się impreza. Bez niego
                  kafelek miał pusty beżowy prostokąt, także wtedy, gdy lokal
                  miał komplet zdjęć na swoim profilu.
                */}
                <ZdjecieFirmy
                  adres={e.zdjecie}
                  nazwaFirmy={e.place}
                  className="absolute inset-0 w-full h-full"
                />
                <div className="absolute top-3.5 left-3.5 bg-[#FBF7F4] rounded-[12px] px-3 py-2 text-center shadow-sm">
                  <div className="font-fraunces text-[22px] font-medium leading-none">{e.day}</div>
                  <div className="text-[11px] font-bold tracking-wider uppercase text-[#6A5C70] mt-0.5">
                    {e.month}
                  </div>
                </div>
              </Link>

              <div className="p-5 sm:p-[22px] flex flex-col grow">
                <h3 className="m-0 mb-1.5 font-fraunces font-medium text-[21px]">
                  <Link
                    href={`/imprezy/${e.slug}`}
                    className="text-[#241C2B] hover:text-[#8A5405] text-left bg-transparent border-0 cursor-pointer p-0 font-inherit"
                  >
                    {e.title}
                  </Link>
                </h3>
                <p className="m-0 mb-3.5 text-[14px] leading-[1.6] text-[#6A5C70]">
                  {e.place}
                  <br />
                  {e.time}
                </p>

                {e.opis ? (
                  <p className="m-0 mb-3.5 text-[14px] leading-[1.6] text-[#3E3344] line-clamp-3">
                    {e.opis}
                  </p>
                ) : null}

                <div className="flex gap-2 flex-wrap mb-3.5">
                  {e.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-2.5 py-1.5"
                    >
                      {t}
                    </span>
                  ))}
                </div>

                {e.przykladowe ? (
                  <div className="mb-4">
                    <EtykietaPrzykladu />
                  </div>
                ) : null}

                <div className="mt-auto pt-3 flex items-end justify-between gap-3 border-t border-[#EFE5DD]">
                  <div>
                    <div className="font-fraunces text-[22px] font-medium">{e.price}</div>
                    {e.price !== WSTEP_WOLNY && e.price !== CENA_U_ORGANIZATORA && (
                      <div className="text-[13px] text-[#6A5C70]">od osoby</div>
                    )}
                  </div>

                  <Link
                    href={`/imprezy/${e.slug}`}
                    className="text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[10px] px-4 py-2 hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent"
                  >
                    Zobacz szczegóły
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {adresWiecej ? (
          <div className="flex flex-col items-center gap-2 pt-8">
            <Link
              href={adresWiecej}
              scroll={false}
              className="inline-block text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[12px] px-7 py-3"
            >
              Pokaż więcej imprez
            </Link>
            <span className="text-[13px] text-[#6A5C70]">
              Widzisz {events.length} z {wszystkich}
            </span>
          </div>
        ) : null}
      </section>

      {/* Jak lokal dodaje imprezę */}
      <section className="shrink-0 px-6 sm:px-12 md:px-[130px] pt-10 pb-16 flex flex-col lg:flex-row gap-5 items-stretch">
        <div className="grow border border-[#E2D5CA] rounded-[20px] bg-white p-7 sm:p-8 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h2 className="m-0 mb-2 font-fraunces font-medium text-[26px]">
              Organizujesz imprezę otwartą?
            </h2>
            <p className="m-0 text-[15px] leading-[1.6] text-[#6A5C70] max-w-[54ch]">
              Dodaj sylwestra, andrzejki, bal karnawałowy lub kolację tematyczną w swoim lokalu.
              Goście trafią prosto na stronę wydarzenia, a serwis nie pobiera prowizji od biletów.
            </p>
          </div>
          <div>
            <Link
              href={TRASY.zglosImpreze}
              className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
            >
              Zgłoś imprezę bez zakładania konta
            </Link>
            <Link
              href={zPowrotem(TRASY.logowanie, "/panel/imprezy")}
              className="ml-4 inline-block py-3 text-[15px] font-semibold text-[#8A5405] underline"
            >
              Mam konto lokalu
            </Link>
          </div>
        </div>

        <div className="w-full lg:w-[400px] shrink-0 border border-[#E2D5CA] rounded-[20px] bg-[#F2E9E2] p-7 sm:p-8">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">
            Jak lokal dodaje imprezę
          </h2>
          <div className="flex flex-col gap-4">
            <div className="flex gap-3.5">
              <span className="shrink-0 w-[26px] h-[26px] rounded-full bg-[#241C2B] text-[#FBF7F4] text-[13px] font-bold flex items-center justify-center">
                1
              </span>
              <div className="text-[14px] leading-[1.6] text-[#3E3344]">
                Podaje lokal, datę, godzinę i cenę od osoby albo zaznacza wstęp wolny. Konto nie
                jest potrzebne.
              </div>
            </div>
            <div className="flex gap-3.5">
              <span className="shrink-0 w-[26px] h-[26px] rounded-full bg-[#241C2B] text-[#FBF7F4] text-[13px] font-bold flex items-center justify-center">
                2
              </span>
              <div className="text-[14px] leading-[1.6] text-[#3E3344]">
                Opisuje, co jest w cenie, i dołącza plakat oraz menu, jeśli je ma.
              </div>
            </div>
            <div className="flex gap-3.5">
              <span className="shrink-0 w-[26px] h-[26px] rounded-full bg-[#241C2B] text-[#FBF7F4] text-[13px] font-bold flex items-center justify-center">
                3
              </span>
              <div className="text-[14px] leading-[1.6] text-[#3E3344]">
                Sprawdzamy zgłoszenie, publikujemy stronę imprezy i odsyłamy link. Bilety sprzedaje
                lokal, serwis nie pobiera płatności.
              </div>
            </div>
          </div>
        </div>
      </section>

      <LejekKonwersji />
    </div>
  );
}
