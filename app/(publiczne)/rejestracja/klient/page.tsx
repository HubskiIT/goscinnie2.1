import type { Metadata } from "next";
import { RejestracjaKlientaScreen } from "@/components/screens/RejestracjaKlientaScreen";
import { metadaneStrony } from "@/lib/metadane";
import { bezpiecznyPowrot, TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Konto klienta",
  opis: "Załóż konto, żeby wystawić zlecenie i zbierać oferty w jednym miejscu.",
  sciezka: TRASY.rejestracjaKlienta,
});

interface Props {
  searchParams: Promise<{ powrot?: string }>;
}

export default async function Strona({ searchParams }: Props) {
  const { powrot } = await searchParams;
  return <RejestracjaKlientaScreen powrot={bezpiecznyPowrot(powrot)} />;
}
