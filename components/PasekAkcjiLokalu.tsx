"use client";

import { Bookmark, Check } from "lucide-react";
import Link from "next/link";
import { PasekAkcji } from "@/components/PasekAkcji";
import { MAKS_KROTKA_LISTA, useKrotkaLista } from "@/hooks/use-krotka-lista";
import { TRASY } from "@/lib/trasy";

interface PasekAkcjiLokaluProps {
  slug: string;
  nazwa: string;
  /** Cena już sformatowana, na przykład „od 650 zł". Bez ceny pasek jej nie pokazuje. */
  cena: string | null;
  zdjecie?: string | null | undefined;
  lokalizacja?: string | null | undefined;
}

/**
 * Pasek akcji karty lokalu: cena po lewej, zapytanie po prawej.
 */
export function PasekAkcjiLokalu({
  slug,
  nazwa,
  cena,
  zdjecie,
  lokalizacja,
}: PasekAkcjiLokaluProps) {
  const { czyNaLiscie, pelna, przelacz } = useKrotkaLista();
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
          onClick={() => przelacz({ slug, nazwa, zdjecie, lokalizacja, cena })}
          disabled={!odlozony && pelna}
          aria-pressed={odlozony}
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border px-3 text-[14px] font-semibold transition-colors disabled:opacity-50 ${
            odlozony
              ? "border-[#3F5142] bg-[#E7EDE7] text-[#3F5142]"
              : "border-[#D9CCC2] bg-white text-[#241C2B]"
          }`}
        >
          {odlozony ? "✓ Na liście" : "Do listy"}
        </button>
      }
    />
  );
}

export function PrzyciskKrotkiejListy({
  slug,
  nazwa,
  cena,
  zdjecie,
  lokalizacja,
}: PasekAkcjiLokaluProps) {
  const { lista, czyNaLiscie, pelna, przelacz } = useKrotkaLista();
  const odlozony = czyNaLiscie(slug);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => przelacz({ slug, nazwa, zdjecie, lokalizacja, cena })}
        disabled={!odlozony && pelna}
        aria-pressed={odlozony}
        className={`inline-flex items-center gap-2 rounded-[10px] border px-3.5 py-2 text-[13.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
          odlozony
            ? "border-[#3F5142] bg-[#E7EDE7] text-[#3F5142]"
            : "border-[#E2D5CA] bg-[#FBF7F4] text-[#241C2B] hover:border-[#241C2B]"
        }`}
      >
        {odlozony ? (
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Bookmark className="w-4 h-4 shrink-0 text-[#6A5C70]" aria-hidden="true" />
        )}
        <span>
          {odlozony
            ? `Na krótkiej liście (${lista.length}/${MAKS_KROTKA_LISTA})`
            : !odlozony && pelna
              ? `Lista pełna (${MAKS_KROTKA_LISTA}/${MAKS_KROTKA_LISTA})`
              : "Dodaj do krótkiej listy"}
        </span>
      </button>

      {lista.length > 0 && (
        <Link
          href={TRASY.krotkaLista}
          className="text-[13px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
        >
          Otwórz listę ({lista.length})
        </Link>
      )}
    </div>
  );
}
