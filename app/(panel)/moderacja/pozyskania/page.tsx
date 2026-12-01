import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PozyskaniaScreen } from "@/components/screens/PozyskaniaScreen";
import { adresAplikacji } from "@/lib/adres";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzPozyskania } from "@/lib/db/queries/pozyskania";

export const metadata: Metadata = {
  title: "Pozyskania",
  description: "Firmy z publicznych ogłoszeń, przed zgodą na wpis.",
  robots: { index: false, follow: false },
};

/**
 * Panel pozyskań. Bez roli moderatora adres nie istnieje, z tego samego
 * powodu co /moderacja: komunikat o braku uprawnień potwierdzałby, gdzie
 * szukać panelu.
 */
export default async function Strona() {
  const widz = await widzZZadania(await headers());
  const wynik = await pobierzPozyskania(widz);
  if (!wynik.ok) notFound();

  return <PozyskaniaScreen pozyskania={wynik.dane} adresSerwisu={adresAplikacji()} />;
}
