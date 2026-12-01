import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PodgladPozyskaniaScreen } from "@/components/screens/PodgladPozyskaniaScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzPodgladPozyskania } from "@/lib/db/queries/pozyskania";
import { metadaneBezIndeksu } from "@/lib/metadane";

interface Props {
  params: Promise<{ token: string }>;
}

/**
 * Podgląd wpisu dla firmy, która dostała od nas maila.
 *
 * Strona jest poza indeksem i nie wysyła nagłówka Referer. Token w adresie
 * jest kluczem do zgody, więc nie może wyciec do wyszukiwarki ani do serwera
 * ze zdjęciami źródła, z którego podgląd je wyświetla.
 */
export const metadata: Metadata = {
  ...metadaneBezIndeksu("Podgląd wpisu", "Wpis przygotowany do akceptacji przez firmę."),
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function Strona({ params }: Props) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) notFound();

  const widz = await widzZZadania(await headers());
  const podglad = await pobierzPodgladPozyskania(widz, token);
  if (!podglad) notFound();

  return <PodgladPozyskaniaScreen token={token} podglad={podglad} />;
}
