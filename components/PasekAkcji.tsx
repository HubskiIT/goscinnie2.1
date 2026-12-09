import Link from "next/link";
import type { ReactNode } from "react";

interface PasekAkcjiProps {
  /** Lewa strona: cena, licznik krótkiej listy. Krótki tekst, jedna linia. */
  fakt?: ReactNode;
  /** Jedna akcja główna. Zawsze po prawej, zawsze w tym samym miejscu. */
  glowna: { etykieta: string; adres: string };
  /** Dodatkowa kontrolka obok akcji głównej, na przykład krótka lista. */
  dodatkowa?: ReactNode;
}

/**
 * Pasek akcji na dole ekranu telefonu.
 *
 * Zastępuje dawny pasek nawigacyjny z pięcioma zakładkami katalogu. Powód
 * z audytu: na karcie lokalu było 19 elementów klikalnych, z czego 18 to
 * nawigacja, a jedyna akcja leżała na wysokości 1904 px, czyli po 2,3 ekranu
 * przewijania. Nawigacja mieszka teraz w menu, a to miejsce niesie dokładnie
 * jedną akcję właściwą dla widoku.
 *
 * Nie jest to `nav`: tu nie ma nawigacji po serwisie, tylko akcja tej strony.
 */
export function PasekAkcji({ fakt, glowna, dodatkowa }: PasekAkcjiProps) {
  return (
    <section
      aria-label="Akcja dla tej strony"
      className="lg:hidden fixed left-0 right-0 bottom-0 z-40 flex items-center gap-3 border-t border-[#EADFD6] bg-[#FBF7F4] px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
    >
      {fakt ? (
        <div className="min-w-0 grow text-[13px] leading-tight text-[#3E3344]">{fakt}</div>
      ) : null}
      <div className={`flex items-center gap-2 ${fakt ? "shrink-0" : "grow"}`}>
        {dodatkowa}
        <Link
          href={glowna.adres}
          className={`flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#F0A62E] px-5 text-[15px] font-bold text-[#241C2B] transition-colors hover:bg-[#e29922] ${
            fakt ? "" : "grow"
          }`}
        >
          {glowna.etykieta}
        </Link>
      </div>
    </section>
  );
}
