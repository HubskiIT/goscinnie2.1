import type { Metadata } from "next";
import { PoradnikScreen, type PozycjaListy } from "@/components/screens/PoradnikScreen";
import { pobierzOkazje_ } from "@/content/okazje";
import { wpisyDoPublikacji } from "@/content/poradnik";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Poradnik",
  opis: "Ile kosztuje wesele, komunia, chrzciny i stypa. Liczby policzone z katalogu Gościnnie, z datą i liczbą obiektów.",
  sciezka: TRASY.poradnik,
});

export default function Strona() {
  const pozycje: PozycjaListy[] = wpisyDoPublikacji().map((wpis) => ({
    wpis,
    // Okazja spoza słownika nie powinna się zdarzyć, ale wpis ma się
    // wyświetlić także wtedy: etykieta jest ozdobą, nie treścią.
    nazwaOkazji: pobierzOkazje_(wpis.okazja)?.nazwa ?? "Poradnik",
  }));
  return <PoradnikScreen pozycje={pozycje} />;
}
