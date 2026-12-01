import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PodgladPozyskaniaScreen } from "@/components/screens/PodgladPozyskaniaScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzWpisDlaFirmy } from "@/lib/db/queries/pozyskania";
import { metadaneBezIndeksu } from "@/lib/metadane";

interface Props {
  params: Promise<{ token: string }>;
}

/**
 * Strona dla firmy, która dostała od nas maila o wpisie.
 *
 * Strona jest poza indeksem i nie wysyła nagłówka Referer. Token w adresie
 * pozwala usunąć wpis, więc nie może wyciec do wyszukiwarki ani do serwisów,
 * do których prowadzą odnośniki.
 */
export const metadata: Metadata = {
  ...metadaneBezIndeksu("Państwa wpis w Gościnnie", "Zarządzanie wpisem firmy w katalogu."),
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function Strona({ params }: Props) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) notFound();

  const widz = await widzZZadania(await headers());
  const wpis = await pobierzWpisDlaFirmy(widz, token);
  if (!wpis) notFound();

  return <PodgladPozyskaniaScreen token={token} wpis={wpis} />;
}
