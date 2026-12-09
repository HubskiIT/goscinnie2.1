"use client";

import {
  Aperture,
  ArrowRight,
  Bus,
  CakeSlice,
  Camera,
  Disc3,
  Flower2,
  LayoutGrid,
  type LucideIcon,
  Mail,
  Mic,
  Music,
  Smile,
  Sparkles,
  UtensilsCrossed,
  Video,
  Wine,
} from "lucide-react";
import Link from "next/link";
import { pobierzKategorie_ } from "@/content/kategorie";
import { TRASY } from "@/lib/trasy";

interface GrupaKategorii {
  tytul: string;
  slugi: readonly string[];
}

const GRUPY_KATEGORII: readonly GrupaKategorii[] = [
  {
    tytul: "Jedzenie i oprawa",
    slugi: ["catering", "tort", "barman", "dekoracje", "florysta"],
  },
  {
    tytul: "Muzyka, foto i prowadzenie",
    slugi: ["fotograf", "film", "zespol-muzyczny", "dj", "wodzirej"],
  },
  {
    tytul: "Atrakcje i logistyka",
    slugi: ["fotobudka", "animator", "transport", "zaproszenia", "inne"],
  },
] as const;

const IKONY_KATEGORII: Record<string, LucideIcon> = {
  catering: UtensilsCrossed,
  tort: CakeSlice,
  barman: Wine,
  dekoracje: Sparkles,
  florysta: Flower2,
  fotograf: Camera,
  film: Video,
  "zespol-muzyczny": Music,
  dj: Disc3,
  wodzirej: Mic,
  fotobudka: Aperture,
  animator: Smile,
  transport: Bus,
  zaproszenia: Mail,
  inne: LayoutGrid,
};

interface PasekKategoriiUslugodawcowProps {
  aktywnaKategoria?: string | undefined;
  poWyborze?: (() => void) | undefined;
  wariant?: "dropdown" | "inline";
}

export function PasekKategoriiUslugodawcow({
  aktywnaKategoria,
  poWyborze,
  wariant = "dropdown",
}: PasekKategoriiUslugodawcowProps) {
  return (
    <div
      className={
        wariant === "dropdown"
          ? "grid grid-cols-1 lg:grid-cols-[1fr_290px] xl:grid-cols-[1fr_310px] gap-6 items-stretch"
          : "grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-stretch"
      }
    >
      <div className="flex flex-col justify-between">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 mb-4 border-b border-[#E2D5CA]">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="m-0 font-fraunces font-medium text-[20px] sm:text-[22px] text-[#241C2B] tracking-tight">
              Kogo szukasz
            </h2>
            <span className="text-[13px] text-[#6A5C70]">15 kategorii usługodawców</span>
          </div>

          <Link
            href={TRASY.uslugodawcy}
            onClick={() => poWyborze?.()}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#8A5405] hover:text-[#241C2B] transition-colors"
          >
            <span>Wszystkie kategorie</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-5">
          {GRUPY_KATEGORII.map((grupa) => (
            <div key={grupa.tytul}>
              <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#6A5C70] px-2.5 mb-2">
                {grupa.tytul}
              </div>
              <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
                {grupa.slugi.map((slug) => {
                  const kategoria = pobierzKategorie_(slug);
                  if (!kategoria) return null;
                  const aktywna = aktywnaKategoria === kategoria.slug;
                  const Ikona = IKONY_KATEGORII[kategoria.slug] ?? LayoutGrid;
                  const href = aktywna
                    ? TRASY.uslugodawcy
                    : `${TRASY.uslugodawcy}?kategoria=${kategoria.slug}`;

                  return (
                    <li key={kategoria.slug}>
                      <Link
                        href={href}
                        onClick={() => poWyborze?.()}
                        aria-current={aktywna ? "page" : undefined}
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-[14px] transition-colors ${
                          aktywna
                            ? "bg-[#241C2B] text-white font-semibold"
                            : "text-[#241C2B] hover:bg-[#F2E9E2]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Ikona
                            className={`w-4 h-4 shrink-0 transition-colors ${
                              aktywna
                                ? "text-[#F0A62E]"
                                : "text-[#5E7360] group-hover:text-[#241C2B]"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{kategoria.nazwa}</span>
                        </span>
                        <ArrowRight
                          className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                            aktywna
                              ? "opacity-90 text-[#F0A62E]"
                              : "opacity-0 group-hover:opacity-70 text-[#6A5C70]"
                          }`}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#F2E9E2] border border-[#E2D5CA] rounded-[16px] p-5 flex flex-col justify-between gap-4">
        <div>
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A5405] mb-1.5">
            Jedno zapytanie, wiele ofert
          </span>
          <h3 className="m-0 font-fraunces font-medium text-[19px] leading-snug text-[#241C2B] mb-2">
            Potrzebujesz kilku naraz?
          </h3>
          <p className="m-0 text-[13.5px] leading-[1.55] text-[#6A5C70]">
            Wystaw jedno zlecenie na fotografa, zespół i catering. Każda kategoria dostanie je
            osobno, bez prowizji.
          </p>
        </div>

        <Link
          href={TRASY.dodajZlecenie}
          onClick={() => poWyborze?.()}
          className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-[#F0A62E] hover:bg-[#e29922] transition-colors text-[#241C2B] text-[14px] font-bold rounded-[10px] shadow-xs"
        >
          <span>Wystaw zlecenie</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
