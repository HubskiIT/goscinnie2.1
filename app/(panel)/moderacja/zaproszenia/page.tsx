import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ZaproszeniaScreen } from "@/components/screens/ZaproszeniaScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzFirmyDoZaproszenia } from "@/lib/db/queries/zaproszenia";

export const metadata: Metadata = {
  title: "Zaproszenia do przejęcia",
  description: "Wpisy czekające na odbiór przez firmę.",
  robots: { index: false, follow: false },
};

/**
 * Panel zaproszeń. Bez roli moderatora adres nie istnieje, z tego samego
 * powodu co /moderacja i /moderacja/pozyskania: komunikat o braku uprawnień
 * potwierdzałby, gdzie szukać panelu.
 */
export default async function Strona() {
  const widz = await widzZZadania(await headers());
  const wynik = await pobierzFirmyDoZaproszenia(widz);
  if (!wynik.ok) notFound();

  return <ZaproszeniaScreen firmy={wynik.dane} />;
}
