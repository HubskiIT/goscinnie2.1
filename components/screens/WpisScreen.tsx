import Link from "next/link";
import { odmiana, zlote } from "@/content/format";
import type { Wpis } from "@/content/poradnik";
import { kosztPrzyjecia, type StatystykiCen } from "@/lib/poradnik";
import { TRASY } from "@/lib/trasy";

const KONTENER = "w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[110px] xl:px-[130px]";

/** Miasto w bloku „sprawdź ceny u siebie”. */
export interface MiastoWpisu {
  nazwa: string;
  trasa: string;
}

/**
 * Okazja wpisu z gotowymi adresami.
 *
 * `trasaWezla` jest `null`, gdy okazja ma za mało wpisów na własny węzeł.
 * Decyduje o tym `content/poradnik.ts`, nie ekran.
 */
export interface KontekstOkazji {
  nazwa: string;
  naCo: string;
  trasaKatalogu: string;
  trasaWezla: string | null;
}

/** Inny wpis poradnika, do bloku „czytaj dalej". */
export interface WpisPokrewny {
  tytul: string;
  trasa: string;
}

/** Pozycja kosztu z gotowym adresem kategorii. Ekran nie składa ścieżek sam. */
export interface PozycjaZeSciezka {
  nazwa: string;
  udzialOd: number;
  udzialDo: number;
  uwaga: string;
  trasa: string | null;
}

interface Props {
  wpis: Wpis;
  /** `null` znaczy: katalog nie ma jeszcze cen dla tej okazji. */
  statystyki: StatystykiCen | null;
  /** `true`, gdy katalogu nie udało się odczytać. Co innego niż brak cen. */
  blad: boolean;
  pozycje: readonly PozycjaZeSciezka[];
  miasta: readonly MiastoWpisu[];
  /** Ilu gości dotyczy wyliczenie w hero. */
  gosci: number;
  /** `null`, gdy okazji wpisu nie ma w słowniku. Blok „dalej" wtedy nie powstaje. */
  okazja: KontekstOkazji | null;
  /** Inne wpisy o tej samej okazji, bez tego wpisu. */
  pokrewne: readonly WpisPokrewny[];
}

const GRUPY_GOSCI = [50, 100, 150] as const;

/**
 * Ile miast musi być, żeby blok „sprawdź ceny u siebie” miał sens.
 *
 * Przy jednym mieście sekcja wygląda na zepsutą: nagłówek obiecuje wybór,
 * a pod nim stoi jedna samotna pigułka. Zgodnie z zasadą z planu, brak
 * danych znaczy brak sekcji.
 */
const MIN_MIAST = 3;

/**
 * Ile cen musi być, żeby pokazywać rozpiętość.
 *
 * Przy jednej albo dwóch ofertach „najtaniej, środkowa, najdrożej” to trzy
 * kafle z tą samą albo prawie tą samą liczbą. Wygląda jak awaria, a gorzej:
 * udaje rozpiętość, której nie ma. Poniżej progu pokazujemy jedną cenę
 * i mówimy wprost, na ilu ofertach się opiera.
 */
const MIN_CEN_NA_WIDELKI = 3;

/** Spis treści. Kotwice muszą zgadzać się z `id` sekcji niżej. */
const SEKCJE = [
  { id: "ile-kosztuje", etykieta: "Ile to kosztuje" },
  { id: "budzet", etykieta: "Na co idzie budżet" },
  { id: "pytania", etykieta: "Najczęstsze pytania" },
] as const;

export function WpisScreen({
  wpis,
  statystyki,
  blad,
  pozycje,
  miasta,
  gosci,
  okazja,
  pokrewne,
}: Props) {
  const wyjscie = wpis.wyjscieGlowne;
  const maDane = statystyki !== null && !blad;
  const maWidelki = maDane && statystyki.zCena >= MIN_CEN_NA_WIDELKI;
  /* Najszersza pozycja wyznacza skalę pasków, żeby różnice były widoczne. */
  const najwiekszyUdzial = pozycje.reduce((max, p) => Math.max(max, p.udzialDo), 0);

  return (
    <article className="bg-[#FBF7F4] text-[#241C2B]">
      {/* Hero: pytanie i odpowiedź liczbowa, czyli to, po co ktoś tu przyszedł */}
      <section
        className="w-full pt-8 pb-10 sm:pt-12 sm:pb-14"
        style={{
          background:
            "radial-gradient(760px 420px at 30% 30%, rgba(240,166,46,0.20), rgba(240,166,46,0) 68%)",
        }}
      >
        <div className={KONTENER}>
          <nav className="text-[13px] text-[#6A5C70] mb-6" aria-label="Okruszki">
            <Link href={TRASY.glowna} className="hover:text-[#241C2B]">
              Gościnnie
            </Link>
            <span className="mx-2">›</span>
            <Link href={TRASY.poradnik} className="hover:text-[#241C2B]">
              Poradnik
            </Link>
          </nav>

          <h1 className="m-0 mb-6 font-fraunces font-normal text-[34px] sm:text-[46px] lg:text-[58px] leading-[1.12] tracking-tight max-w-[900px]">
            {wpis.tytul}
          </h1>

          {maDane ? (
            <>
              <p className="m-0 mb-7 text-[18px] sm:text-[20px] leading-[1.6] max-w-[760px]">
                {maWidelki ? "Środkowa oferta w katalogu to " : "Jedyna cena w katalogu to "}
                <strong className="font-semibold">{zlote(statystyki.mediana)} za osobę</strong>,
                czyli około {zlote(kosztPrzyjecia(statystyki, gosci).mediana)} za przyjęcie dla{" "}
                {gosci} gości.
              </p>
              <dl
                className={`grid gap-3 sm:gap-4 ${
                  maWidelki
                    ? "grid-cols-2 lg:grid-cols-4 max-w-[980px]"
                    : "grid-cols-2 max-w-[520px]"
                }`}
              >
                {maWidelki ? (
                  <>
                    <Kafel
                      etykieta="Najtaniej"
                      wartosc={zlote(statystyki.najtanszy)}
                      opis="za osobę"
                    />
                    <Kafel
                      etykieta="Środkowa oferta"
                      wartosc={zlote(statystyki.mediana)}
                      opis="za osobę"
                      wyrozniony
                    />
                    <Kafel
                      etykieta="Najdrożej"
                      wartosc={zlote(statystyki.najdrozszy)}
                      opis="za osobę"
                    />
                  </>
                ) : (
                  <Kafel
                    etykieta="Cena w katalogu"
                    wartosc={zlote(statystyki.mediana)}
                    opis="za osobę"
                    wyrozniony
                  />
                )}
                <Kafel
                  etykieta={`Przyjęcie dla ${gosci}`}
                  wartosc={zlote(kosztPrzyjecia(statystyki, gosci).mediana)}
                  opis={maWidelki ? "środkowa oferta" : "przy tej cenie"}
                />
              </dl>
              <p className="m-0 mt-4 text-[13px] text-[#6A5C70]">
                Policzone z {statystyki.zCena}{" "}
                {odmiana(statystyki.zCena, "obiektu", "obiektów", "obiektów")}, które podały cenę,
                spośród {statystyki.obiektow}{" "}
                {odmiana(statystyki.obiektow, "pasującego", "pasujących", "pasujących")} na tę
                okazję. Stan na {wpis.zaktualizowano}.
              </p>
            </>
          ) : (
            <p className="m-0 max-w-[720px] text-[17px] leading-[1.7] text-[#6A5C70] border-l-2 border-[#E2D5CA] pl-5">
              {blad
                ? "Nie udało się teraz odczytać cen z katalogu. Reszta wpisu jest aktualna, a widełki pokażemy, gdy katalog znów odpowie."
                : "Żaden obiekt w katalogu nie podał jeszcze ceny na tę okazję, więc nie pokazujemy widełek. Wystaw bezpłatne zlecenie, a wyceny przyjdą wprost od lokali z okolicy."}
            </p>
          )}
        </div>
      </section>

      <div className={`${KONTENER} pb-20`}>
        <div className="flex flex-col lg:flex-row lg:gap-14 xl:gap-20">
          {/* Kolumna treści */}
          <div className="w-full lg:max-w-[680px]">
            <p className="text-[18px] leading-[1.75] mb-8">{wpis.wstep}</p>

            {maWidelki && (
              <section id="ile-kosztuje" className="mb-14 scroll-mt-24">
                <h2 className="font-fraunces text-[26px] sm:text-[30px] mb-5">
                  Ile to kosztuje w praktyce
                </h2>
                <div className="overflow-x-auto rounded-2xl border border-[#E2D5CA] bg-white/70 shadow-sm">
                  <table className="w-full border-collapse text-[15px]">
                    <caption className="sr-only">
                      Koszt przyjęcia według liczby gości i poziomu cenowego
                    </caption>
                    <thead>
                      <tr className="bg-[#241C2B] text-[#FBF7F4] text-left">
                        <th scope="col" className="px-5 py-3.5 font-semibold">
                          Gości
                        </th>
                        <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                          Najtaniej
                        </th>
                        <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                          Środkowa oferta
                        </th>
                        <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                          Najdrożej
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {GRUPY_GOSCI.map((ilu) => {
                        const koszt = kosztPrzyjecia(statystyki, ilu);
                        return (
                          <tr key={ilu} className="border-t border-[#E2D5CA] even:bg-[#F2E9E2]/60">
                            <th scope="row" className="px-5 py-3.5 text-left font-semibold">
                              {ilu}
                            </th>
                            <td className="px-5 py-3.5 text-right tabular-nums text-[#6A5C70]">
                              {zlote(koszt.najtanszy)}
                            </td>
                            <td className="px-5 py-3.5 text-right tabular-nums font-semibold">
                              {zlote(koszt.mediana)}
                            </td>
                            <td className="px-5 py-3.5 text-right tabular-nums text-[#6A5C70]">
                              {zlote(koszt.najdrozszy)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[13px] text-[#6A5C70] mt-3">
                  Cena za osobę razy liczba gości. Bez alkoholu i noclegu.
                </p>
              </section>
            )}

            {wpis.akapity.map((akapit) => (
              <p key={akapit.slice(0, 40)} className="text-[17px] leading-[1.8] mb-6">
                {akapit}
              </p>
            ))}

            <section id="budzet" className="mt-14 mb-14 scroll-mt-24">
              <h2 className="font-fraunces text-[26px] sm:text-[30px] mb-2">
                Na co rozkłada się budżet
              </h2>
              <p className="text-[15px] text-[#6A5C70] mb-6">
                Udział w całości, orientacyjnie. Paski pokazują, co naprawdę waży.
              </p>
              <ul className="flex flex-col divide-y divide-[#E2D5CA] rounded-2xl border border-[#E2D5CA] bg-white/70 shadow-sm overflow-hidden">
                {pozycje.map((pozycja) => (
                  <li key={pozycja.nazwa} className="px-5 py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2.5">
                      <span className="font-semibold text-[17px]">
                        {pozycja.trasa === null ? (
                          pozycja.nazwa
                        ) : (
                          <Link
                            href={pozycja.trasa}
                            className="text-[#8A5405] underline underline-offset-2"
                          >
                            {pozycja.nazwa}
                          </Link>
                        )}
                      </span>
                      <span className="text-[14px] tabular-nums text-[#6A5C70]">
                        {pozycja.udzialOd} do {pozycja.udzialDo}%
                      </span>
                    </div>
                    {/* Pasek proporcji. Szerokość to górna granica udziału. */}
                    <div
                      className="h-2 w-full rounded-full bg-[#F2E9E2] mb-2.5 overflow-hidden"
                      role="presentation"
                    >
                      <div
                        className="h-full rounded-full bg-[#F0A62E]"
                        style={{
                          width: `${najwiekszyUdzial === 0 ? 0 : (pozycja.udzialDo / najwiekszyUdzial) * 100}%`,
                        }}
                      />
                    </div>
                    <p className="text-[15px] leading-[1.65] text-[#6A5C70]">{pozycja.uwaga}</p>
                  </li>
                ))}
              </ul>
            </section>

            {wyjscie !== null && (
              <section className="rounded-2xl bg-[#241C2B] text-[#FBF7F4] px-6 sm:px-8 py-8 sm:py-10 mb-14">
                <h2 className="font-fraunces text-[24px] sm:text-[28px] leading-[1.25] mb-3">
                  {wyjscie.tekst}
                </h2>
                <p className="text-[15px] leading-[1.7] text-[#C9BFCE] mb-7 max-w-[520px]">
                  Jedno zgłoszenie trafia do wolnych firm z okolicy. Twoje dane zobaczy tylko ta,
                  którą sam wybierzesz, a za serwis nie płacisz nigdy.
                </p>
                <Link
                  href={wyjscie.trasa}
                  className="inline-block rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] transition-colors px-7 py-3.5 font-bold text-[#241C2B]"
                >
                  Opisz wydarzenie
                </Link>
              </section>
            )}

            <section id="pytania" className="scroll-mt-24">
              <h2 className="font-fraunces text-[26px] sm:text-[30px] mb-6">Najczęstsze pytania</h2>
              <dl className="flex flex-col divide-y divide-[#E2D5CA] border-t border-[#E2D5CA]">
                {wpis.faq.map((pytanie) => (
                  <div key={pytanie.pytanie} className="py-5">
                    <dt className="font-semibold text-[17px] mb-2">{pytanie.pytanie}</dt>
                    <dd className="m-0 text-[16px] leading-[1.75] text-[#6A5C70]">
                      {pytanie.odpowiedz}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/*
              Wyjście z tekstu do katalogu i do pozostałych wpisów. Bez tego
              wpis jest ślepym zaułkiem: zbiera wejście z wyszukiwarki i nie
              oddaje go dalej, a to jest koszt hostingu, nie treść
              (`docs/poradnik.md`). Stoi nad stopką, bo data aktualizacji
              zamyka wpis jako ostatnia.
            */}
            {okazja !== null && (
              <section className="mt-12 border-t border-[#E2D5CA] pt-8">
                <h2 className="m-0 mb-4 font-fraunces text-[24px] sm:text-[26px] leading-[1.25]">
                  Dalej
                </h2>
                <ul className="m-0 list-none p-0 flex flex-col gap-3">
                  <li>
                    <Link
                      href={okazja.trasaKatalogu}
                      className="text-[16px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
                    >
                      Lokale na {okazja.naCo} w katalogu
                    </Link>
                  </li>
                  {pokrewne.map((inny) => (
                    <li key={inny.trasa}>
                      <Link
                        href={inny.trasa}
                        className="text-[16px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
                      >
                        {inny.tytul}
                      </Link>
                    </li>
                  ))}
                  {okazja.trasaWezla !== null && (
                    <li>
                      <Link
                        href={okazja.trasaWezla}
                        className="text-[16px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
                      >
                        Cały poradnik: {okazja.nazwa}
                      </Link>
                    </li>
                  )}
                </ul>
              </section>
            )}

            <footer className="mt-10 border-t border-[#E2D5CA] pt-5 text-[13px] text-[#6A5C70]">
              Zaktualizowano {wpis.zaktualizowano}.{" "}
              {maDane
                ? `Liczby policzone z ${statystyki.zCena} ${odmiana(statystyki.zCena, "obiektu", "obiektów", "obiektów")} w katalogu.`
                : "Liczby pojawią się, gdy lokale podadzą ceny na tę okazję."}
            </footer>
          </div>

          {/* Kolumna boczna. Na mobile nie ma jej wcale: spis treści przy
              trzech sekcjach nie pomaga, a zajmuje pierwszy ekran. */}
          <aside className="hidden lg:block lg:w-[280px] xl:w-[320px] shrink-0">
            <div className="sticky top-8 flex flex-col gap-6">
              <nav aria-label="Spis treści">
                <p className="text-[12px] font-bold tracking-wider uppercase text-[#3F5142] mb-3">
                  W tym wpisie
                </p>
                <ul className="flex flex-col gap-2.5 border-l border-[#E2D5CA] pl-4">
                  {SEKCJE.filter((s) => s.id !== "ile-kosztuje" || maWidelki).map((sekcja) => (
                    <li key={sekcja.id}>
                      <a
                        href={`#${sekcja.id}`}
                        className="text-[15px] text-[#6A5C70] hover:text-[#241C2B]"
                      >
                        {sekcja.etykieta}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {miasta.length >= MIN_MIAST && (
                <div className="rounded-2xl border border-[#E2D5CA] bg-white/70 p-5 shadow-sm">
                  <p className="text-[12px] font-bold tracking-wider uppercase text-[#3F5142] mb-3">
                    Sprawdź u siebie
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {miasta.map((miasto) => (
                      <li key={miasto.trasa}>
                        <Link
                          href={miasto.trasa}
                          className="inline-block rounded-full border border-[#E2D5CA] bg-[#E7EDE7] px-3.5 py-1.5 text-[14px] hover:border-[#5E7360]"
                        >
                          {miasto.nazwa}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {wyjscie !== null && (
                <div className="rounded-2xl border border-[#E2D5CA] bg-white/70 p-5 shadow-sm">
                  <p className="text-[15px] leading-[1.6] mb-4">
                    Nie chcesz obdzwaniać lokali? Opisz wydarzenie raz.
                  </p>
                  <Link
                    href={wyjscie.trasa}
                    className="inline-block rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] transition-colors px-5 py-3 text-[15px] font-bold text-[#241C2B]"
                  >
                    Opisz wydarzenie
                  </Link>
                  <p className="text-[13px] text-[#6A5C70] mt-3 m-0">Bezpłatnie, bez prowizji.</p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

/** Kafel z jedną liczbą w hero. */
function Kafel({
  etykieta,
  wartosc,
  opis,
  wyrozniony = false,
}: {
  etykieta: string;
  wartosc: string;
  opis: string;
  wyrozniony?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border px-4 py-4 sm:px-5 sm:py-5 ${
        wyrozniony ? "border-[#241C2B] bg-white shadow-sm" : "border-[#E2D5CA] bg-white/70"
      }`}
    >
      <dt className="text-[12px] font-bold tracking-wider uppercase text-[#3F5142] mb-1.5">
        {etykieta}
      </dt>
      <dd className="m-0">
        <span className="block font-fraunces text-[26px] sm:text-[30px] leading-none tabular-nums">
          {wartosc}
        </span>
        <span className="block text-[13px] text-[#6A5C70] mt-1.5">{opis}</span>
      </dd>
    </div>
  );
}
