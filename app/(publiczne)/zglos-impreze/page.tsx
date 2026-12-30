import type { Metadata } from "next";
import { ZglosImprezeScreen } from "@/components/screens/ZglosImprezeScreen";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Zgłoś imprezę bez zakładania konta",
  opis: "Organizujesz sylwestra, bal karnawałowy albo kolację tematyczną? Zgłoś wydarzenie jednym formularzem, bezpłatnie i bez prowizji od biletów.",
  sciezka: TRASY.zglosImpreze,
});

export default function Strona() {
  return <ZglosImprezeScreen />;
}
