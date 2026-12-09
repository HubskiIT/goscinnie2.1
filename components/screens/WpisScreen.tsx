import Link from "next/link";
import { odmiana, zlote } from "@/content/format";
import type { Wpis } from "@/content/poradnik";
import { kosztPrzyjecia, type StatystykiCen } from "@/lib/poradnik";
import { TRASY } from "@/lib/trasy";

/** Miasto w bloku „sprawdź ceny u siebie”. */
export interface MiastoWpisu {
  nazwa: string;
  trasa: string;
}

/** Pozycja kosztu z gotowym adresem kategorii. Ekran nie składa ścieżek sam. */
export interface PozycjaZeSciezka {
  nazwa: string;
  udzial: string;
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
  /** Ilu gości dotyczy wyliczenie w tabeli. */
  gosci: number;
}

const GRUPY_GOSCI = [50, 100, 150] as const;

export function WpisScreen({ wpis, statystyki, blad, pozycje, miasta, gosci }: Props) {
  const wyjscie = wpis.wyjscieGlowne;

  return (
    <article className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B]">
      <div className="px-6 sm:px-12 md:px-[130px] pt-10 pb-20">
        <nav className="text-[13px] text-[#6A5C70] mb-8" aria-label="Okruszki">
          <Link href={TRASY.glowna} className="hover:text-[#241C2B]">
            Gościnnie
          </Link>
          <span className="mx-2">›</span>
          <Link href={TRASY.poradnik} className="hover:text-[#241C2B]">
            Poradnik
          </Link>
        </nav>

        <div className="max-w-[680px]">
          <h1 className="font-fraunces text-[34px] sm:text-[42px] leading-[1.15] mb-6">
            {wpis.tytul}
          </h1>

          {/* Odpowiedź przed kontekstem. To ten akapit cytują modele. */}
          {blad ? (
            <p className="text-[18px] leading-[1.7] text-[#6A5C70] border-l-2 border-[#E2D5CA] pl-5 mb-6">
              Nie udało się teraz odczytać cen z katalogu. Reszta wpisu jest aktualna, a widełki
              pokażemy, gdy katalog znów odpowie.
            </p>
          ) : statystyki === null ? (
            <p className="text-[18px] leading-[1.7] text-[#6A5C70] border-l-2 border-[#E2D5CA] pl-5 mb-6">
              Żaden obiekt w katalogu nie podał jeszcze ceny na tę okazję, więc nie pokazujemy
              widełek. Wystaw bezpłatne zlecenie, a wyceny przyjdą wprost od lokali z okolicy.
            </p>
          ) : (
            <p className="text-[19px] leading-[1.65] mb-6">
              Środkowa oferta w katalogu Gościnnie to{" "}
              <strong className="font-semibold">{zlote(statystyki.mediana)} za osobę</strong>, czyli
              około {zlote(kosztPrzyjecia(statystyki, gosci).mediana)} za przyjęcie dla {gosci}{" "}
              gości. Widełki biegną od {zlote(statystyki.najtanszy)} do{" "}
              {zlote(statystyki.najdrozszy)} za osobę. Policzone z {statystyki.zCena}{" "}
              {odmiana(statystyki.zCena, "obiektu", "obiektów", "obiektów")}, które podały cenę,
              stan na {wpis.zaktualizowano}.
            </p>
          )}

          <p className="text-[17px] leading-[1.7] text-[#241C2B] mb-10">{wpis.wstep}</p>

          {statystyki !== null && !blad && (
            <section className="mb-12">
              <h2 className="font-fraunces text-[26px] mb-4">Ile to kosztuje w praktyce</h2>
              <div className="overflow-x-auto rounded-[14px] border border-[#E2D5CA]">
                <table className="w-full border-collapse bg-[#F2E9E2] text-[15px]">
                  <caption className="sr-only">
                    Koszt przyjęcia według liczby gości i poziomu cenowego
                  </caption>
                  <thead>
                    <tr className="bg-[#241C2B] text-[#FBF7F4] text-left">
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Gości
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold text-right">
                        Najtaniej
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold text-right">
                        Środkowa oferta
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold text-right">
                        Najdrożej
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {GRUPY_GOSCI.map((ilu) => {
                      const koszt = kosztPrzyjecia(statystyki, ilu);
                      return (
                        <tr key={ilu} className="border-t border-[#E2D5CA]">
                          <th scope="row" className="px-4 py-3 text-left font-semibold">
                            {ilu}
                          </th>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {zlote(koszt.najtanszy)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold">
                            {zlote(koszt.mediana)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {zlote(koszt.najdrozszy)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[13px] text-[#6A5C70] mt-3">
                Policzone z {statystyki.zCena}{" "}
                {odmiana(statystyki.zCena, "obiektu", "obiektów", "obiektów")} z ceną, spośród{" "}
                {statystyki.obiektow}{" "}
                {odmiana(statystyki.obiektow, "obiektu", "obiektów", "obiektów")}{" "}
                {odmiana(statystyki.obiektow, "pasującego", "pasujących", "pasujących")} na tę
                okazję. Cena za osobę, bez alkoholu i noclegu.
              </p>
            </section>
          )}

          {wpis.akapity.map((akapit) => (
            <p key={akapit.slice(0, 40)} className="text-[17px] leading-[1.75] mb-5">
              {akapit}
            </p>
          ))}

          <section className="mt-12 mb-12">
            <h2 className="font-fraunces text-[26px] mb-5">Na co rozkłada się budżet</h2>
            <ul className="flex flex-col gap-4">
              {pozycje.map((pozycja) => (
                <li
                  key={pozycja.nazwa}
                  className="rounded-[14px] border border-[#E2D5CA] bg-white/60 px-5 py-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                    <span className="font-semibold text-[17px]">
                      {pozycja.trasa === null ? (
                        pozycja.nazwa
                      ) : (
                        <Link href={pozycja.trasa} className="text-[#8A5405] underline">
                          {pozycja.nazwa}
                        </Link>
                      )}
                    </span>
                    <span className="text-[14px] text-[#6A5C70]">{pozycja.udzial}</span>
                  </div>
                  <p className="text-[15px] leading-[1.6] text-[#241C2B]">{pozycja.uwaga}</p>
                </li>
              ))}
            </ul>
          </section>

          {miasta.length > 0 && (
            <section className="mb-12">
              <h2 className="font-fraunces text-[26px] mb-4">Sprawdź ceny u siebie</h2>
              <div className="flex flex-wrap gap-2">
                {miasta.map((miasto) => (
                  <Link
                    key={miasto.trasa}
                    href={miasto.trasa}
                    className="rounded-full border border-[#E2D5CA] bg-[#E7EDE7] px-4 py-2 text-[14px] text-[#241C2B] hover:border-[#5E7360]"
                  >
                    {miasto.nazwa}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {wyjscie !== null && (
            <section className="rounded-[18px] bg-[#241C2B] text-[#FBF7F4] px-6 py-8 mb-12">
              <h2 className="font-fraunces text-[24px] mb-3">{wyjscie.tekst}</h2>
              <p className="text-[15px] leading-[1.65] text-[#D8CEDC] mb-6">
                Jedno zgłoszenie trafia do wolnych firm z okolicy. Twoje dane zobaczy tylko ta,
                którą sam wybierzesz, a za serwis nie płacisz nigdy.
              </p>
              <Link
                href={wyjscie.trasa}
                className="inline-block rounded-full bg-[#F0A62E] px-6 py-3 font-semibold text-[#241C2B]"
              >
                Opisz wydarzenie
              </Link>
            </section>
          )}

          <section>
            <h2 className="font-fraunces text-[26px] mb-5">Najczęstsze pytania</h2>
            <dl className="flex flex-col gap-6">
              {wpis.faq.map((pytanie) => (
                <div key={pytanie.pytanie}>
                  <dt className="font-semibold text-[17px] mb-2">{pytanie.pytanie}</dt>
                  <dd className="text-[16px] leading-[1.7] text-[#241C2B]">{pytanie.odpowiedz}</dd>
                </div>
              ))}
            </dl>
          </section>

          <footer className="mt-12 border-t border-[#E2D5CA] pt-5 text-[13px] text-[#6A5C70]">
            Zaktualizowano {wpis.zaktualizowano}.{" "}
            {statystyki !== null && !blad
              ? `Liczby policzone z ${statystyki.zCena} ${odmiana(statystyki.zCena, "obiektu", "obiektów", "obiektów")} w katalogu.`
              : "Liczby pojawią się, gdy lokale podadzą ceny na tę okazję."}
          </footer>
        </div>
      </div>
    </article>
  );
}
