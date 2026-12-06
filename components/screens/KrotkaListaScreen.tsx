"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { BladPola } from "@/components/BladPola";
import type { DomyslneWartosciZapytania } from "@/components/FormularzZapytania";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";
import { wyslijZapytanieZbiorcze } from "@/lib/akcje/zapytania";
import { STAN_POCZATKOWY, wartoscPola } from "@/lib/formularze";
import { adresDodajZlecenieZKontekstem } from "@/lib/kontekst-klienta";
import { TRASY } from "@/lib/trasy";

const KLUCZ_SZKICU = "goscinnie:szkic-krotka-lista";
const POLA_SZKICU = ["imie", "telefon", "dataWydarzenia", "liczbaOsob", "wiadomosc"] as const;
type PoleSzkicu = (typeof POLA_SZKICU)[number];
type Szkic = Partial<Record<PoleSzkicu, string>>;

function odczytajSzkic(): Szkic {
  try {
    const zapisany = sessionStorage.getItem(KLUCZ_SZKICU);
    return zapisany === null ? {} : (JSON.parse(zapisany) as Szkic);
  } catch {
    return {};
  }
}

function zapiszSzkic(formularz: HTMLFormElement | null): void {
  if (!formularz) return;
  const dane = new FormData(formularz);
  const szkic: Szkic = {};
  for (const pole of POLA_SZKICU) {
    const wartosc = dane.get(pole);
    if (typeof wartosc === "string" && wartosc.trim() !== "") {
      szkic[pole] = wartosc;
    }
  }
  try {
    sessionStorage.setItem(KLUCZ_SZKICU, JSON.stringify(szkic));
  } catch {
    // Brak dostępu do sessionStorage nie przerywa działania formularza.
  }
}

function wyczyscSzkic(): void {
  try {
    sessionStorage.removeItem(KLUCZ_SZKICU);
  } catch {
    // Brak szkicu albo zablokowany magazyn.
  }
}

const KLASA_POLA =
  "text-[16px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] p-3.5 w-full box-border";
const KLASA_ETYKIETY = "block text-[14px] font-semibold text-[#3E3344] mb-1.5";

interface KrotkaListaScreenProps {
  zalogowany: boolean;
  domyslneZapytanie?: DomyslneWartosciZapytania;
}

export function KrotkaListaScreen({ zalogowany, domyslneZapytanie }: KrotkaListaScreenProps) {
  const { lista, usun, wyczysc } = useKrotkaLista();
  const [stan, akcja, czeka] = useActionState(wyslijZapytanieZbiorcze, STAN_POCZATKOWY);
  const [szkic, setSzkic] = useState<Szkic>({});
  const [gotowySzkic, setGotowySzkic] = useState(false);
  const formularzRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setSzkic(odczytajSzkic());
    setGotowySzkic(true);
  }, []);

  const wyslanoPomyslnie = stan.status === "informacja" && stan.waga !== "ostrzezenie";

  useEffect(() => {
    if (wyslanoPomyslnie) {
      wyczyscSzkic();
      wyczysc();
    }
  }, [wyslanoPomyslnie, wyczysc]);

  const wartosc = (pole: PoleSzkicu): string =>
    wartoscPola(stan, pole) || szkic[pole] || domyslneZapytanie?.[pole] || "";

  const adresZlecenia = adresDodajZlecenieZKontekstem({
    termin: wartosc("dataWydarzenia") || null,
    goscie: wartosc("liczbaOsob") ? Number.parseInt(wartosc("liczbaOsob"), 10) : null,
    opis: wartosc("wiadomosc") || null,
  });

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-12 pb-16 max-w-[960px]">
        <p className="m-0 mb-3.5 text-[14px] text-[#6A5C70]">
          <Link href={TRASY.lokale} className="text-[#6A5C70] hover:text-[#241C2B]">
            Sale i lokale
          </Link>{" "}
          &nbsp;›&nbsp; Krótka lista
        </p>

        <h1 className="m-0 mb-2.5 font-fraunces font-normal text-[36px] sm:text-[44px] tracking-tight">
          Zapytaj wszystkie wybrane lokale naraz
        </h1>
        <p className="m-0 mb-8 text-[17px] leading-[1.6] text-[#3E3344] max-w-[64ch]">
          Wpisz szczegóły raz, a wyślemy osobne, bezpośrednie zapytanie do każdego obiektu na Twojej
          krótkiej liście. Odpowiedzi zbierzesz w jednym miejscu.
        </p>

        <KomunikatFormularza stan={stan} />

        {lista.length === 0 && !wyslanoPomyslnie ? (
          <div className="mt-4 rounded-[20px] border border-[#D9CCC2] bg-white p-7 sm:p-9 shadow-xs">
            <h2 className="m-0 mb-2 font-fraunces font-medium text-[24px]">
              Twoja krótka lista jest jeszcze pusta
            </h2>
            <p className="m-0 mb-6 text-[15px] leading-[1.65] text-[#55485A] max-w-[58ch]">
              Dodaj interesujące Cię sale przyciskiem „Dodaj do krótkiej listy” w katalogu albo od
              razu wystaw zlecenie, żeby wolne obiekty same przysłały Ci wyceny.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={TRASY.lokale}
                className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#F0A62E] px-6 text-[15px] font-bold text-[#241C2B] hover:bg-[#e29922]"
              >
                Przeglądaj lokale
              </Link>
              <Link
                href={adresZlecenia}
                className="inline-flex min-h-[44px] items-center rounded-[12px] border-[1.5px] border-[#241C2B] bg-white px-6 text-[15px] font-semibold text-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors"
              >
                Wystaw zlecenie na giełdzie
              </Link>
            </div>
          </div>
        ) : null}

        {lista.length > 0 ? (
          <div className="mt-4 border border-[#E2D5CA] rounded-[20px] bg-white p-6 sm:p-9 shadow-xs">
            <div className="mb-6 pb-6 border-b border-[#EFE5DD]">
              <div className="flex items-center justify-between gap-4 mb-3">
                <span className="text-[14px] font-bold uppercase tracking-wider text-[#55485A]">
                  Wybrane obiekty ({lista.length})
                </span>
                <button
                  type="button"
                  onClick={wyczysc}
                  className="text-[13px] text-[#6A5C70] hover:text-[#241C2B] underline bg-transparent border-0 cursor-pointer p-0"
                >
                  Wyczyść listę
                </button>
              </div>
              <ul className="m-0 p-0 list-none flex flex-wrap gap-2.5">
                {lista.map((pozycja) => (
                  <li
                    key={pozycja.slug}
                    className="inline-flex items-center gap-2 rounded-[10px] border border-[#E2D5CA] bg-[#FBF7F4] px-3.5 py-2 text-[14px] font-semibold text-[#241C2B]"
                  >
                    <Link href={`/f/${pozycja.slug}`} className="hover:text-[#8A5405]">
                      {pozycja.nazwa}
                    </Link>
                    <button
                      type="button"
                      onClick={() => usun(pozycja.slug)}
                      aria-label={`Usuń ${pozycja.nazwa} z krótkiej listy`}
                      className="text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer px-1 text-[16px] leading-none"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <BladPola stan={stan} pole="companySlugs" />
            </div>

            {!zalogowany ? (
              <div className="mb-6 rounded-[14px] border border-[#E2D5CA] bg-[#FEF4E4] p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-[14px] leading-[1.55] text-[#241C2B]">
                  Wypełnij zapytanie spokojnie — po kliknięciu „Wyślij” założysz konto lub
                  zalogujesz się, a cała treść i wybrana lista poczekają na Ciebie.
                </p>
                <Link
                  href={`${TRASY.rejestracjaKlienta}?powrot=${encodeURIComponent(TRASY.krotkaLista)}`}
                  onClick={() => zapiszSzkic(formularzRef.current)}
                  className="flex min-h-[44px] items-center rounded-[10px] bg-[#F0A62E] px-5 text-[14px] font-bold text-[#241C2B] hover:bg-[#e29922]"
                >
                  Załóż konto / Zaloguj się
                </Link>
              </div>
            ) : null}

            <form
              key={gotowySzkic ? "z-szkicem" : "bez-szkicu"}
              ref={formularzRef}
              action={akcja}
              onSubmit={(zdarzenie) => {
                if (zalogowany) wyczyscSzkic();
                else zapiszSzkic(zdarzenie.currentTarget);
              }}
              className="flex flex-col gap-5"
            >
              <input type="hidden" name="companySlugs" value={lista.map((p) => p.slug).join(",")} />
              <input type="hidden" name="adresPowrotu" value={TRASY.krotkaLista} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="kl-imie" className={KLASA_ETYKIETY}>
                    Twoje imię
                  </label>
                  <input
                    id="kl-imie"
                    name="imie"
                    required
                    defaultValue={wartosc("imie")}
                    placeholder="np. Anna"
                    className={KLASA_POLA}
                  />
                  <BladPola stan={stan} pole="imie" />
                </div>

                <div>
                  <label htmlFor="kl-tel" className={KLASA_ETYKIETY}>
                    Telefon (opcjonalnie)
                  </label>
                  <input
                    id="kl-tel"
                    name="telefon"
                    type="tel"
                    defaultValue={wartosc("telefon")}
                    placeholder="np. 600 100 200"
                    className={KLASA_POLA}
                  />
                  <BladPola stan={stan} pole="telefon" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="kl-data" className={KLASA_ETYKIETY}>
                    Planowana data (opcjonalnie)
                  </label>
                  <input
                    id="kl-data"
                    name="dataWydarzenia"
                    type="date"
                    defaultValue={wartosc("dataWydarzenia")}
                    className={KLASA_POLA}
                  />
                  <BladPola stan={stan} pole="dataWydarzenia" />
                </div>

                <div>
                  <label htmlFor="kl-goscie" className={KLASA_ETYKIETY}>
                    Szacowana liczba osób (opcjonalnie)
                  </label>
                  <input
                    id="kl-goscie"
                    name="liczbaOsob"
                    type="number"
                    min="1"
                    defaultValue={wartosc("liczbaOsob")}
                    placeholder="np. 80"
                    className={KLASA_POLA}
                  />
                  <BladPola stan={stan} pole="liczbaOsob" />
                </div>
              </div>

              <div>
                <label htmlFor="kl-wiadomosc" className={KLASA_ETYKIETY}>
                  Wiadomość do wybranych obiektów
                </label>
                <textarea
                  id="kl-wiadomosc"
                  name="wiadomosc"
                  required
                  rows={5}
                  defaultValue={wartosc("wiadomosc")}
                  placeholder="Opisz krótko rodzaj uroczystości, termin, liczbę gości oraz czego potrzebujesz..."
                  className={KLASA_POLA}
                />
                <BladPola stan={stan} pole="wiadomosc" />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="submit"
                  disabled={czeka}
                  className="min-h-[48px] rounded-[12px] border-0 bg-[#F0A62E] px-8 text-[15px] font-bold text-[#241C2B] shadow-xs hover:bg-[#e29922] disabled:opacity-60 cursor-pointer"
                >
                  {czeka
                    ? "Wysyłanie..."
                    : `Wyślij zapytanie do ${lista.length} ${
                        lista.length === 1 ? "obiektu" : "obiektów"
                      }`}
                </button>
                <Link
                  href={adresZlecenia}
                  className="text-[14px] font-semibold text-[#8A5405] underline hover:text-[#241C2B]"
                >
                  Albo wystaw otwarte zlecenie dla całej okolicy →
                </Link>
              </div>
            </form>
          </div>
        ) : null}
      </section>
    </div>
  );
}
