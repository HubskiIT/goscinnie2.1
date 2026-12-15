import type { Metadata } from "next";
import { RejestracjaKlientaScreen } from "@/components/screens/RejestracjaKlientaScreen";
import { metadaneBezIndeksu } from "@/lib/metadane";
import { bezpiecznyPowrot } from "@/lib/trasy";

/**
 * Formularz konta klienta, poza indeksem.
 *
 * Przy zapytaniu o samą domenę „Konto klienta” wychodziło w wynikach nad
 * stroną główną. Człowiek, który wpisuje w wyszukiwarkę nazwę serwisu,
 * nie szuka formularza rejestracji, tylko serwisu.
 */
export const metadata: Metadata = metadaneBezIndeksu(
  "Konto klienta",
  "Załóż konto, żeby wystawić zlecenie i zbierać oferty w jednym miejscu.",
);

interface Props {
  searchParams: Promise<{ powrot?: string }>;
}

export default async function Strona({ searchParams }: Props) {
  const { powrot } = await searchParams;
  return <RejestracjaKlientaScreen powrot={bezpiecznyPowrot(powrot)} />;
}
