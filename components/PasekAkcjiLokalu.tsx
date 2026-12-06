"use client";

import { PasekAkcji } from "@/components/PasekAkcji";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";

interface PasekAkcjiLokaluProps {
  nazwa: string;
  /** Cena już sformatowana, na przykład „od 650 zł". Bez ceny pasek jej nie pokazuje. */
  cena: string | null;
}

/**
 * Pasek akcji karty lokalu: cena po lewej, zapytanie po prawej.
 *
 * Przed zmianą „Zapytaj o termin i wycenę" leżało na wysokości 1904 px,
 * czyli po 2,3 ekranu przewijania, a wyżej był numer telefonu lokalu.
 * Tutaj akcja jest widoczna od pierwszego ekranu i prowadzi do formularza
 * na tej samej stronie, bez przeładowania.
 */
export function PasekAkcjiLokalu({ nazwa, cena }: PasekAkcjiLokaluProps) {
  const { lista, przelacz } = useKrotkaLista();
  const odlozony = lista.includes(nazwa);

  return (
    <PasekAkcji
      fakt={
        cena ? (
          <>
            <span className="font-bold text-[#241C2B]">{cena}</span>
            <br />
            za osobę
          </>
        ) : null
      }
      glowna={{ etykieta: "Zapytaj o termin", adres: "#zapytanie" }}
      dodatkowa={
        <button
          type="button"
          onClick={() => przelacz(nazwa)}
          aria-pressed={odlozony}
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border px-3 text-[14px] font-semibold transition-colors ${
            odlozony
              ? "border-[#3F5142] bg-[#E7EDE7] text-[#3F5142]"
              : "border-[#D9CCC2] bg-white text-[#241C2B]"
          }`}
        >
          {odlozony ? "✓ Odłożony" : "Odłóż"}
        </button>
      }
    />
  );
}
