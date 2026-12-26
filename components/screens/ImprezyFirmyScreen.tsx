"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { BladPola, idBledu, maBlad } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { PytaniaPomocnicze, type PytaniePomocnicze } from "@/components/PytaniaPomocnicze";
import { ZdjeciaImprezy } from "@/components/ZdjeciaImprezy";
import { dataDluga } from "@/content/format";
import { MAKS_ZNAKOW_INNEJ_OKAZJI, OKAZJA_INNA, OKAZJE_IMPREZ } from "@/content/okazje";
import { dodajImpreze, wycofajImprezeAkcja } from "@/lib/akcje/imprezy";
import type { ImprezaWPanelu } from "@/lib/db/queries/imprezy";
import { STAN_POCZATKOWY } from "@/lib/formularze";

export type ImprezaNaLiscie = Omit<ImprezaWPanelu, "zdjecia"> & {
  zdjecia: { id: string; adres: string }[];
};

interface Props {
  imprezy: readonly ImprezaNaLiscie[];
}

const KLASA_POLA =
  "w-full border border-[#D9CCC2] rounded-[12px] bg-white px-4 py-3 text-[15px] text-[#241C2B]";
const KLASA_ETYKIETY = "text-[14px] font-semibold text-[#3E3344]";

const PYTANIA_IMPREZY: readonly PytaniePomocnicze[] = [
  {
    klucz: "wcenie",
    etykieta: "Co w cenie biletu",
    opcje: [
      "Kolacja serwowana",
      "Bufet ciepły i zimny",
      "DJ / muzyka na żywo",
      "Open bar",
      "Powitalny kieliszek",
    ],
  },
  {
    klucz: "charakter",
    etykieta: "Charakter / dress code",
    opcje: ["Elegancki / wieczorowy", "Swobodny", "Tematyczny / przebrania"],
  },
];

export function ImprezyFirmyScreen({ imprezy }: Props) {
  const [stan, akcja, czeka] = useActionState(dodajImpreze, STAN_POCZATKOWY);
  const [wysyla, startTransition] = useTransition();
  const blokujWysylke = czeka || wysyla;
  const [stanWycofania, wycofaj, wycofuje] = useActionState(wycofajImprezeAkcja, STAN_POCZATKOWY);
  /* Identyfikator poprawianej imprezy; pusty przy dodawaniu nowej. */
  const [edytowana, setEdytowana] = useState<string | null>(null);

  /*
   * Formularz schowany, dopóki ktoś nie kliknie „Dodaj imprezę”.
   *
   * Lokal wchodzi tu zwykle po to, żeby sprawdzić, co już zapowiedział,
   * a nie żeby dodać kolejną. Formularz na dwanaście pól otwarty od razu
   * spycha listę pod ekran i zamienia stronę „twoje imprezy” w stronę
   * „dodaj imprezę”.
   */
  const [otwartyFormularz, setOtwarty] = useState(false);
  const [nazwa, setNazwa] = useState("");
  const [okazja, setOkazja] = useState("");
  const [innaOkazja, setInnaOkazja] = useState("");
  const [data, setData] = useState("");
  const [godzinaOd, setGodzinaOd] = useState("");
  const [godzinaDo, setGodzinaDo] = useState("");
  const [wstep, setWstep] = useState("");
  const [cenaBiletu, setCenaBiletu] = useState("");
  const [opis, setOpis] = useState("");
  const [dlaDoroslych, setDlaDoroslych] = useState(false);

  const wyczysc = useCallback(() => {
    setEdytowana(null);
    setNazwa("");
    setOkazja("");
    setInnaOkazja("");
    setData("");
    setGodzinaOd("");
    setGodzinaDo("");
    setWstep("");
    setCenaBiletu("");
    setOpis("");
    setDlaDoroslych(false);
  }, []);

  useEffect(() => {
    if (stan.status === "informacja" && stan.waga !== "ostrzezenie") {
      setOtwarty(false);
      wyczysc();
    }
  }, [stan, wyczysc]);

  const popraw = (impreza: ImprezaNaLiscie) => {
    setEdytowana(impreza.id);
    setNazwa(impreza.nazwa);
    setOkazja(impreza.innaOkazja ? OKAZJA_INNA.slug : impreza.okazjaSlug);
    setInnaOkazja(impreza.innaOkazja ?? "");
    setData(impreza.data);
    setGodzinaOd(impreza.godzinaOd.slice(0, 5));
    setGodzinaDo(impreza.godzinaDo?.slice(0, 5) ?? "");
    setWstep(impreza.cenaBiletuGrosze === null ? "wolny" : "bilet");
    setCenaBiletu(impreza.cenaBiletuGrosze === null ? "" : String(impreza.cenaBiletuGrosze / 100));
    setOpis(impreza.opis);
    setDlaDoroslych(impreza.dlaDoroslych);
    setOtwarty(true);
  };

  return (
    <main className="w-full max-w-[1100px] mx-auto px-6 sm:px-12 pt-12 pb-20 bg-[#FBF7F4] text-[#241C2B]">
      <h1 className="m-0 mb-2.5 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
        Twoje imprezy
      </h1>
      <p className="m-0 mb-8 text-[17px] leading-[1.6] text-[#3E3344] max-w-[70ch]">
        Zapowiedzi, które organizujesz w swoim lokalu. Każda trafia do sprawdzenia, zanim pokaże się
        w zapowiedziach.
      </p>

      <KomunikatFormularza stan={stan} />
      <KomunikatFormularza stan={stanWycofania} />

      {imprezy.length === 0 ? (
        <p className="m-0 mt-6 mb-8 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] leading-[1.7] text-[#6A5C70]">
          Nie zapowiedziałeś jeszcze żadnej imprezy.
        </p>
      ) : (
        <ul className="m-0 mt-6 mb-8 list-none p-0 flex flex-col gap-3">
          {imprezy.map((impreza) => (
            <li
              key={impreza.id}
              className="border border-[#E2D5CA] rounded-[16px] bg-white p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="font-fraunces text-[20px] font-medium">{impreza.nazwa}</div>
                <div className="text-[14px] text-[#6A5C70] mt-0.5">
                  {impreza.okazja} &nbsp;·&nbsp; {dataDluga(impreza.data)} od{" "}
                  {impreza.godzinaOd.slice(0, 5)}
                </div>
              </div>

              {impreza.zaakceptowana ? (
                <Link
                  href={`/imprezy/${impreza.slug}`}
                  className="text-[14px] font-semibold text-[#8A5405] underline"
                >
                  Zobacz zapowiedź
                </Link>
              ) : (
                /*
                 * Stan oczekiwania mówi wprost, że impreza istnieje, ale
                 * jej nie widać. Bez tego lokal widzi swoją imprezę u siebie
                 * i nie widzi jej w zapowiedziach, co czyta się jak usterka.
                 */
                <span className="text-[13px] font-semibold text-[#7A3B1E] bg-[#F7E9E2] rounded-[8px] px-3 py-1.5">
                  czeka na sprawdzenie
                </span>
              )}

              <div className="w-full border-t border-[#E2D5CA] pt-3 flex flex-col gap-3">
                <ZdjeciaImprezy impreza={impreza.id} zdjecia={impreza.zdjecia} />
                <div className="flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={() => popraw(impreza)}
                    className="text-[14px] font-semibold text-[#8A5405] underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Popraw
                  </button>
                  <form
                    action={wycofaj}
                    onSubmit={(e) => {
                      if (!window.confirm(`Wycofać imprezę „${impreza.nazwa}”?`))
                        e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="impreza" value={impreza.id} />
                    <button
                      type="submit"
                      disabled={wycofuje}
                      className="text-[14px] font-semibold text-[#7A3B1E] underline bg-transparent border-0 p-0 cursor-pointer disabled:opacity-60"
                    >
                      Wycofaj
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {otwartyFormularz ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const dane = new FormData(e.currentTarget);
            startTransition(() => {
              akcja(dane);
            });
          }}
          className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 flex flex-col gap-5"
        >
          <h2 className="m-0 font-fraunces font-medium text-[24px]">
            {edytowana ? "Popraw imprezę" : "Nowa impreza"}
          </h2>
          {edytowana ? <input type="hidden" name="impreza" value={edytowana} /> : null}

          <div className="flex flex-col gap-2">
            <label htmlFor="i-nazwa" className={KLASA_ETYKIETY}>
              Nazwa
            </label>
            <input
              id="i-nazwa"
              name="nazwa"
              type="text"
              required
              maxLength={120}
              value={nazwa}
              onChange={(e) => setNazwa(e.currentTarget.value)}
              placeholder="np. Sylwester w stodole"
              aria-invalid={maBlad(stan, "nazwa")}
              aria-describedby={maBlad(stan, "nazwa") ? idBledu("nazwa") : undefined}
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="nazwa" />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="i-okazja" className={KLASA_ETYKIETY}>
              Okazja
            </label>
            <select
              id="i-okazja"
              name="okazja"
              required
              value={okazja}
              onChange={(e) => setOkazja(e.currentTarget.value)}
              aria-invalid={maBlad(stan, "okazja")}
              aria-describedby={maBlad(stan, "okazja") ? idBledu("okazja") : undefined}
              className={KLASA_POLA}
            >
              <option value="">Wybierz okazję</option>
              {OKAZJE_IMPREZ.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.nazwa}
                </option>
              ))}
              <option value={OKAZJA_INNA.slug}>{OKAZJA_INNA.nazwa}</option>
            </select>
            <BladPola stan={stan} pole="okazja" />
          </div>

          {okazja === OKAZJA_INNA.slug ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="i-inna" className={KLASA_ETYKIETY}>
                Co to za okazja
              </label>
              <input
                id="i-inna"
                name="innaOkazja"
                type="text"
                required
                maxLength={MAKS_ZNAKOW_INNEJ_OKAZJI}
                value={innaOkazja}
                onChange={(e) => setInnaOkazja(e.currentTarget.value)}
                placeholder="np. bal karnawałowy, walentynki, wieczór jazzowy"
                aria-invalid={maBlad(stan, "innaOkazja")}
                aria-describedby={maBlad(stan, "innaOkazja") ? idBledu("innaOkazja") : undefined}
                className={KLASA_POLA}
              />
              <BladPola stan={stan} pole="innaOkazja" />
            </div>
          ) : null}

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="i-data" className={KLASA_ETYKIETY}>
                Data
              </label>
              <input
                id="i-data"
                name="data"
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.currentTarget.value)}
                aria-invalid={maBlad(stan, "data")}
                aria-describedby={maBlad(stan, "data") ? idBledu("data") : undefined}
                className={KLASA_POLA}
              />
              <BladPola stan={stan} pole="data" />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="i-od" className={KLASA_ETYKIETY}>
                Początek
              </label>
              <input
                id="i-od"
                name="godzinaOd"
                type="time"
                required
                value={godzinaOd}
                onChange={(e) => setGodzinaOd(e.currentTarget.value)}
                aria-invalid={maBlad(stan, "godzinaOd")}
                aria-describedby={maBlad(stan, "godzinaOd") ? idBledu("godzinaOd") : undefined}
                className={KLASA_POLA}
              />
              <BladPola stan={stan} pole="godzinaOd" />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="i-do" className={KLASA_ETYKIETY}>
                Koniec <span className="font-normal text-[#6A5C70]">(opcjonalnie)</span>
              </label>
              <input
                id="i-do"
                name="godzinaDo"
                type="time"
                value={godzinaDo}
                onChange={(e) => setGodzinaDo(e.currentTarget.value)}
                aria-invalid={maBlad(stan, "godzinaDo")}
                aria-describedby={maBlad(stan, "godzinaDo") ? idBledu("godzinaDo") : undefined}
                className={KLASA_POLA}
              />
              <BladPola stan={stan} pole="godzinaDo" />
              <p className="m-0 text-[13px] text-[#6A5C70]">
                Zostaw puste, jeśli gracie do ostatniego gościa albo po północy.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <fieldset
              className="m-0 p-0 border-0 flex flex-col gap-2"
              aria-describedby={maBlad(stan, "wstep") ? idBledu("wstep") : undefined}
            >
              <legend className={`${KLASA_ETYKIETY} p-0 mb-2`}>Wstęp</legend>
              <label className="flex items-center gap-2.5 text-[15px] text-[#3E3344]">
                <input
                  type="radio"
                  name="wstep"
                  value="bilet"
                  required
                  checked={wstep === "bilet"}
                  onChange={() => setWstep("bilet")}
                  className="w-4 h-4"
                />
                Płatny
              </label>
              <label className="flex items-center gap-2.5 text-[15px] text-[#3E3344]">
                <input
                  type="radio"
                  name="wstep"
                  value="wolny"
                  checked={wstep === "wolny"}
                  onChange={() => setWstep("wolny")}
                  className="w-4 h-4"
                />
                Wolny
              </label>
            </fieldset>
            <BladPola stan={stan} pole="wstep" />
            {wstep === "bilet" ? (
              <>
                <label htmlFor="i-cena" className={KLASA_ETYKIETY}>
                  Cena biletu za osobę (zł)
                </label>
                <input
                  id="i-cena"
                  name="cenaBiletu"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step="any"
                  required
                  value={cenaBiletu}
                  onChange={(e) => setCenaBiletu(e.currentTarget.value)}
                  placeholder="np. 350"
                  aria-invalid={maBlad(stan, "cenaBiletu")}
                  aria-describedby={maBlad(stan, "cenaBiletu") ? idBledu("cenaBiletu") : undefined}
                  className={KLASA_POLA}
                />
              </>
            ) : null}
            <BladPola stan={stan} pole="cenaBiletu" />
          </div>

          <div className="flex flex-col gap-3">
            <PytaniaPomocnicze
              tytul="Pytania pomocnicze do opisu imprezy (opcjonalnie)"
              opis="Zaznacz, co goście dostają w cenie. Wybrane punkty dopiszą się do opisu."
              pytania={PYTANIA_IMPREZY}
              onDopisz={(linia) =>
                setOpis((prev) => (prev.trim() ? `${prev.trim()}\n• ${linia}` : `• ${linia}`))
              }
            />
            <label htmlFor="i-opis" className={KLASA_ETYKIETY}>
              Co się będzie działo
            </label>
            <textarea
              id="i-opis"
              name="opis"
              required
              rows={5}
              maxLength={2000}
              value={opis}
              onChange={(e) => setOpis(e.currentTarget.value)}
              placeholder="Kto gra, co w cenie, jak wygląda wieczór."
              aria-invalid={maBlad(stan, "opis")}
              aria-describedby={maBlad(stan, "opis") ? idBledu("opis") : undefined}
              className={KLASA_POLA}
            />
            <BladPola stan={stan} pole="opis" />
          </div>

          <label className="flex items-center gap-2.5 text-[15px] text-[#3E3344]">
            <input
              type="checkbox"
              name="dlaDoroslych"
              checked={dlaDoroslych}
              onChange={(e) => setDlaDoroslych(e.currentTarget.checked)}
              className="w-4 h-4"
            />
            Impreza tylko dla dorosłych
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={blokujWysylke}
              className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 transition-colors border-0 rounded-[12px] px-7 py-3.5 cursor-pointer"
            >
              {blokujWysylke
                ? "Zapisuję..."
                : edytowana
                  ? "Zapisz zmiany"
                  : "Wyślij do sprawdzenia"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOtwarty(false);
                wyczysc();
              }}
              className="text-[15px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer"
            >
              Anuluj
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setOtwarty(true)}
          className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-7 py-3.5 cursor-pointer"
        >
          Dodaj imprezę
        </button>
      )}
    </main>
  );
}
