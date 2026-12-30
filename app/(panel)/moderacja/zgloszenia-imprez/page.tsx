import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ZgloszeniaImprezScreen } from "@/components/screens/ZgloszeniaImprezScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzZgloszeniaImprez } from "@/lib/db/queries/zgloszenia-imprez";
import { adresZdjecia } from "@/lib/zdjecia/skladowanie";

export const metadata: Metadata = {
  title: "Zgłoszenia imprez",
  description: "Imprezy zgłoszone bez konta, przed publikacją.",
  robots: { index: false, follow: false },
};

/** Bez roli moderatora adres nie istnieje, z tego samego powodu co /moderacja. */
export default async function Strona() {
  const widz = await widzZZadania(await headers());
  const wynik = await pobierzZgloszeniaImprez(widz);
  if (!wynik.ok) notFound();

  return (
    <ZgloszeniaImprezScreen
      lokale={wynik.dane.lokale}
      zgloszenia={wynik.dane.zgloszenia.map(({ plakatSciezka, ...zgloszenie }) => ({
        ...zgloszenie,
        plakat: plakatSciezka === null ? null : adresZdjecia(plakatSciezka),
      }))}
    />
  );
}
