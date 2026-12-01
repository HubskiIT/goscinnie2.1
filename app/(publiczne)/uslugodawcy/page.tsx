import type { Metadata } from "next";
import { headers } from "next/headers";
import { UslugodawcyScreen } from "@/components/screens/UslugodawcyScreen";
import { pobierzKategorie_ } from "@/content/kategorie";
import { pobierzUslugodawcow } from "@/content/ogloszenia";
import { widzZZadania } from "@/lib/auth/widz";
import { uslugodawcyZBazy } from "@/lib/katalog";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Usługodawcy na uroczystości",
  opis: "Fotografowie, muzyka, catering i dekoracje na Twoją uroczystość. Ceny od, bez prowizji od umów.",
  sciezka: TRASY.uslugodawcy,
});

interface Props {
  searchParams: Promise<{ kategoria?: string }>;
}

export default async function Strona({ searchParams }: Props) {
  const [zBazy, parametry] = await Promise.all([
    uslugodawcyZBazy(await widzZZadania(await headers())),
    searchParams,
  ]);
  const kategoria = parametry.kategoria ? pobierzKategorie_(parametry.kategoria) : undefined;
  return (
    <UslugodawcyScreen
      uslugodawcy={[...zBazy, ...pobierzUslugodawcow()]}
      {...(kategoria ? { kategoria: kategoria.slug } : {})}
    />
  );
}
