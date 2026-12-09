"use client";

import {
  Baby,
  BedDouble,
  Cake,
  Car,
  Check,
  ChevronDown,
  DoorOpen,
  Leaf,
  Lock,
  type LucideIcon,
  SlidersHorizontal,
  Trees,
  Truck,
  Utensils,
  UtensilsCrossed,
  Wind,
  Wine,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { pobierzUdogodnienie, UDOGODNIENIA, type Udogodnienie } from "@/content/udogodnienia";
import { CECHY_SAL, nazwaCechySali, OKAZJE_KONFERENCYJNE } from "@/content/wyposazenie-sal";
import {
  adresBezCechSzczegolowych,
  adresZPrzelaczonaCechaSali,
  adresZPrzelaczonym,
  czySaFiltry,
  type KryteriaLokali,
} from "@/lib/wyszukiwanie";

const SZYBKIE_SLUGS = new Set(["nocleg", "parking", "ogrod", "wylacznosc", "wlasny-alkohol"]);

const GRUPY: readonly { tytul: string; slugi: readonly string[] }[] = [
  {
    tytul: "Przestrzeń i nocleg",
    slugi: ["nocleg", "ogrod", "wylacznosc", "bez-schodow"],
  },
  {
    tytul: "Jedzenie i zasady",
    slugi: [
      "parking",
      "wlasny-alkohol",
      "wlasny-catering",
      "wlasny-tort",
      "menu-wege",
      "menu-dla-dzieci",
      "catering-na-zewnatrz",
    ],
  },
  {
    tytul: "Komfort i dzieci",
    slugi: ["klimatyzacja", "dla-dzieci"],
  },
];

const IKONY_CECH: Record<string, LucideIcon> = {
  nocleg: BedDouble,
  ogrod: Trees,
  wylacznosc: Lock,
  "bez-schodow": DoorOpen,
  parking: Car,
  "wlasny-alkohol": Wine,
  "wlasny-catering": UtensilsCrossed,
  "wlasny-tort": Cake,
  "menu-wege": Leaf,
  "menu-dla-dzieci": Utensils,
  "catering-na-zewnatrz": Truck,
  klimatyzacja: Wind,
  "dla-dzieci": Baby,
};

interface PasekFiltrowLokaliProps {
  kryteria: KryteriaLokali;
  liczniki: Record<string, number>;
}

export function PasekFiltrowLokali({ kryteria, liczniki }: PasekFiltrowLokaliProps) {
  const [otwarte, setOtwarte] = useState(false);

  const szybkie = UDOGODNIENIA.filter(
    (u) =>
      SZYBKIE_SLUGS.has(u.slug) &&
      ((liczniki[u.slug] ?? 0) > 0 || kryteria.udogodnienia.includes(u.slug)),
  );
  const aktywnePozaSzybkimi = kryteria.udogodnienia
    .filter((slug) => !SZYBKIE_SLUGS.has(slug))
    .map((slug) => ({
      slug,
      nazwa: pobierzUdogodnienie(slug)?.nazwa ?? slug,
    }));

  const liczbaAktywnychCech = kryteria.udogodnienia.length + kryteria.cechySal.length;
  const maJakiekolwiekFiltry = czySaFiltry(kryteria);
  const czyOkazjaKonferencyjna =
    kryteria.okazja !== null && OKAZJE_KONFERENCYJNE.includes(kryteria.okazja);

  return (
    <div className="mt-3.5 border border-[#E2D5CA] rounded-[16px] bg-white shadow-xs overflow-hidden">
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {szybkie.map((cecha) => {
            const aktywna = kryteria.udogodnienia.includes(cecha.slug);
            const ile = liczniki[cecha.slug] ?? 0;
            const Ikona = IKONY_CECH[cecha.slug] ?? SlidersHorizontal;

            return (
              <Link
                key={cecha.slug}
                href={adresZPrzelaczonym(kryteria, cecha.slug)}
                scroll={false}
                aria-pressed={aktywna}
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
              aria-pressed="true"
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

      {/*
        Filtry sal pokazują się dopiero przy okazji konferencyjnej.
        Zaznaczona cecha zostaje widoczna także po zmianie okazji,
        żeby zawsze dało się ją odkliknąć.
      */}
      {czyOkazjaKonferencyjna || kryteria.cechySal.length > 0 ? (
        <div className="px-4 py-2.5 border-t border-[#EFE5DD] flex items-center gap-2 flex-wrap bg-[#FBF7F4]/60">
          <span className="text-[12.5px] font-semibold text-[#6A5C70]">Sala:</span>
          {czyOkazjaKonferencyjna
            ? CECHY_SAL.map((cecha) => {
                const zaznaczone = kryteria.cechySal.includes(cecha.slug);
                return (
                  <Link
                    key={cecha.slug}
                    href={adresZPrzelaczonaCechaSali(kryteria, cecha.slug)}
                    scroll={false}
                    aria-pressed={zaznaczone}
                    className={`inline-flex items-center gap-1.5 text-[13px] rounded-full px-3.5 py-1 border transition-colors ${
                      zaznaczone
                        ? "font-semibold text-white bg-[#241C2B] border-[#241C2B]"
                        : "text-[#3E3344] bg-white border-[#E2D5CA] hover:border-[#241C2B]"
                    }`}
                  >
                    {zaznaczone ? (
                      <Check className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
                    ) : null}
                    <span>{cecha.nazwa}</span>
                  </Link>
                );
              })
            : kryteria.cechySal.map((slug) => (
                <Link
                  key={slug}
                  href={adresZPrzelaczonaCechaSali(kryteria, slug)}
                  scroll={false}
                  aria-pressed="true"
                  className="inline-flex items-center gap-1.5 text-[13px] rounded-full px-3.5 py-1 font-semibold text-white bg-[#241C2B] border border-[#241C2B]"
                >
                  <span>{nazwaCechySali(slug)}</span>
                  <X className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
                </Link>
              ))}
        </div>
      ) : null}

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
                const cechyGrupy = grupa.slugi
                  .map((slug) => pobierzUdogodnienie(slug))
                  .filter((c): c is Udogodnienie => c !== undefined);

                return (
                  <div key={grupa.tytul}>
                    <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#6A5C70] px-2.5 mb-2">
                      {grupa.tytul}
                    </div>
                    <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
                      {cechyGrupy.map((cecha) => {
                        const aktywna = kryteria.udogodnienia.includes(cecha.slug);
                        const ile = liczniki[cecha.slug] ?? 0;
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
                              aria-pressed={aktywna}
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
