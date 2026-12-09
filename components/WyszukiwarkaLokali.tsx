import Link from "next/link";
import { PoleMiejscowosci } from "@/components/PoleMiejscowosci";
import { pobierzOkazje } from "@/content/okazje";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { BUDZETY_ZA_OSOBE, type KryteriaLokali, PARAMETRY, PROMIENIE_KM } from "@/lib/wyszukiwanie";

interface WyszukiwarkaLokaliProps {
  kryteria: KryteriaLokali;
  /** Na stronie głównej formularz jest większy niż w pasku nad listą. */
  wariant?: "hero" | "pasek";
}

const ETYKIETA = "text-[12px] text-[#6A5C70]";
// 16 px, bo przy mniejszej czcionce iOS sam powieksza strone przy wejsciu
// w pole. min-h-[32px] robi z pola cel dotykowy.
const POLE =
  "text-[15.5px] font-semibold text-[#241C2B] bg-transparent border-0 p-0 w-full min-h-[32px] focus:outline-none";

/**
 * Zwykły formularz GET. Bez JavaScriptu wpisane wartości trafiają do adresu,
 * a serwer filtruje listę. Stan wyszukiwarki żyje w adresie, nie w pamięci.
 */
export function WyszukiwarkaLokali({ kryteria, wariant = "pasek" }: WyszukiwarkaLokaliProps) {
  const duzy = wariant === "hero";
  const tylkoNaSzerokim = duzy ? "hidden lg:flex " : "";

  return (
    <>
      <form
        action="/lokale"
        method="get"
        className={`border-[1.5px] border-[#D9CCC2] rounded-[16px] bg-white flex flex-col lg:flex-row items-stretch shadow-sm ${
          duzy ? "max-w-[980px]" : ""
        }`}
      >
        {kryteria.udogodnienia.map((u) => (
          <input key={u} type="hidden" name={PARAMETRY.udogodnienie} value={u} />
        ))}
        {kryteria.cechySal.map((c) => (
          <input key={c} type="hidden" name={PARAMETRY.cechaSali} value={c} />
        ))}
        {!duzy && kryteria.termin ? (
          <input type="hidden" name={PARAMETRY.termin} value={kryteria.termin} />
        ) : null}

        <div
          className={`${duzy ? "grow" : "w-full lg:w-[175px] shrink-0"} flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
        >
          <label className={ETYKIETA} htmlFor="szukaj-rodzaj">
            Rodzaj
          </label>
          <select
            id="szukaj-rodzaj"
            name={PARAMETRY.rodzaj}
            defaultValue={kryteria.rodzaj ?? ""}
            className={POLE}
          >
            <option value="">Dowolny</option>
            {pobierzRodzajeLokali().map((rodzaj) => (
              <option key={rodzaj.slug} value={rodzaj.slug}>
                {rodzaj.nazwa}
              </option>
            ))}
          </select>
        </div>

        {/*
          Okazja obok rodzaju, nie w pigułkach pod paskiem.

          Rodzaj lokalu i okazja to dwa pytania o to samo z dwóch stron
          („czego szukasz” i „po co”), a człowiek zwykle zna odpowiedź tylko
          na jedno z nich. Zepchnięcie okazji do filtrów dodatkowych znaczyło
          w praktyce, że katalog pokazywał klub na stypę i obiekt bez wesel
          na wesele, bo nikt tego nie zawężał.
        */}
        <div
          className={`${tylkoNaSzerokim}${duzy ? "grow px-5" : "w-full lg:w-[165px] shrink-0 px-4"} flex flex-col justify-center gap-1 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
        >
          <label className={ETYKIETA} htmlFor="szukaj-okazja">
            Okazja
          </label>
          <select
            id="szukaj-okazja"
            name={PARAMETRY.okazja}
            defaultValue={kryteria.okazja ?? ""}
            className={POLE}
          >
            <option value="">Dowolna</option>
            {pobierzOkazje().map((okazja) => (
              <option key={okazja.slug} value={okazja.slug}>
                {okazja.nazwa}
              </option>
            ))}
          </select>
        </div>

        <div
          className={`grow flex flex-col justify-center gap-1 ${duzy ? "px-5" : "px-4"} py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
        >
          <PoleMiejscowosci
            nazwaPola={PARAMETRY.miejscowosc}
            wartoscPoczatkowa={kryteria.miejscowosc ?? ""}
            klasaEtykiety={ETYKIETA}
            klasaPola={POLE}
          />
        </div>

        <div
          className={`${tylkoNaSzerokim}w-full lg:w-[118px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
        >
          <label className={ETYKIETA} htmlFor="szukaj-promien">
            W promieniu
          </label>
          <select
            id="szukaj-promien"
            name={PARAMETRY.promien}
            defaultValue={String(kryteria.promienKm)}
            className={POLE}
          >
            {PROMIENIE_KM.map((km) => (
              <option key={km} value={km}>
                {km === 0 ? "tylko tu" : `${km} km`}
              </option>
            ))}
          </select>
        </div>

        <div
          className={`${tylkoNaSzerokim}w-full lg:w-[108px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
        >
          <label className={ETYKIETA} htmlFor="szukaj-goscie">
            Goście
          </label>
          <input
            id="szukaj-goscie"
            name={PARAMETRY.goscie}
            type="number"
            min="1"
            inputMode="numeric"
            defaultValue={kryteria.goscie ?? ""}
            placeholder="ile osób"
            className={POLE}
          />
        </div>

        {duzy ? (
          <div
            className={`${tylkoNaSzerokim}w-full lg:w-[155px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]`}
          >
            <label className={ETYKIETA} htmlFor="szukaj-termin">
              Termin
            </label>
            <input
              id="szukaj-termin"
              name={PARAMETRY.termin}
              type="date"
              defaultValue={kryteria.termin ?? ""}
              className={POLE}
            />
          </div>
        ) : (
          <div className="w-full lg:w-[140px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]">
            <label className={ETYKIETA} htmlFor="szukaj-cena-do">
              Budżet / os.
            </label>
            <select
              id="szukaj-cena-do"
              name={PARAMETRY.cenaDo}
              defaultValue={kryteria.cenaDoZl ? String(kryteria.cenaDoZl) : ""}
              className={POLE}
            >
              <option value="">Dowolny</option>
              {BUDZETY_ZA_OSOBE.map((kwota) => (
                <option key={kwota} value={kwota}>
                  do {kwota} zł
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="submit"
          className={`shrink-0 text-[15.5px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 cursor-pointer rounded-b-[14px] lg:rounded-b-none lg:rounded-r-[14px] ${
            duzy ? "px-9 py-4" : "px-6 py-3.5"
          }`}
        >
          Pokaż miejsca
        </button>
      </form>
      {duzy ? (
        <p className="lg:hidden m-0 mt-2.5">
          <Link
            href="/lokale"
            className="inline-flex min-h-[44px] items-center text-[14px] text-[#55485A] underline underline-offset-4 hover:text-[#241C2B]"
          >
            Więcej filtrów: promień, liczba gości, budżet i udogodnienia
          </Link>
        </p>
      ) : null}
    </>
  );
}
