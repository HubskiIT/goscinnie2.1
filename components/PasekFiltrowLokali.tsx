"use client";

import {
  Baby,
  BedDouble,
  Car,
  Check,
  ChevronDown,
  Lock,
  type LucideIcon,
  Projector,
  SlidersHorizontal,
  Trees,
  UtensilsCrossed,
  Wind,
  Wine,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  adresBezCechSzczegolowych,
  adresZPrzelaczonym,
  CECHY_LOKALU,
  type CechaLokalu,
  czySaFiltry,
  type KryteriaLokali,
  pobierzCecheLokalu,
} from "@/lib/wyszukiwanie";

const GRUPY: readonly CechaLokalu["grupa"][] = [
  "Przestrzeń i nocleg",
  "Zasady i kuchnia",
  "Komfort i spotkania",
] as const;

const IKONY_CECH: Record<string, LucideIcon> = {
  nocleg: BedDouble,
  ogrod: Trees,
  wylacznosc: Lock,
  parking: Car,
  "wlasny-alkohol": Wine,
  "wlasny-catering": UtensilsCrossed,
  klimatyzacja: Wind,
  "dla-dzieci": Baby,
  konferencje: Projector,
};

interface PasekFiltrowLokaliProps {
  kryteria: KryteriaLokali;
  licznikiCech: Record<string, number>;
}

export function PasekFiltrowLokali({ kryteria, licznikiCech }: PasekFiltrowLokaliProps) {
  const [otwarte, setOtwarte] = useState(false);

  const szybkie = CECHY_LOKALU.filter((c) => c.szybka);
  const aktywnePozaSzybkimi = kryteria.udogodnienia
    .map((slug) => pobierzCecheLokalu(slug))
    .filter((c): c is CechaLokalu => c !== undefined && !c.szybka);

  const liczbaAktywnychCech = kryteria.udogodnienia.length;
  const maJakiekolwiekFiltry = czySaFiltry(kryteria);

  return (
    <div className="mt-3.5 border border-[#E2D5CA] rounded-[16px] bg-white shadow-xs overflow-hidden">
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {szybkie.map((cecha) => {
            const aktywna = kryteria.udogodnienia.includes(cecha.slug);
            const ile = licznikiCech[cecha.slug] ?? 0;
            const niedostepna = !aktywna && ile === 0;
            const Ikona = IKONY_CECH[cecha.slug] ?? SlidersHorizontal;

            if (niedostepna) {
              return (
                <span
                  key={cecha.slug}
                  title="Brak obiektów z tą cechą dla obecnych kryteriów"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] text-[#6A5C70]/55 bg-[#FBF7F4] border border-[#E2D5CA]/60 select-none"
                >
                  <Ikona className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{cecha.nazwa}</span>
                  <span className="text-[11.5px]">(0)</span>
                </span>
              );
            }

            return (
              <Link
                key={cecha.slug}
                href={adresZPrzelaczonym(kryteria, cecha.slug)}
                scroll={false}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] border transition-colors ${
                  aktywna
                    ? "font-semibold text-white bg-[#241C2B] border-[#241C2B]"
                    : "text-[#3E3344] bg-[#FBF7F4] border-[#E2D5CA] hover:border-[#241C2B] hover:text-[#241C2B]"
                }`}
              >
                {aktywna ? (
                  <Check className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
                ) : (
                  <Ikona className="w-3.5 h-3.5 text-[#5E7360]" aria-hidden="true" />
                )}
                <span>{cecha.nazwa}</span>
                <span className={`text-[11.5px] ${aktywna ? "text-[#D8CFDC]" : "text-[#6A5C70]"}`}>
                  ({ile})
                </span>
              </Link>
            );
          })}

          {aktywnePozaSzybkimi.map((cecha) => (
            <Link
              key={cecha.slug}
              href={adresZPrzelaczonym(kryteria, cecha.slug)}
              scroll={false}
              title="Kliknij, aby wyłączyć ten filtr"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold text-white bg-[#241C2B] border border-[#241C2B] transition-colors"
            >
              <span>{cecha.nazwa}</span>
              <X className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {maJakiekolwiekFiltry && (
            <Link
              href={liczbaAktywnychCech > 0 ? adresBezCechSzczegolowych(kryteria) : "/lokale"}
              className="text-[13px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
            >
              {liczbaAktywnychCech > 0 ? "Wyczyść cechy" : "Wyczyść wszystko"}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setOtwarte((stan) => !stan)}
            aria-expanded={otwarte}
            aria-controls="panel-filtrow-lokali"
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer ${
              otwarte
                ? "bg-[#241C2B] text-white border-[#241C2B]"
                : "bg-[#F2E9E2] text-[#241C2B] border-[#E2D5CA] hover:border-[#241C2B]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {otwarte
                ? "Zwiń filtry"
                : liczbaAktywnychCech > 0
                  ? `Więcej filtrów (${liczbaAktywnychCech})`
                  : "Więcej filtrów"}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                otwarte ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {otwarte && (
          <motion.div
            id="panel-filtrow-lokali"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden border-t border-[#E2D5CA] bg-[#FBF7F4]"
          >
            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
              {GRUPY.map((grupa) => {
                const cechyGrupy = CECHY_LOKALU.filter((c) => c.grupa === grupa);
                return (
                  <div key={grupa}>
                    <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#6A5C70] px-2.5 mb-2">
                      {grupa}
                    </div>
                    <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
                      {cechyGrupy.map((cecha) => {
                        const aktywna = kryteria.udogodnienia.includes(cecha.slug);
                        const ile = licznikiCech[cecha.slug] ?? 0;
                        const niedostepna = !aktywna && ile === 0;
                        const Ikona = IKONY_CECH[cecha.slug] ?? SlidersHorizontal;

                        if (niedostepna) {
                          return (
                            <li
                              key={cecha.slug}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-[14px] text-[#6A5C70]/55 select-none"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Ikona className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="truncate">{cecha.nazwa}</span>
                              </span>
                              <span className="text-[12px] shrink-0">0</span>
                            </li>
                          );
                        }

                        return (
                          <li key={cecha.slug}>
                            <Link
                              href={adresZPrzelaczonym(kryteria, cecha.slug)}
                              scroll={false}
                              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-[14px] transition-colors ${
                                aktywna
                                  ? "bg-[#241C2B] text-white font-semibold"
                                  : "text-[#241C2B] hover:bg-[#F2E9E2]"
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                {aktywna ? (
                                  <Check
                                    className="w-4 h-4 shrink-0 text-[#F0A62E]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Ikona
                                    className="w-4 h-4 shrink-0 text-[#5E7360] group-hover:text-[#241C2B]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">{cecha.nazwa}</span>
                              </span>
                              <span
                                className={`text-[12px] shrink-0 ${
                                  aktywna ? "text-[#F0A62E]" : "text-[#6A5C70]"
                                }`}
                              >
                                {ile}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
