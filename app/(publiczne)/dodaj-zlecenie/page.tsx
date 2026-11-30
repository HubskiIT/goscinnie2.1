import type { Metadata } from "next";
import { headers } from "next/headers";
import { NoweZlecenieScreen } from "@/components/screens/NoweZlecenieScreen";
import { OKAZJA_INNA, pobierzOkazje_ } from "@/content/okazje";
import { widzZZadania } from "@/lib/auth/widz";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Wystaw zlecenie",
  opis: "Opisz raz, czego szukasz, a firmy same przyślą oferty. Bezpłatnie i bez podawania numeru telefonu.",
  sciezka: TRASY.dodajZlecenie,
});

/**
 * Strona jest dostępna dla niezalogowanych i to jest decyzja, nie przeoczenie:
 * wejścia z wyszukiwarki prowadzą wprost tutaj, a ekran zaczynający się od
 * żądania konta odbija większość z nich. Zapis i tak wymaga konta, czego
 * pilnują dwie bariery w `lib/akcje/zlecenia.ts` i `lib/db/queries/requests.ts`.
 */
interface Props {
  searchParams: Promise<{ okazja?: string }>;
}

export default async function Strona({ searchParams }: Props) {
  const [widz, parametry] = await Promise.all([widzZZadania(await headers()), searchParams]);
  const slugOkazji = parametry.okazja;
  const domyslnaOkazja =
    slugOkazji && (pobierzOkazje_(slugOkazji) || slugOkazji === OKAZJA_INNA.slug) ? slugOkazji : "";

  return (
    <NoweZlecenieScreen zalogowany={widz.rodzaj !== "anonim"} domyslnaOkazja={domyslnaOkazja} />
  );
}
