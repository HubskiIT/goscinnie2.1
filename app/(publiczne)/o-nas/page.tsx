import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ONasScreen } from "@/components/screens/ONasScreen";
import { adresAplikacji } from "@/lib/adres";
import { metadaneStrony } from "@/lib/metadane";
import { okruszkiJsonLd, stronaOPodmiocieJsonLd } from "@/lib/seo";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "O Gościnnie",
  opis:
    "Gościnnie to katalog sal, lokali i usługodawców na uroczystości oraz giełda zleceń. " +
    "Kto za tym stoi, z czego się utrzymujemy i za co nie pobieramy opłat.",
  sciezka: TRASY.oNas,
});

export default function Strona() {
  const adres = adresAplikacji();
  return (
    <>
      <JsonLd
        dane={[
          stronaOPodmiocieJsonLd(adres, TRASY.oNas),
          okruszkiJsonLd([
            { nazwa: "Gościnnie", sciezka: TRASY.glowna },
            { nazwa: "O Gościnnie", sciezka: TRASY.oNas },
          ]),
        ]}
      />
      <ONasScreen />
    </>
  );
}
