"use client";

import Link from "next/link";
import { type ReactNode, useActionState, useState, useTransition } from "react";
import { BladPola, idBledu, maBlad } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { PoleMiejscowosci } from "@/components/PoleMiejscowosci";
import { PolePlakatu } from "@/components/PolePlakatu";
import { MAKS_ZNAKOW_INNEJ_OKAZJI, OKAZJA_INNA, OKAZJE_IMPREZ } from "@/content/okazje";
import { zglosImpreze } from "@/lib/akcje/zgloszenia-imprez";
import { STAN_POCZATKOWY, type StanFormularza } from "@/lib/formularze";
import { MAKS_ZNAKOW_MENU } from "@/lib/menu-imprezy";
import { TRASY } from "@/lib/trasy";

const KLASA_POLA =
  "w-full border border-[#D9CCC2] rounded-[12px] bg-white px-4 py-3 text-[16px] text-[#241C2B]";
const KLASA_ETYKIETY = "block text-[14px] font-semibold text-[#3E3344] mb-2";

/**
 * Zgłoszenie imprezy jednym formularzem, bez konta.
 *
 * Pola są te same co w panelu lokalu, plus nazwa lokalu i kontakt. Formularz
 * wysyłamy przez `startTransition`, a nie przez `action`, bo React czyści po
 * akcji pola niekontrolowane, a razem z nimi wybrany plik z plakatem.
 */
export function ZglosImprezeScreen() {
  const [stan, akcja, czeka] = useActionState(zglosImpreze, STAN_POCZATKOWY);
  const [wysyla, startTransition] = useTransition();
  const [okazja, setOkazja] = useState("");
  const [wstep, setWstep] = useState("bilet");
  const blokada = czeka || wysyla;

  if (stan.status === "informacja" && stan.waga !== "ostrzezenie") {
    return (
      <Rama>
        <KomunikatFormularza stan={stan} />
        <p className="m-0 mt-5 text-[15px]">
          <Link href={TRASY.imprezy} className="font-semibold text-[#8A5405] underline">
            Wróć do zapowiedzi imprez
          </Link>
        </p>
      </Rama>
    );
  }

  return (
    <Rama>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const dane = new FormData(e.currentTarget);
          startTransition(() => akcja(dane));
        }}
        className="border border-[#E2D5CA] rounded-[20px] bg-white p-6 sm:p-8 flex flex-col gap-5"
      >
        <KomunikatFormularza stan={stan} />

        {/* Pułapka na roboty: człowiek tego pola nie widzi i nie wypełni. */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="z-adres-firmowy">Zostaw puste</label>
          <input id="z-adres-firmowy" name="adresFirmowy" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Pole stan={stan} pole="nazwaLokalu" etykieta="Nazwa lokalu">
            {(atrybuty) => (
              <input {...atrybuty} type="text" required maxLength={120} className={KLASA_POLA} />
            )}
          </Pole>
          <div>
            <PoleMiejscowosci
              nazwaPola="miejscowosc"
              nazwaPolaId="cityId"
              wartoscPoczatkowa=""
              klasaEtykiety={KLASA_ETYKIETY}
              klasaPola={KLASA_POLA}
            />
            <BladPola stan={stan} pole="cityId" />
          </div>
        </div>

        <Pole stan={stan} pole="nazwa" etykieta="Nazwa imprezy">
          {(atrybuty) => (
            <input
              {...atrybuty}
              type="text"
              required
              maxLength={120}
              placeholder="np. Bal karnawałowy z orkiestrą"
              className={KLASA_POLA}
            />
          )}
        </Pole>

        <div className="grid sm:grid-cols-2 gap-5">
          <Pole stan={stan} pole="okazja" etykieta="Okazja">
            {(atrybuty) => (
              <select
                {...atrybuty}
                required
                value={okazja}
                onChange={(e) => setOkazja(e.currentTarget.value)}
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
            )}
          </Pole>
          {okazja === OKAZJA_INNA.slug ? (
            <Pole stan={stan} pole="innaOkazja" etykieta="Co to za okazja">
              {(atrybuty) => (
                <input
                  {...atrybuty}
                  type="text"
                  required
                  maxLength={MAKS_ZNAKOW_INNEJ_OKAZJI}
                  className={KLASA_POLA}
                />
              )}
            </Pole>
          ) : null}
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          <Pole stan={stan} pole="data" etykieta="Data">
            {(atrybuty) => <input {...atrybuty} type="date" required className={KLASA_POLA} />}
          </Pole>
          <Pole stan={stan} pole="godzinaOd" etykieta="Początek">
            {(atrybuty) => <input {...atrybuty} type="time" required className={KLASA_POLA} />}
          </Pole>
          <Pole
            stan={stan}
            pole="godzinaDo"
            etykieta="Koniec (opcjonalnie)"
            podpowiedz="Po północy zostaw puste."
          >
            {(atrybuty) => <input {...atrybuty} type="time" className={KLASA_POLA} />}
          </Pole>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Pole stan={stan} pole="wstep" etykieta="Wstęp">
            {(atrybuty) => (
              <select
                {...atrybuty}
                value={wstep}
                onChange={(e) => setWstep(e.currentTarget.value)}
                className={KLASA_POLA}
              >
                <option value="bilet">Płatny</option>
                <option value="wolny">Wolny</option>
              </select>
            )}
          </Pole>
          {wstep === "bilet" ? (
            <Pole stan={stan} pole="cenaBiletu" etykieta="Cena za osobę (zł)">
              {(atrybuty) => (
                <input
                  {...atrybuty}
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step="any"
                  required
                  className={KLASA_POLA}
                />
              )}
            </Pole>
          ) : null}
        </div>

        <Pole stan={stan} pole="opis" etykieta="Co się będzie działo">
          {(atrybuty) => (
            <textarea
              {...atrybuty}
              required
              rows={5}
              minLength={20}
              maxLength={2000}
              placeholder="Kto gra, co jest w cenie, jak kupić bilet."
              className={KLASA_POLA}
            />
          )}
        </Pole>

        <Pole
          stan={stan}
          pole="menu"
          etykieta="Menu (opcjonalnie)"
          podpowiedz="Pusta linia rozdziela części. Pierwsza linia części to jej nazwa, każda następna to jedno danie."
        >
          {(atrybuty) => (
            <textarea
              {...atrybuty}
              rows={5}
              maxLength={MAKS_ZNAKOW_MENU}
              placeholder={"Dania główne\nDorsz w sosie paprykowym\n\nDesery\nPanna cotta"}
              className={KLASA_POLA}
            />
          )}
        </Pole>

        <div>
          <PolePlakatu
            id="z-plakat"
            klasaEtykiety="text-[14px] font-semibold text-[#3E3344]"
            klasaPola={KLASA_POLA}
          />
          <BladPola stan={stan} pole="plakat" />
        </div>

        <label className="flex items-center gap-2.5 text-[15px] text-[#3E3344]">
          <input type="checkbox" name="dlaDoroslych" className="w-4 h-4" />
          Impreza tylko dla dorosłych
        </label>

        <div className="border-t border-[#EFE5DD] pt-5 grid sm:grid-cols-2 gap-5">
          <Pole stan={stan} pole="email" etykieta="Twój adres e-mail">
            {(atrybuty) => (
              <input
                {...atrybuty}
                type="email"
                required
                autoComplete="email"
                className={KLASA_POLA}
              />
            )}
          </Pole>
          <Pole stan={stan} pole="telefon" etykieta="Telefon (opcjonalnie)">
            {(atrybuty) => (
              <input
                {...atrybuty}
                type="tel"
                maxLength={30}
                autoComplete="tel"
                className={KLASA_POLA}
              />
            )}
          </Pole>
          <p className="m-0 sm:col-span-2 text-[13px] leading-[1.6] text-[#6A5C70]">
            Adres i telefon służą tylko do kontaktu w sprawie tego zgłoszenia, nie pokazujemy ich na
            stronie. Szczegóły są w{" "}
            <Link href={TRASY.politykaPrywatnosci} className="underline">
              polityce prywatności
            </Link>
            .
          </p>
        </div>

        <button
          type="submit"
          disabled={blokada}
          className="self-start text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 transition-colors border-0 rounded-[12px] px-7 py-4 cursor-pointer"
        >
          {blokada ? "Wysyłam..." : "Zgłoś imprezę"}
        </button>
      </form>
    </Rama>
  );
}

function Rama({ children }: { children: ReactNode }) {
  return (
    <main className="w-full max-w-[860px] mx-auto px-5 sm:px-8 pt-10 pb-20 text-[#241C2B]">
      <h1 className="m-0 mb-3 font-fraunces font-normal text-[34px] sm:text-[44px] tracking-tight">
        Zgłoś imprezę
      </h1>
      <p className="m-0 mb-8 text-[17px] leading-[1.6] text-[#3E3344]">
        Bezpłatnie i bez zakładania konta. Sprawdzimy zgłoszenie, opublikujemy je i odeślemy link.
        Nie pobieramy prowizji od biletów.
      </p>
      {children}
    </main>
  );
}

type AtrybutyPola = {
  id: string;
  name: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

/** Etykieta, pole i błąd pod nim, powiązane dla czytnika ekranu. */
function Pole({
  stan,
  pole,
  etykieta,
  podpowiedz,
  children,
}: {
  stan: StanFormularza;
  pole: string;
  etykieta: string;
  podpowiedz?: string;
  children: (atrybuty: AtrybutyPola) => ReactNode;
}) {
  const id = `z-${pole}`;
  const idPodpowiedzi = `${id}-podpowiedz`;
  const blad = maBlad(stan, pole);

  return (
    <div>
      <label htmlFor={id} className={KLASA_ETYKIETY}>
        {etykieta}
      </label>
      {children({
        id,
        name: pole,
        "aria-invalid": blad,
        "aria-describedby": blad ? idBledu(pole) : podpowiedz ? idPodpowiedzi : undefined,
      })}
      {podpowiedz ? (
        <p id={idPodpowiedzi} className="m-0 mt-1.5 text-[13px] text-[#6A5C70]">
          {podpowiedz}
        </p>
      ) : null}
      <BladPola stan={stan} pole={pole} />
    </div>
  );
}
