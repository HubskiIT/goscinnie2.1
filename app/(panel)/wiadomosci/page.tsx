import type { Metadata } from "next";
import { headers } from "next/headers";
import { WiadomosciScreen } from "@/components/screens/WiadomosciScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzMojeWiadomosci } from "@/lib/db/queries/zapytania";

export const metadata: Metadata = {
  title: "Wiadomości",
  description: "Rozmowy z lokalami i usługodawcami.",
};

interface Props {
  searchParams: Promise<{ watek?: string }>;
}

export default async function Strona({ searchParams }: Props) {
  const [widz, parametry] = await Promise.all([widzZZadania(await headers()), searchParams]);
  const skrzynka = await pobierzMojeWiadomosci(widz);

  return <WiadomosciScreen skrzynka={skrzynka} domyslnyWatekId={parametry.watek} />;
}
