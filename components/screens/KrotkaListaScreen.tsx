"use client";

import { Bookmark, ExternalLink, Plus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { BladPola } from "@/components/BladPola";
import type { DomyslneWartosciZapytania } from "@/components/FormularzZapytania";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { WybierakDaty } from "@/components/WybierakDaty";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import {
  MAKS_KROTKA_LISTA,
  type PozycjaKrotkiejListy,
  useKrotkaLista,
} from "@/hooks/use-krotka-lista";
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
  znanePozycje?: readonly PozycjaKrotkiejListy[];
  domyslneZapytanie?: DomyslneWartosciZapytania;
}

export function KrotkaListaScreen({
  zalogowany,
  znanePozycje = [],
  domyslneZapytanie,
}: KrotkaListaScreenProps) {
  const { lista, pelna, uzupelnijDane, usun, wyczysc } = useKrotkaLista();
  const [stan, akcja, czeka] = useActionState(wyslijZapytanieZbiorcze, STAN_POCZATKOWY);
  const [szkic, setSzkic] = useState<Szkic>({});
  const [gotowySzkic, setGotowySzkic] = useState(false);
  const formularzRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setSzkic(odczytajSzkic());
    setGotowySzkic(true);
  }, []);

  useEffect(() => {
    if (znanePozycje.length > 0) {
      uzupelnijDane(znanePozycje);
    }
  }, [uzupelnijDane, znanePozycje]);

  const mapaZnanych = useMemo(() => new Map(znanePozycje.map((z) => [z.slug, z])), [znanePozycje]);

  const pozycjeDoPokazania = useMemo(
    () =>
      lista.map((p) => {
        const zKatalogu = mapaZnanych.get(p.slug);
        return {
          slug: p.slug,
          nazwa: zKatalogu?.nazwa ?? p.nazwa,
          zdjecie: p.zdjecie ?? zKatalogu?.zdjecie ?? null,
          lokalizacja: p.lokalizacja ?? zKatalogu?.lokalizacja ?? null,
          cena: p.cena ?? zKatalogu?.cena ?? null,
        };
      }),
    [lista, mapaZnanych],
  );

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
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen font-figtree">
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-12 pb-16 max-w-[1040px]">
        <p className="m-0 mb-3.5 text-[14px] text-[#6A5C70]">
          <Link href={TRASY.lokale} className="text-[#6A5C70] hover:text-[#241C2B]">
            Sale i lokale
          </Link>{" "}
          &nbsp;›&nbsp; Krótka lista
        </p>

        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-2.5">
          <h1 className="m-0 font-fraunces font-normal text-[36px] sm:text-[44px] tracking-tight">
            Zapytaj wybrane miejsca naraz
          </h1>
          {lista.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#241C2B] text-white text-[13px] font-bold px-3.5 py-1">
              <Bookmark className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
              {lista.length} / {MAKS_KROTKA_LISTA} miejsc
            </span>
          )}
        </div>
        <p className="m-0 mb-8 text-[17px] leading-[1.6] text-[#3E3344] max-w-[66ch]">
          Dodaj do {MAKS_KROTKA_LISTA} obiektów i wyślij im jedną wiadomość. Każdy wybrany lokal
          dostanie osobne zapytanie, a wszystkie odpowiedzi spłyną do Twojego czatu w Wiadomościach.
        </p>

        <KomunikatFormularza stan={stan} />

        {lista.length === 0 && !wyslanoPomyslnie ? (
          <div className="mt-4 rounded-[20px] border border-[#D9CCC2] bg-white p-7 sm:p-9 shadow-xs">
            <h2 className="m-0 mb-2 font-fraunces font-medium text-[24px]">
              Twoja krótka lista jest jeszcze pusta
            </h2>
            <p className="m-0 mb-6 text-[15px] leading-[1.65] text-[#55485A] max-w-[58ch]">
              Odłóż do {MAKS_KROTKA_LISTA} interesujących Cię obiektów przyciskiem „Dodaj do
              krótkiej listy” w katalogu albo wystaw otwarte zlecenie, żeby wolne miejsca same
              przysłały Ci wyceny.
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
            <div className="mb-7 pb-7 border-b border-[#EFE5DD]">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <span className="text-[13px] font-bold uppercase tracking-wider text-[#55485A]">
                  Wybrane obiekty ({lista.length} z {MAKS_KROTKA_LISTA})
                </span>
                <button
                  type="button"
                  onClick={wyczysc}
                  className="text-[13px] text-[#6A5C70] hover:text-[#241C2B] underline bg-transparent border-0 cursor-pointer p-0"
                >
                  Wyczyść całą listę
                </button>
              </div>

              <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-3">
                {pozycjeDoPokazania.map((pozycja) => (
                  <li
                    key={pozycja.slug}
                    className="flex items-center gap-3.5 rounded-[14px] border border-[#E2D5CA] bg-[#FBF7F4] p-2.5 transition-colors hover:border-[#241C2B]/40"
                  >
                    <Link
                      href={`/f/${pozycja.slug}`}
                      className="shrink-0 block rounded-[10px] overflow-hidden border border-[#E2D5CA]"
                      title={`Otwórz profil: ${pozycja.nazwa}`}
                    >
                      <ZdjecieFirmy
                        adres={pozycja.zdjecie}
                        nazwaFirmy={pozycja.nazwa}
                        className="w-16 h-16"
                      />
                    </Link>

                    <div className="min-w-0 grow">
                      <Link
                        href={`/f/${pozycja.slug}`}
                        className="group inline-flex items-center gap-1 max-w-full font-fraunces font-medium text-[16px] text-[#241C2B] hover:text-[#8A5405] transition-colors"
                      >
                        <span className="truncate">{pozycja.nazwa}</span>
                        <ExternalLink
                          className="w-3.5 h-3.5 shrink-0 text-[#8A5405] opacity-70 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                      <div className="text-[12.5px] text-[#6A5C70] truncate mt-0.5">
                        {[pozycja.lokalizacja, pozycja.cena].filter(Boolean).join(" · ") ||
                          "Przejdź do profilu lokalu"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => usun(pozycja.slug)}
                      aria-label={`Usuń ${pozycja.nazwa} z krótkiej listy`}
                      title="Usuń z krótkiej listy"
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[#6A5C70] hover:text-[#241C2B] hover:bg-[#F2E9E2] bg-transparent border-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}

                {!pelna && (
                  <li>
                    <Link
                      href={TRASY.lokale}
                      className="h-full min-h-[82px] flex items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D9CCC2] bg-white hover:bg-[#FBF7F4] hover:border-[#241C2B] px-4 py-3 text-[13.5px] font-semibold text-[#6A5C70] hover:text-[#241C2B] transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        Dodaj kolejne miejsce (jeszcze {MAKS_KROTKA_LISTA - lista.length})
                      </span>
                    </Link>
                  </li>
                )}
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
                    Interesujący Cię termin (opcjonalnie)
                  </label>
                  <WybierakDaty
                    id="kl-data"
                    nazwaPola="dataWydarzenia"
                    wartoscPoczatkowa={wartosc("dataWydarzenia")}
                    placeholder="Zaznacz datę w kalendarzu..."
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
