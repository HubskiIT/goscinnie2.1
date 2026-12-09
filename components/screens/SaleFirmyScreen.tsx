"use client";

import { useActionState, useState } from "react";
import { BladPola, idBledu, maBlad } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { cechySali, nazwaCechySali } from "@/content/wyposazenie-sal";
import { dodajSale, zdejmijSale } from "@/lib/akcje/sale";
import type { Sala } from "@/lib/db/queries/sale";
import { STAN_POCZATKOWY, wartoscPola } from "@/lib/formularze";

type SalaWPanelu = Sala & { id: string };

interface Props {
  sale: readonly SalaWPanelu[];
}

const KLASA_POLA =
  "w-full border border-[#D9CCC2] rounded-[12px] bg-white px-4 py-3 text-[15px] text-[#241C2B]";
const KLASA_ETYKIETY = "text-[14px] font-semibold text-[#3E3344]";
const PRZYCISK =
  "inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-5 py-3 border-0 cursor-pointer";
const PRZYCISK_OBRYS =
  "inline-block text-[15px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[12px] px-5 py-2.5 hover:bg-[#241C2B] hover:text-white transition-colors bg-white cursor-pointer";

/** Pytania o wyposażenie, w kolejności, w jakiej czyta je organizator. */
const PTASZKI: ReadonlyArray<{ nazwa: string; etykieta: string }> = [
  { nazwa: "swiatloDzienne", etykieta: "Światło dzienne" },
  { nazwa: "klimatyzacja", etykieta: "Klimatyzacja" },
  { nazwa: "parkiet", etykieta: "Parkiet do tańca" },
  { nazwa: "scena", etykieta: "Scena lub podest" },
  { nazwa: "osobneWejscie", etykieta: "Osobne wejście" },
  { nazwa: "rzutnik", etykieta: "Rzutnik" },
  { nazwa: "ekran", etykieta: "Ekran" },
  { nazwa: "naglosnienie", etykieta: "Nagłośnienie" },
  { nazwa: "mikrofonBezprzewodowy", etykieta: "Mikrofon bezprzewodowy" },
  { nazwa: "flipchart", etykieta: "Flipchart" },
  { nazwa: "wifi", etykieta: "Wi-fi dla gości" },
  { nazwa: "zaciemnienie", etykieta: "Zaciemnienie" },
  { nazwa: "oswietlenieSceniczne", etykieta: "Oświetlenie sceniczne" },
];

const POJEMNOSCI: ReadonlyArray<{ nazwa: string; etykieta: string; podpowiedz: string }> = [
  { nazwa: "miejscPrzyStolach", etykieta: "Przy stołach", podpowiedz: "np. 120" },
  { nazwa: "miejscNaStojaco", etykieta: "Na stojąco", podpowiedz: "np. 200" },
  { nazwa: "miejscTeatralnie", etykieta: "Teatralnie", podpowiedz: "np. 160" },
  { nazwa: "miejscSzkolnie", etykieta: "Szkolnie", podpowiedz: "np. 60" },
  { nazwa: "miejscPodkowa", etykieta: "W podkowie", podpowiedz: "np. 30" },
];

/**
 * Sale obiektu w panelu firmy.
 *
 * PO CO OSOBNA STRONA, A NIE KROK KREATORA. Kreator przechodzi się raz,
 * a sale zmieniają się przez lata: dochodzi namiot na lato, znika salka
 * po remoncie. Krok kreatora kazałby wracać do rejestracji firmy, żeby
 * dopisać salę, i tam by ich nikt nie szukał.
 *
 * Trzy stany, zgodnie z CLAUDE.md: lista sal, stan pusty mówiący co zrobić
 * i komunikat błędu z akcji serwerowej nad formularzem.
 */
export function SaleFirmyScreen({ sale }: Props) {
  const [stan, akcja, czeka] = useActionState(dodajSale, STAN_POCZATKOWY);
  const [stanZdjecia, akcjaZdjecia, czekaZdjecie] = useActionState(zdejmijSale, STAN_POCZATKOWY);

  /*
   * Formularz schowany, dopóki ktoś nie kliknie „Dodaj salę”, tak samo jak
   * przy imprezach. Lokal wchodzi tu zwykle sprawdzić, co ma opisane,
   * a formularz na dwadzieścia pól otwarty od razu spycha listę pod ekran.
   */
  const [otwarty, setOtwarty] = useState(false);

  return (
    <div className="px-6 sm:px-12 md:px-[130px] py-10 max-w-[900px]">
      <h1 className="m-0 mb-2 font-fraunces font-normal text-[34px] tracking-tight">
        Sale i przestrzenie
      </h1>
      <p className="m-0 mb-7 text-[16px] leading-[1.6] text-[#3E3344] max-w-[62ch]">
        To, co wynajmujesz w swoim obiekcie. Każda sala ma własną pojemność i wyposażenie, więc
        klient szukający sali na czterdzieści osób znajdzie Cię także wtedy, gdy największa mieści
        czterysta.
      </p>

      <KomunikatFormularza stan={stanZdjecia} />

      {sale.length === 0 ? (
        <section className="mb-7 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8">
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[20px]">
            Nie masz jeszcze opisanej żadnej sali
          </h2>
          <p className="m-0 mb-5 text-[15px] leading-[1.7] text-[#6A5C70] max-w-[60ch]">
            Dopóki jej nie ma, Twój obiekt wypada z wyszukiwania po liczbie gości i po wyposażeniu,
            a klient widzi tylko jedną liczbę z karty. Opisanie pierwszej sali zajmuje minutę:
            wystarczy nazwa i pojemność.
          </p>
          <button type="button" onClick={() => setOtwarty(true)} className={PRZYCISK}>
            Dodaj pierwszą salę
          </button>
        </section>
      ) : (
        <ul className="m-0 mb-7 p-0 list-none flex flex-col gap-3">
          {sale.map((sala) => (
            <li
              key={sala.id}
              className="border border-[#E2D5CA] rounded-[16px] bg-white p-5 flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="m-0 font-fraunces font-medium text-[19px]">{sala.nazwa}</h2>
                {sala.metraz === null ? null : (
                  <span className="text-[14px] text-[#6A5C70]">{sala.metraz} m²</span>
                )}
              </div>

              <p className="m-0 text-[15px] text-[#3E3344]">
                {opisPojemnosci(sala) ?? "Pojemność nieuzupełniona."}
              </p>

              {cechySali(sala).length > 0 ? (
                <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
                  {cechySali(sala).map((slug) => (
                    <li
                      key={slug}
                      className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5"
                    >
                      {nazwaCechySali(slug)}
                    </li>
                  ))}
                </ul>
              ) : null}

              <form action={akcjaZdjecia} className="mt-1">
                <input type="hidden" name="id" value={sala.id} />
                <button
                  type="submit"
                  disabled={czekaZdjecie}
                  className="text-[14px] text-[#8A3B1E] bg-transparent border-0 p-0 cursor-pointer underline underline-offset-4 disabled:opacity-60"
                >
                  Zdejmij z profilu
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {sale.length > 0 && !otwarty ? (
        <button type="button" onClick={() => setOtwarty(true)} className={PRZYCISK_OBRYS}>
          Dodaj kolejną salę
        </button>
      ) : null}

      {otwarty ? (
        <section className="mt-2 border border-[#E2D5CA] rounded-[18px] bg-white p-6">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[22px]">Nowa sala</h2>

          <KomunikatFormularza stan={stan} />

          <form action={akcja} className="flex flex-col gap-5">
            <div>
              <label className={KLASA_ETYKIETY} htmlFor="sala-nazwa">
                Nazwa sali
              </label>
              <input
                id="sala-nazwa"
                name="nazwa"
                defaultValue={wartoscPola(stan, "nazwa")}
                placeholder="np. Sala Biała"
                aria-invalid={maBlad(stan, "nazwa")}
                aria-describedby={idBledu("nazwa")}
                className={`${KLASA_POLA} mt-1.5`}
              />
              <BladPola stan={stan} pole="nazwa" />
              <p className="m-0 mt-1.5 text-[13px] text-[#6A5C70]">
                Przy jednej sali wystarczy „Sala główna”.
              </p>
            </div>

            <fieldset className="m-0 p-0 border-0">
              <legend className={`${KLASA_ETYKIETY} p-0`}>Ile osób, w jakim ustawieniu</legend>
              <p className="m-0 mt-1 mb-2.5 text-[13px] text-[#6A5C70]">
                Wypełnij te, które znasz. Ta sama sala mieści inaczej przy stołach, a inaczej
                teatralnie, i klient pyta tylko o swoje ustawienie.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {POJEMNOSCI.map((pole) => (
                  <div key={pole.nazwa}>
                    <label className="text-[13px] text-[#6A5C70]" htmlFor={`sala-${pole.nazwa}`}>
                      {pole.etykieta}
                    </label>
                    <input
                      id={`sala-${pole.nazwa}`}
                      name={pole.nazwa}
                      inputMode="numeric"
                      defaultValue={wartoscPola(stan, pole.nazwa)}
                      placeholder={pole.podpowiedz}
                      aria-invalid={maBlad(stan, pole.nazwa)}
                      aria-describedby={idBledu(pole.nazwa)}
                      className={`${KLASA_POLA} mt-1`}
                    />
                    <BladPola stan={stan} pole={pole.nazwa} />
                  </div>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { nazwa: "metraz", etykieta: "Metraż (m²)", podpowiedz: "np. 180" },
                { nazwa: "dzieliSieNa", etykieta: "Dzieli się na (części)", podpowiedz: "np. 3" },
                { nazwa: "wysokoscCm", etykieta: "Wysokość (cm)", podpowiedz: "np. 320" },
              ].map((pole) => (
                <div key={pole.nazwa}>
                  <label className="text-[13px] text-[#6A5C70]" htmlFor={`sala-${pole.nazwa}`}>
                    {pole.etykieta}
                  </label>
                  <input
                    id={`sala-${pole.nazwa}`}
                    name={pole.nazwa}
                    inputMode="numeric"
                    defaultValue={wartoscPola(stan, pole.nazwa)}
                    placeholder={pole.podpowiedz}
                    aria-invalid={maBlad(stan, pole.nazwa)}
                    aria-describedby={idBledu(pole.nazwa)}
                    className={`${KLASA_POLA} mt-1`}
                  />
                  <BladPola stan={stan} pole={pole.nazwa} />
                </div>
              ))}
            </div>

            <fieldset className="m-0 p-0 border-0">
              <legend className={`${KLASA_ETYKIETY} p-0`}>Co jest w sali</legend>
              <p className="m-0 mt-1 mb-2.5 text-[13px] text-[#6A5C70]">
                Zaznacz to, co jest. Każda zaznaczona pozycja to jeden filtr, w którym się pokażesz,
                i jeden telefon mniej z pytaniem.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {PTASZKI.map((pole) => (
                  <label key={pole.nazwa} className="flex items-center gap-2.5 text-[15px]">
                    <input type="checkbox" name={pole.nazwa} className="w-4 h-4" />
                    {pole.etykieta}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={czeka} className={`${PRZYCISK} disabled:opacity-60`}>
                {czeka ? "Zapisuję..." : "Zapisz salę"}
              </button>
              <button type="button" onClick={() => setOtwarty(false)} className={PRZYCISK_OBRYS}>
                Anuluj
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}

/** Pojemności jednym zdaniem, bez pustych miejsc po nieuzupełnionych. */
function opisPojemnosci(sala: Sala): string | null {
  const czesci = [
    sala.miejscPrzyStolach === null ? null : `${sala.miejscPrzyStolach} przy stołach`,
    sala.miejscNaStojaco === null ? null : `${sala.miejscNaStojaco} na stojąco`,
    sala.miejscTeatralnie === null ? null : `${sala.miejscTeatralnie} teatralnie`,
    sala.miejscSzkolnie === null ? null : `${sala.miejscSzkolnie} szkolnie`,
    sala.miejscPodkowa === null ? null : `${sala.miejscPodkowa} w podkowie`,
  ].filter((c): c is string => c !== null);

  return czesci.length === 0 ? null : `${czesci.join(", ")} osób.`;
}
