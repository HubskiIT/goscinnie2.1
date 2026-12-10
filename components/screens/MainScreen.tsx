import Link from "next/link";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { WyszukiwarkaLokali } from "@/components/WyszukiwarkaLokali";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import {
  CENA_U_ORGANIZATORA,
  cenaNaKarcie,
  dataDluga,
  dzienTygodnia,
  odmiana,
  WSTEP_WOLNY,
  zajawka,
  zlote,
} from "@/content/format";
import type { Lokal } from "@/content/ogloszenia";
import { pobierzOkazje } from "@/content/okazje";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import type { ImprezaPubliczna } from "@/lib/db/queries/imprezy";

const KONTENER = "w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[110px] xl:px-[130px]";

const SKROTY_HERO = [
  { adres: "/uslugodawcy", etykieta: "Szukam usługodawcy" },
  { adres: "/dodaj-zlecenie", etykieta: "Niech firmy zgłoszą się same" },
  { adres: "/imprezy", etykieta: "Chcę gdzieś wyjść" },
] as const;

/** Kafel miasta na stronie głównej. */
export interface PopularneMiasto {
  nazwa: string;
  /** Adres listy lokali w tej miejscowości i okolicy. */
  adres: string;
  ileLokali: number;
  /** Zdjęcie jednego z lokali z tej miejscowości albo `null`. */
  zdjecie: string | null;
}

/** Akcent sezonowy w nagłówku, na przykład przed Sylwestrem. */
export interface Sezon {
  /** „Sylwester 2026/2027”. */
  tytul: string;
  adres: string;
  ileImprez: number;
  /** Najniższa znana cena biletu w groszach albo `null`. */
  cenaOdGrosze: number | null;
}

interface MainScreenProps {
  lokale?: readonly Lokal[];
  imprezy?: readonly ImprezaPubliczna[];
  miasta?: readonly PopularneMiasto[];
  sezon?: Sezon | null;
}

export function MainScreen({
  lokale = [],
  imprezy = [],
  miasta = [],
  sezon = null,
}: MainScreenProps) {
  const rodzaje = pobierzRodzajeLokali();

  return (
    <div className="w-full bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      {/* 1. Hero — wyszukiwarka lokali i szybkie wejście sezonowe */}
      <section
        id="top"
        className="w-full pt-10 pb-10 sm:pt-14 sm:pb-12 lg:pt-16 lg:pb-14"
        style={{
          background:
            "radial-gradient(760px 420px at 34% 34%, rgba(240,166,46,0.20), rgba(240,166,46,0) 68%)",
        }}
      >
        <div className={KONTENER}>
          {sezon ? (
            <Link
              href={sezon.adres}
              className="inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5 mb-6 md:mb-7 rounded-2xl sm:rounded-full bg-white/85 border border-[#E2D5CA] hover:border-[#241C2B] transition-colors px-3 py-2 sm:pl-2 sm:pr-4 sm:py-1.5 text-[14px] text-[#3E3344] shadow-sm box-border"
            >
              <span className="shrink-0 max-w-full rounded-full bg-[#241C2B] text-[#FBF7F4] text-[12px] font-bold tracking-wide uppercase px-2.5 py-1 whitespace-nowrap">
                {sezon.tytul}
              </span>
              <span className="min-w-0 leading-snug">
                {sezon.ileImprez} {odmiana(sezon.ileImprez, "oferta", "oferty", "ofert")} balów i
                kolacji
                {sezon.cenaOdGrosze !== null ? (
                  <>, od {zlote(sezon.cenaOdGrosze)} za osobę</>
                ) : null}
                <span aria-hidden="true" className="ml-1.5 font-semibold text-[#8A5405]">
                  →
                </span>
              </span>
            </Link>
          ) : (
            <p className="m-0 mb-6 md:mb-7 text-[16px] text-[#6A5C70] max-w-[520px]">
              Miejsca i ludzie na każdą okazję, od chrzcin po firmową wigilię.
            </p>
          )}

          <h1 className="m-0 mb-5 font-fraunces font-normal text-[36px] sm:text-[48px] md:text-[60px] leading-[1.16] tracking-tight max-w-[900px]">
            Znajdź lokal na swoją uroczystość
          </h1>

          {/*
           * Zdanie definiujące markę, bezwarunkowo, zaraz pod nagłówkiem.
           *
           * Nie w `h1`: nagłówek odpowiada na pytanie, z którym ktoś
           * przychodzi, i „Gościnnie” go tam nie poprawi. Nie w akapicie
           * nad nagłówkiem: tamten znika w sezonie, bo ustępuje miejsca
           * wejściu sezonowemu, a marka ma stać zawsze.
           *
           * „Gościnnie” jest w polszczyźnie przysłówkiem i pierwsza strona
           * wyników dla samej nazwy to słowniki. Wyszukiwarka potrzebuje
           * na stronie głównej zdania, które mówi wprost, że to nazwa
           * serwisu i czym ten serwis jest. Dane strukturalne mówią to
           * robotowi, to zdanie mówi to samo człowiekowi i modelom, które
           * czytają treść, a nie JSON-LD.
           */}
          <p className="m-0 mb-7 text-[17px] leading-[1.6] text-[#55485A] max-w-[620px]">
            <strong className="font-semibold text-[#241C2B]">Gościnnie</strong> to katalog sal,
            lokali i usługodawców na uroczystości w całej Polsce oraz giełda zleceń. Szukanie i
            zbieranie ofert są bezpłatne, prowizji od umowy nie pobieramy.
          </p>

          <WyszukiwarkaLokali
            wariant="hero"
            kryteria={{
              rodzaj: null,
              miejscowosc: null,
              promienKm: 25,
              goscie: null,
              termin: null,
              udogodnienia: [],
            }}
          />

          <p className="m-0 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-[#55485A]">
            <span>Szukasz czegoś innego?</span>
            {SKROTY_HERO.map((skrot) => (
              <Link
                key={skrot.adres}
                href={skrot.adres}
                className="font-semibold text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
              >
                {skrot.etykieta}
              </Link>
            ))}
          </p>
        </div>
      </section>

      {/* 2. Imprezy otwarte — wyraźne odcięcie białą powierzchnią zaraz pod hero */}
      {imprezy.length > 0 ? (
        <section className="w-full bg-white border-y border-[#EADFD6] py-12 lg:py-16">
          <div className={KONTENER}>
            <div className="flex items-baseline justify-between gap-6 mb-2">
              <h2 className="m-0 font-fraunces font-medium text-[30px] sm:text-[34px]">
                {sezon ? sezon.tytul : "Imprezy"}
              </h2>
              <Link
                href={sezon ? sezon.adres : "/imprezy"}
                className="shrink-0 text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B]"
              >
                Zobacz wszystkie →
              </Link>
            </div>
            <p className="m-0 mb-8 text-[16px] leading-[1.6] text-[#3E3344] max-w-[70ch]">
              Bale, kolacje i imprezy otwarte, które lokale organizują same. Wybierasz miejsce i
              kupujesz wejście bez prowizji.
            </p>

            <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 md:grid-cols-2 lg:grid-cols-3">
              {imprezy.map((impreza) => (
                <Link
                  key={impreza.slug}
                  href={`/imprezy/${impreza.slug}`}
                  className="w-[280px] shrink-0 snap-start md:w-auto md:shrink group border border-[#E2D5CA] rounded-[18px] bg-[#FBF7F4] overflow-hidden hover:bg-white hover:shadow-lg transition-all flex flex-col"
                >
                  <div className="relative h-[190px] overflow-hidden">
                    <ZdjecieFirmy
                      adres={impreza.zdjecia[0] ?? null}
                      nazwaFirmy={impreza.lokal.nazwa}
                      className="absolute inset-0 w-full h-full transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-3.5 left-3.5 rounded-[10px] bg-[#FBF7F4] px-3 py-1.5 text-[13px] font-semibold text-[#241C2B] shadow-sm">
                      {dzienTygodnia(impreza.data)}, {dataDluga(impreza.data)}
                    </span>
                  </div>
                  <div className="p-5 sm:p-[22px] flex flex-col gap-2 grow">
                    <span className="font-fraunces text-[21px] leading-[1.3]">{impreza.nazwa}</span>
                    <span className="text-[14px] text-[#6A5C70]">
                      {impreza.lokal.nazwa} &nbsp;·&nbsp; {impreza.lokal.miejscowosc}
                    </span>
                    <span className="mt-auto pt-3 border-t border-[#E2D5CA] text-[15px]">
                      {impreza.cenaUOrganizatora ? (
                        <span className="text-[#6A5C70]">{CENA_U_ORGANIZATORA}</span>
                      ) : impreza.cenaBiletuGrosze === null ? (
                        <strong className="text-[18px]">{WSTEP_WOLNY}</strong>
                      ) : (
                        <>
                          <strong className="text-[19px] border-b-2 border-[#F0A62E]">
                            {zlote(impreza.cenaBiletuGrosze)}
                          </strong>{" "}
                          za osobę
                        </>
                      )}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. Wybrane lokale i popularne miasta — spójna sekcja przeglądania */}
      <section className="w-full bg-[#FBF7F4] py-12 lg:py-16">
        <div className={KONTENER}>
          <div className="flex items-baseline justify-between gap-6 mb-6">
            <h2 className="m-0 font-fraunces font-medium text-[30px] sm:text-[34px]">
              Wybrane lokale
            </h2>
            <Link
              href="/lokale"
              className="shrink-0 text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B]"
            >
              Zobacz wszystkie →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5 mb-8">
            {rodzaje.map((rodzaj) => (
              <Link
                key={rodzaj.slug}
                href={`/lokale?rodzaj=${rodzaj.slug}`}
                className="text-[14px] text-[#3E3344] bg-white border border-[#D9CCC2] hover:border-[#241C2B] transition-colors rounded-full px-4 py-2"
              >
                {rodzaj.nazwaMnoga}
              </Link>
            ))}
          </div>

          {lokale.length > 0 ? (
            <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 md:grid-cols-2 lg:grid-cols-3">
              {lokale.map((lokal) => (
                <Link
                  key={lokal.slug}
                  href={`/f/${lokal.slug}`}
                  className="w-[280px] shrink-0 snap-start md:w-auto md:shrink text-left border border-[#E2D5CA] rounded-[16px] overflow-hidden bg-white flex flex-col hover:shadow-lg transition-all"
                >
                  <ZdjecieFirmy
                    adres={lokal.zdjecie ?? null}
                    nazwaFirmy={lokal.nazwa}
                    className="h-[180px] w-full"
                  />
                  <div className="p-5 sm:p-[22px] flex flex-col gap-2.5 grow">
                    <div className="font-fraunces text-[22px]">{lokal.nazwa}</div>
                    <div className="text-[14px] text-[#6A5C70]">
                      {lokal.miejscowosc.nazwa} &nbsp;·&nbsp; powiat {lokal.miejscowosc.powiat}
                    </div>
                    {lokal.przykladowe ? (
                      <div>
                        <EtykietaPrzykladu />
                      </div>
                    ) : null}
                    {lokal.udogodnienia.length > 0 ? (
                      <div className="flex gap-2 my-1 flex-wrap">
                        {lokal.udogodnienia.map((udogodnienie) => (
                          <span
                            key={udogodnienie}
                            className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[6px] px-2.5 py-1"
                          >
                            {udogodnienie}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {lokal.opis ? (
                      <p className="m-0 text-[14px] leading-[1.6] text-[#3E3344] line-clamp-3">
                        {zajawka(lokal.opis, 150)}
                      </p>
                    ) : null}
                    {(() => {
                      const cena = cenaNaKarcie(lokal);
                      return cena === null ? null : (
                        <div className="border-t border-[#EFE5DD] pt-3.5 mt-auto">
                          <strong className="text-[18px] border-b-2 border-[#F0A62E]">
                            {cena.glowna}
                          </strong>
                          {cena.dopisek ? (
                            <span className="text-[14px] text-[#6A5C70]"> {cena.dopisek}</span>
                          ) : null}
                        </div>
                      );
                    })()}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="font-fraunces text-[22px] text-[#241C2B] mb-1">
                  Katalog właśnie powstaje
                </div>
                <p className="m-0 text-[15px] text-[#6A5C70]">
                  Prowadzisz salę, restaurację lub usługi na uroczystości? Dodaj swój wpis
                  bezpłatnie.
                </p>
              </div>
              <Link
                href="/rejestracja-firmy"
                className="shrink-0 text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
              >
                Dodaj firmę bezpłatnie
              </Link>
            </div>
          )}

          {miasta.length > 0 ? (
            <div className="mt-12 pt-10 border-t border-[#EADFD6]">
              <h2 className="m-0 mb-2 font-fraunces font-medium text-[28px]">Popularne miasta</h2>
              <p className="m-0 mb-7 text-[15px] leading-[1.6] text-[#55485A] max-w-[70ch]">
                Tam, gdzie mamy już najwięcej sprawdzonych lokali.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {miasta.map((miasto) => (
                  <Link
                    key={miasto.adres}
                    href={miasto.adres}
                    className="group relative h-[150px] md:h-[170px] rounded-[16px] overflow-hidden border border-[#E2D5CA]"
                  >
                    <ZdjecieFirmy
                      adres={miasto.zdjecie}
                      nazwaFirmy={miasto.nazwa}
                      className="absolute inset-0 w-full h-full transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#241C2B]/80 via-[#241C2B]/20 to-transparent" />
                    <div className="absolute left-4 bottom-3.5 right-4 text-[#FBF7F4]">
                      <div className="font-fraunces text-[22px] leading-tight">{miasto.nazwa}</div>
                      <div className="text-[13px] text-[#FBF7F4]/85">
                        {miasto.ileLokali} {odmiana(miasto.ileLokali, "lokal", "lokale", "lokali")}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* 4. Giełda zleceń połączona z 3 krokami „Jak to działa” */}
      <section className="w-full bg-[#241C2B] text-[#FBF7F4] py-12 lg:py-16">
        <div className={KONTENER}>
          <div className="flex flex-col lg:flex-row gap-10 lg:gap-20 items-center">
            <div className="grow max-w-[620px]">
              <h2 className="m-0 mb-4 font-fraunces font-normal text-[32px] md:text-[40px] leading-[1.22] text-[#FBF7F4]">
                Albo odwrotnie: niech oferty przyjdą do Ciebie
              </h2>
              <p className="m-0 mb-8 text-[17px] leading-[1.65] text-[#D5C7D0]">
                Opisz wydarzenie jeden raz. Firmy z okolicy składają oferty, nie widząc nawzajem
                swoich cen. Twoje dane zobaczy tylko ta firma, którą sam wybierzesz.
              </p>
              <Link
                href="/dodaj-zlecenie"
                className="inline-block text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-full px-[34px] py-[17px]"
              >
                Opisz wydarzenie
              </Link>
            </div>

            <div className="w-full lg:w-[430px] shrink-0 bg-[#3A2D42] rounded-[18px] p-6 sm:p-[30px] flex flex-col gap-4 shadow-xl">
              <p className="m-0 text-[13px] text-[#B9A8B6] tracking-wide">
                Twoje zlecenie widzą firmy jako
              </p>
              <div className="bg-[#241C2B] rounded-[12px] p-[22px] flex flex-col gap-3">
                <div className="font-fraunces text-[21px] text-[#FBF7F4]">
                  Komunia, powiat wrocławski
                </div>
                <div className="text-[15px] text-[#D5C7D0]">80 osób</div>
                <div className="h-[1px] bg-[#4A3D50]" />
                <div className="flex items-center gap-2.5 text-[14px] text-[#B9A8B6]">
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#F0A62E"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <rect x="5" y="11" width="14" height="9" rx="2" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                  Opis, budżet i kontakt tylko dla firm
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-10 border-t border-white/15">
            <h3 className="m-0 mb-7 font-fraunces font-medium text-[26px] text-[#FBF7F4]">
              Jak to działa
            </h3>
            <ol className="m-0 p-0 list-none grid grid-cols-1 md:grid-cols-3 gap-8">
              <li className="flex flex-col gap-2.5">
                <span className="font-fraunces text-[36px] text-[#F0A62E] leading-none">1</span>
                <span className="text-[18px] font-bold text-[#FBF7F4]">Powiedz, czego szukasz</span>
                <span className="text-[15px] leading-[1.6] text-[#D5C7D0]">
                  Przeglądaj miejsca sam albo opisz wydarzenie i pozwól firmom się zgłosić.
                </span>
              </li>
              <li className="flex flex-col gap-2.5">
                <span className="font-fraunces text-[36px] text-[#F0A62E] leading-none">2</span>
                <span className="text-[18px] font-bold text-[#FBF7F4]">
                  Porównaj oferty obok siebie
                </span>
                <span className="text-[15px] leading-[1.6] text-[#D5C7D0]">
                  Cena, zakres i wolny termin w jednym widoku. Bez dzwonienia po dwudziestu
                  numerach.
                </span>
              </li>
              <li className="flex flex-col gap-2.5">
                <span className="font-fraunces text-[36px] text-[#F0A62E] leading-none">3</span>
                <span className="text-[18px] font-bold text-[#FBF7F4]">
                  Dogadaj się bezpośrednio
                </span>
                <span className="text-[15px] leading-[1.6] text-[#D5C7D0]">
                  Umowę i pieniądze ustalacie między sobą. Klient nie płaci za serwis nigdy.
                </span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* 5. Okazje i usługodawcy */}
      <section className="w-full bg-[#F2E9E2] py-12 lg:py-14">
        <div className={KONTENER}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="m-0 mb-2 font-fraunces font-medium text-[26px]">Zacznij od okazji</h2>
              <p className="m-0 text-[15px] leading-[1.6] text-[#55485A] max-w-[70ch]">
                Każda okazja ma swoją stronę: jakie rodzaje lokali do niej pasują i jakich
                usługodawców zwykle się dobiera.
              </p>
            </div>
            <Link
              href="/uslugodawcy"
              className="shrink-0 text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B]"
            >
              Katalog usługodawców →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {pobierzOkazje().map((okazja) => (
              <Link
                key={okazja.slug}
                href={`/okazje/${okazja.slug}`}
                className="text-[15px] text-[#3E3344] bg-[#FBF7F4] border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-full px-4 py-2"
              >
                {okazja.nazwa}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Dla firm */}
      <section className="w-full bg-[#F0A62E] py-12 lg:py-14">
        <div
          className={`${KONTENER} flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-14`}
        >
          <div className="grow">
            <h2 className="m-0 mb-2.5 font-fraunces font-medium text-[28px] sm:text-[31px] text-[#241C2B]">
              Prowadzisz salę albo grasz na weselach?
            </h2>
            <p className="m-0 text-[17px] text-[#4A3312]">
              Dodanie firmy do katalogu jest bezpłatne. Profil zakładasz w kilka minut.
            </p>
          </div>
          <Link
            href="/rejestracja-firmy"
            className="shrink-0 text-[16px] font-bold text-[#FBF7F4] bg-[#241C2B] hover:bg-black transition-colors rounded-full px-9 py-[18px]"
          >
            Dodaj firmę
          </Link>
        </div>
      </section>
    </div>
  );
}
