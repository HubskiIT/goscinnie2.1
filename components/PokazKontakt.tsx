"use client";

import { useActionState } from "react";
import { odslonKontakt } from "@/lib/akcje/odsloniecia";
import { STAN_ZAKRYTY } from "@/lib/odsloniecia";

const ETYKIETA = {
  telefon: "Pokaż numer",
  email: "Pokaż e-mail",
} as const;

/**
 * Przycisk, który po naciśnięciu zamienia się w numer telefonu albo e-mail.
 *
 * Wartości nie dostaje we właściwościach i nie może: trafiłaby do kodu strony,
 * więc robot miałby ją bez naciskania. Przychodzi dopiero w odpowiedzi akcji.
 */
export function PokazKontakt({
  slug,
  dana,
  nazwaFirmy,
  wyrozniony = false,
}: {
  slug: string;
  dana: "telefon" | "email";
  nazwaFirmy: string;
  /** Duży przycisk, gdy telefon jest jedyną drogą kontaktu. */
  wyrozniony?: boolean;
}) {
  const [stan, akcja, czeka] = useActionState(odslonKontakt, STAN_ZAKRYTY);

  const klasaPrzycisku = wyrozniony
    ? "flex min-h-[44px] w-full items-center justify-center rounded-[12px] border-0 bg-[#F0A62E] px-5 text-[15px] font-bold text-[#241C2B] hover:bg-[#e29922] transition-colors cursor-pointer disabled:opacity-60"
    : "inline-flex min-h-[44px] items-center rounded-[10px] border border-[#E2D5CA] bg-[#FBF7F4] px-4 text-[15px] font-semibold text-[#241C2B] hover:bg-[#F2E9E2] transition-colors cursor-pointer disabled:opacity-60";

  return (
    <div aria-live="polite">
      {stan.status === "odsloniete" ? (
        <a
          href={stan.odnosnik}
          rel="nofollow"
          className={
            wyrozniony
              ? klasaPrzycisku
              : "inline-flex min-h-[44px] items-center break-all text-[15px] font-semibold text-[#241C2B] underline decoration-[#E2D5CA] underline-offset-4 hover:decoration-[#241C2B]"
          }
        >
          {wyrozniony ? `Zadzwoń: ${stan.wartosc}` : stan.wartosc}
        </a>
      ) : (
        <form action={akcja}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="dana" value={dana} />
          <button
            type="submit"
            disabled={czeka}
            aria-label={`${ETYKIETA[dana]}: ${nazwaFirmy}`}
            className={klasaPrzycisku}
          >
            {czeka ? "Chwileczkę..." : ETYKIETA[dana]}
          </button>
          {stan.status === "blad" ? (
            <p className="m-0 mt-2 text-[14px] leading-[1.5] text-[#3E3344]">{stan.tresc}</p>
          ) : null}
        </form>
      )}
    </div>
  );
}
