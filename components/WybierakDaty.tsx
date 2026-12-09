"use client";

import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const DNI_TYGODNIA = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"] as const;

const NAZWA_MIESIACA = new Intl.DateTimeFormat("pl-PL", {
  month: "long",
  year: "numeric",
});

const PELNA_DATA = new Intl.DateTimeFormat("pl-PL", {
  weekday: "short",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const KROTKA_DATA = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function dzisIso(): string {
  const d = new Date();
  const rok = d.getFullYear();
  const miesiac = String(d.getMonth() + 1).padStart(2, "0");
  const dzien = String(d.getDate()).padStart(2, "0");
  return `${rok}-${miesiac}-${dzien}`;
}

function zlozIso(rok: number, miesiacZero: number, dzien: number): string {
  return `${rok}-${String(miesiacZero + 1).padStart(2, "0")}-${String(dzien).padStart(2, "0")}`;
}

function rozbijIso(iso: string): { rok: number; miesiacZero: number; dzien: number } | null {
  const dopasowanie = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!dopasowanie) return null;
  const rok = Number(dopasowanie[1]);
  const miesiacZero = Number(dopasowanie[2]) - 1;
  const dzien = Number(dopasowanie[3]);
  if (miesiacZero < 0 || miesiacZero > 11 || dzien < 1 || dzien > 31) return null;
  return { rok, miesiacZero, dzien };
}

function sformatujWybranaDate(iso: string, krotka = false): string {
  const czesci = rozbijIso(iso);
  if (!czesci) return iso;
  const data = new Date(czesci.rok, czesci.miesiacZero, czesci.dzien, 12, 0, 0);
  return (krotka ? KROTKA_DATA : PELNA_DATA).format(data);
}

interface WybierakDatyProps {
  id?: string;
  nazwaPola?: string;
  wartoscPoczatkowa?: string;
  wartoscKontrolowana?: string;
  onChange?: (nowaDataIso: string) => void;
  wolneTerminy?: readonly string[];
  placeholder?: string;
  kompaktowyTrigger?: boolean;
}

export function WybierakDaty({
  id,
  nazwaPola,
  wartoscPoczatkowa = "",
  wartoscKontrolowana,
  onChange,
  wolneTerminy = [],
  placeholder = "Wybierz interesującą Cię datę...",
  kompaktowyTrigger = false,
}: WybierakDatyProps) {
  const czyKontrolowany = wartoscKontrolowana !== undefined;
  const [wewnetrznaData, setWewnetrznaData] = useState(wartoscPoczatkowa);
  const wybranaData = czyKontrolowany ? wartoscKontrolowana : wewnetrznaData;

  const dzis = useMemo(() => dzisIso(), []);
  const startWidoku = useMemo(() => {
    const zWybranej = rozbijIso(wybranaData);
    if (zWybranej) return { rok: zWybranej.rok, miesiacZero: zWybranej.miesiacZero };
    const zDzis = rozbijIso(dzis);
    return zDzis
      ? { rok: zDzis.rok, miesiacZero: zDzis.miesiacZero }
      : { rok: 2026, miesiacZero: 11 };
  }, [wybranaData, dzis]);

  const [widok, setWidok] = useState(startWidoku);
  const [otwarty, setOtwarty] = useState(false);
  const kontenerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!czyKontrolowany) {
      setWewnetrznaData(wartoscPoczatkowa);
    }
  }, [czyKontrolowany, wartoscPoczatkowa]);

  useEffect(() => {
    if (!otwarty) return;
    const poKliknieciuPoza = (e: MouseEvent) => {
      if (kontenerRef.current && !kontenerRef.current.contains(e.target as Node)) {
        setOtwarty(false);
      }
    };
    const poEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOtwarty(false);
    };
    document.addEventListener("mousedown", poKliknieciuPoza);
    window.addEventListener("keydown", poEscape);
    return () => {
      document.removeEventListener("mousedown", poKliknieciuPoza);
      window.removeEventListener("keydown", poEscape);
    };
  }, [otwarty]);

  const zbiorWolnych = useMemo(() => new Set(wolneTerminy), [wolneTerminy]);

  const zmienDate = (nowa: string) => {
    if (!czyKontrolowany) {
      setWewnetrznaData(nowa);
    }
    onChange?.(nowa);
    const czesci = rozbijIso(nowa);
    if (czesci) {
      setWidok({ rok: czesci.rok, miesiacZero: czesci.miesiacZero });
    }
  };

  const przesunMiesiac = (krok: number) => {
    setWidok((obecny) => {
      const data = new Date(obecny.rok, obecny.miesiacZero + krok, 1);
      return { rok: data.getFullYear(), miesiacZero: data.getMonth() };
    });
  };

  const siatkaDni = useMemo(() => {
    const pierwszyDzien = new Date(widok.rok, widok.miesiacZero, 1);
    // getDay(): 0 = niedziela, 1 = poniedziałek ... -> zamieniamy na 0 = poniedziałek .. 6 = niedziela
    const pustychNaPoczatku = (pierwszyDzien.getDay() + 6) % 7;
    const dniWMiesiacu = new Date(widok.rok, widok.miesiacZero + 1, 0).getDate();

    const komorki: Array<{
      klucz: string;
      dzien: number | null;
      iso: string | null;
      weekend: boolean;
    }> = [];

    for (let i = 0; i < pustychNaPoczatku; i++) {
      komorki.push({ klucz: `puste-${i}`, dzien: null, iso: null, weekend: false });
    }
    for (let d = 1; d <= dniWMiesiacu; d++) {
      const indeksTygodnia = (pustychNaPoczatku + d - 1) % 7;
      komorki.push({
        klucz: `dzien-${d}`,
        dzien: d,
        iso: zlozIso(widok.rok, widok.miesiacZero, d),
        weekend: indeksTygodnia >= 5,
      });
    }
    return komorki;
  }, [widok.rok, widok.miesiacZero]);

  const naglowekMiesiaca = useMemo(() => {
    const tekst = NAZWA_MIESIACA.format(new Date(widok.rok, widok.miesiacZero, 1, 12));
    return tekst.charAt(0).toUpperCase() + tekst.slice(1);
  }, [widok.rok, widok.miesiacZero]);

  return (
    <div ref={kontenerRef} className="relative">
      {nazwaPola ? <input type="hidden" name={nazwaPola} value={wybranaData} /> : null}

      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          onClick={() => setOtwarty((stan) => !stan)}
          aria-expanded={otwarty}
          className={
            kompaktowyTrigger
              ? `w-full flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 ${wybranaData ? "pr-9" : ""} text-left text-[14px] transition-colors cursor-pointer ${
                  wybranaData
                    ? "bg-[#FEF4E4] border-[#F0A62E] text-[#241C2B] font-semibold"
                    : "bg-transparent border-0 text-[#241C2B] font-semibold"
                }`
              : `w-full flex items-center justify-between gap-2.5 rounded-[10px] border-[1.5px] px-3.5 py-3.5 ${wybranaData ? "pr-10" : ""} text-left text-[15.5px] transition-colors cursor-pointer ${
                  otwarty
                    ? "bg-white border-[#241C2B]"
                    : wybranaData
                      ? "bg-[#FEF4E4]/65 border-[#241C2B] text-[#241C2B] font-semibold"
                      : "bg-white border-[#D9CCC2] text-[#6A5C70] hover:border-[#241C2B]"
                }`
          }
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Calendar
              className={`w-4 h-4 shrink-0 ${wybranaData ? "text-[#8A5405]" : "text-[#6A5C70]"}`}
              aria-hidden="true"
            />
            <span className="truncate">
              {wybranaData ? sformatujWybranaDate(wybranaData, kompaktowyTrigger) : placeholder}
            </span>
          </span>
        </button>

        {wybranaData ? (
          <button
            type="button"
            aria-label="Wyczyść wybraną datę"
            onClick={() => zmienDate("")}
            className="absolute right-2 w-6 h-6 rounded-full flex items-center justify-center hover:bg-[#E2D5CA]/60 text-[#6A5C70] hover:text-[#241C2B] border-0 bg-transparent cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {wolneTerminy.length > 0 && !kompaktowyTrigger && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-[#6A5C70] mr-0.5">Wolne terminy:</span>
          {wolneTerminy.slice(0, 5).map((termin) => {
            const aktywny = wybranaData === termin;
            return (
              <button
                key={termin}
                type="button"
                onClick={() => {
                  zmienDate(aktywny ? "" : termin);
                  setOtwarty(false);
                }}
                className={`text-[12px] font-semibold rounded-full px-2.5 py-1 border cursor-pointer transition-colors ${
                  aktywny
                    ? "bg-[#241C2B] text-white border-[#241C2B]"
                    : "bg-[#E7EDE7] text-[#3F5142] border-[#5E7360]/30 hover:border-[#241C2B]"
                }`}
              >
                {sformatujWybranaDate(termin, true)}
              </button>
            );
          })}
        </div>
      )}

      {otwarty && (
        <div
          role="dialog"
          aria-label="Wybór daty wydarzenia"
          className="absolute left-0 z-40 mt-2 w-[304px] sm:w-[320px] rounded-[16px] border border-[#E2D5CA] bg-white p-4 shadow-[0_18px_40px_-14px_rgba(36,28,43,0.25)]"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() => przesunMiesiac(-1)}
              aria-label="Poprzedni miesiąc"
              className="w-8 h-8 rounded-full border border-[#E2D5CA] bg-[#FBF7F4] hover:bg-[#F2E9E2] flex items-center justify-center text-[#241C2B] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="font-fraunces font-medium text-[16px] text-[#241C2B]">
              {naglowekMiesiaca}
            </div>

            <button
              type="button"
              onClick={() => przesunMiesiac(1)}
              aria-label="Następny miesiąc"
              className="w-8 h-8 rounded-full border border-[#E2D5CA] bg-[#FBF7F4] hover:bg-[#F2E9E2] flex items-center justify-center text-[#241C2B] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
            {DNI_TYGODNIA.map((dzien) => (
              <div
                key={dzien}
                className="text-[11px] font-bold uppercase tracking-wider text-[#6A5C70] py-1"
              >
                {dzien}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {siatkaDni.map((komorka) => {
              if (komorka.dzien === null || komorka.iso === null) {
                return <div key={komorka.klucz} className="h-9" />;
              }
              const iso = komorka.iso;
              const przeszla = iso < dzis;
              const zaznaczona = wybranaData === iso;
              const wolnyTermin = zbiorWolnych.has(iso);

              return (
                <button
                  key={komorka.klucz}
                  type="button"
                  disabled={przeszla}
                  onClick={() => {
                    zmienDate(iso);
                    setOtwarty(false);
                  }}
                  className={`h-9 rounded-[9px] text-[13.5px] flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                    zaznaczona
                      ? "bg-[#241C2B] text-white font-bold border-[#241C2B] ring-2 ring-[#F0A62E]"
                      : wolnyTermin
                        ? "bg-[#E7EDE7] text-[#3F5142] font-bold border-[#5E7360]/40 hover:border-[#241C2B]"
                        : komorka.weekend
                          ? "bg-[#FBF7F4] text-[#241C2B] font-semibold border-transparent hover:bg-[#F2E9E2]"
                          : "bg-white text-[#241C2B] border-transparent hover:bg-[#F2E9E2]"
                  }`}
                >
                  {komorka.dzien}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#EFE5DD] flex items-center justify-between text-[12px]">
            <span className="text-[#6A5C70]">
              {wybranaData ? sformatujWybranaDate(wybranaData, true) : "Termin opcjonalny"}
            </span>
            {wybranaData ? (
              <button
                type="button"
                onClick={() => {
                  zmienDate("");
                  setOtwarty(false);
                }}
                className="font-semibold text-[#8A5405] hover:text-[#241C2B] underline bg-transparent border-0 cursor-pointer p-0"
              >
                Bez konkretnej daty
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOtwarty(false)}
                className="font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
              >
                Zamknij
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
