import { zlote } from "@/content/format";
import { pobierzOkazje_ } from "@/content/okazje";
import type { Jedzenie } from "@/lib/db/queries/katalog";
import type { PakietMenu } from "@/lib/db/queries/menu";

/**
 * Sekcja „Jedzenie i picie” na profilu lokalu.
 *
 * PO CO ODDZIELNIE OD CENY OBIEKTU. Bo `companies.price_from` jest jedną
 * liczbą na cały obiekt, a wesele kosztuje tam 420 zł od osoby, stypa 90 zł,
 * a wynajem samej sali 1200 zł za dzień. Jedna liczba nie opisze tych trzech
 * i w każdym z trzech przypadków wprowadza klienta w błąd. Pakiet mówi, ile
 * kosztuje i co w tym jest.
 *
 * Sekcja nie pokazuje się, gdy nie ma czego pokazać: ani pakietu, ani jednej
 * odpowiedzi o diety. Profil mówi, co wiadomo, a nie wylicza braków.
 */
export function JedzenieLokalu({
  pakiety,
  jedzenie,
}: {
  pakiety: readonly PakietMenu[];
  jedzenie: Jedzenie;
}) {
  const diety = [
    jedzenie.wegetarianskie === true ? "dania wegetariańskie" : null,
    jedzenie.weganskie === true ? "dania wegańskie" : null,
    jedzenie.bezglutenowe === true ? "menu bezglutenowe" : null,
    jedzenie.dlaDzieci === true ? "menu dla dzieci" : null,
    jedzenie.wlasnyTort === true ? "własny tort dozwolony" : null,
  ].filter((d): d is string => d !== null);

  const catering =
    jedzenie.cateringNaZewnatrz === true
      ? jedzenie.cateringZasiegKm === null
        ? "Obsługujemy też imprezy u klienta."
        : `Obsługujemy też imprezy u klienta, w promieniu ${jedzenie.cateringZasiegKm} km.`
      : null;

  if (pakiety.length === 0 && diety.length === 0 && catering === null) return null;

  return (
    <section className="mt-10">
      <h2 className="m-0 mb-4 font-fraunces font-medium text-[24px]">Jedzenie i picie</h2>

      {pakiety.length > 0 ? (
        <ul className="m-0 mb-4 p-0 list-none flex flex-col gap-3">
          {pakiety.map((pakiet) => (
            <li
              key={pakiet.nazwa}
              className="border border-[#E2D5CA] rounded-[16px] bg-white p-5 flex flex-col gap-1.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="m-0 font-fraunces font-medium text-[19px]">
                  {pakiet.nazwa}
                  {pakiet.okazja === null ? null : (
                    <span className="ml-2 text-[14px] font-normal text-[#6A5C70]">
                      {pobierzOkazje_(pakiet.okazja)?.nazwa ?? pakiet.okazja}
                    </span>
                  )}
                </h3>
                <span className="font-fraunces text-[19px] font-medium">
                  {zlote(pakiet.cenaOdOsoby)}
                  <span className="ml-1 text-[14px] font-normal text-[#6A5C70]">od osoby</span>
                </span>
              </div>
              {pakiet.sklad ? (
                <p className="m-0 text-[15px] leading-[1.6] text-[#3E3344]">{pakiet.sklad}</p>
              ) : null}
              {pakiet.minOsob === null ? null : (
                <p className="m-0 text-[14px] text-[#6A5C70]">Od {pakiet.minOsob} osób.</p>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {diety.length > 0 ? (
        <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
          {diety.map((dieta) => (
            <li
              key={dieta}
              className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5"
            >
              {dieta}
            </li>
          ))}
        </ul>
      ) : null}

      {catering === null ? null : (
        <p className="m-0 mt-3 text-[15px] leading-[1.6] text-[#3E3344]">{catering}</p>
      )}
    </section>
  );
}
