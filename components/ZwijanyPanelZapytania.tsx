"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

const KOTWICA = "#zapytanie";

/**
 * Formularz zapytania zwinięty do jednego przycisku „Zapytaj o termin”.
 *
 * `<details>`, a nie własny stan, bo działa bez JavaScriptu i sam mówi
 * czytnikowi ekranu, czy jest rozwinięty.
 *
 * Każde wejście z odnośnika `#zapytanie` (pasek na telefonie, lista
 * usługodawców, powrót z logowania) rozwija formularz. Inaczej człowiek,
 * który już kliknął „Zapytaj o termin”, trafiałby na drugi taki sam przycisk.
 */
export function ZwijanyPanelZapytania({
  otwarty,
  children,
}: {
  /** Otwarty od razu, gdy adres niesie już termin albo liczbę gości. */
  otwarty: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const rozwin = () => {
      if (panel.current) panel.current.open = true;
    };
    const przyZmianieAdresu = () => {
      if (window.location.hash === KOTWICA) rozwin();
    };
    // Osobno kliknięcie: przy kotwicy już obecnej w adresie `hashchange` milczy.
    const przyKliknieciu = (zdarzenie: MouseEvent) => {
      const cel = zdarzenie.target;
      if (cel instanceof Element && cel.closest(`a[href$="${KOTWICA}"]`)) rozwin();
    };

    if (otwarty) rozwin();
    przyZmianieAdresu();
    window.addEventListener("hashchange", przyZmianieAdresu);
    document.addEventListener("click", przyKliknieciu);
    return () => {
      window.removeEventListener("hashchange", przyZmianieAdresu);
      document.removeEventListener("click", przyKliknieciu);
    };
  }, [otwarty]);

  return (
    <details ref={panel} className="group">
      <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-3 cursor-pointer rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] transition-colors px-5 py-4 text-[17px] font-bold text-[#241C2B]">
        Zapytaj o termin
        <ChevronDown
          className="w-5 h-5 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="pt-5">{children}</div>
    </details>
  );
}
