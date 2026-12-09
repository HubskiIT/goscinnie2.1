import type { Metadata } from "next";
import { PoradnikScreen } from "@/components/screens/PoradnikScreen";
import { wpisyDoPublikacji } from "@/content/poradnik";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Poradnik",
  opis: "Ile kosztuje wesele, komunia, chrzciny i stypa. Liczby policzone z katalogu Gościnnie, z datą i liczbą obiektów.",
  sciezka: TRASY.poradnik,
});

export default function Strona() {
  return <PoradnikScreen wpisy={wpisyDoPublikacji()} />;
}
