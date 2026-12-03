import type { Metadata } from "next";
import { headers } from "next/headers";
import { JsonLd } from "@/components/JsonLd";
import { UslugodawcyScreen } from "@/components/screens/UslugodawcyScreen";
import { pobierzKategorie_ } from "@/content/kategorie";
import { pobierzUslugodawcow } from "@/content/ogloszenia";
import { widzZZadania } from "@/lib/auth/widz";
import { uslugodawcyZBazy } from "@/lib/katalog";
import { metadaneStrony } from "@/lib/metadane";
import { listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { TRASY, firma as trasaFirmy } from "@/lib/trasy";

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
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: "Usługodawcy", sciezka: TRASY.uslugodawcy },
    ]),
    ...(zBazy.length > 0
      ? [
          listaPozycjiJsonLd(
            "Usługodawcy na uroczystości",
            zBazy.slice(0, 50).map((u) => ({ nazwa: u.nazwa, sciezka: trasaFirmy(u.slug) })),
          ),
        ]
      : []),
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <UslugodawcyScreen
        uslugodawcy={[...zBazy, ...pobierzUslugodawcow()]}
        {...(kategoria ? { kategoria: kategoria.slug } : {})}
      />
    </>
  );
}
