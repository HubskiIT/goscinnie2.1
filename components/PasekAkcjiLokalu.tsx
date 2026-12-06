"use client";

import { PasekAkcji } from "@/components/PasekAkcji";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";

interface PasekAkcjiLokaluProps {
  slug: string;
  nazwa: string;
  /** Cena już sformatowana, na przykład „od 650 zł". Bez ceny pasek jej nie pokazuje. */
  cena: string | null;
}

/**
 * Pasek akcji karty lokalu: cena po lewej, zapytanie po prawej.
 */
export function PasekAkcjiLokalu({ slug, nazwa, cena }: PasekAkcjiLokaluProps) {
  const { czyNaLiscie, przelacz } = useKrotkaLista();
  const odlozony = czyNaLiscie(slug);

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
          onClick={() => przelacz({ slug, nazwa })}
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
