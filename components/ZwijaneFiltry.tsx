"use client";

import { SlidersHorizontal } from "lucide-react";
import { type ReactNode, useState } from "react";

/**
 * Filtry listy schowane na telefonie pod jednym przyciskiem.
 *
 * Na telefonie formularz filtrów zajmował cały pierwszy ekran i lista
 * zaczynała się dopiero po przewinięciu. Od szerokości md filtry są zawsze
 * rozwinięte, a przycisk znika.
 */
export function ZwijaneFiltry({
  ileWlaczonych,
  children,
}: {
  ileWlaczonych: number;
  children: ReactNode;
}) {
  const [otwarte, setOtwarte] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOtwarte((o) => !o)}
        aria-expanded={otwarte}
        className="md:hidden w-full flex items-center justify-center gap-2 text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] rounded-[12px] px-5 py-3"
      >
        <SlidersHorizontal className="w-4 h-4" />
        {otwarte ? "Ukryj filtry" : ileWlaczonych > 0 ? `Filtruj (${ileWlaczonych})` : "Filtruj"}
      </button>
      <div className={otwarte ? "mt-4 md:mt-0" : "hidden md:block"}>{children}</div>
    </>
  );
}
