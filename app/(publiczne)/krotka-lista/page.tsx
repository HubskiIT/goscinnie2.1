import type { Metadata } from "next";
import { headers } from "next/headers";
import { KrotkaListaScreen } from "@/components/screens/KrotkaListaScreen";
import { cenaNaKarcie, zlote } from "@/content/format";
import { pobierzLokale, pobierzUslugodawcow } from "@/content/ogloszenia";
import type { PozycjaKrotkiejListy } from "@/hooks/use-krotka-lista";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzPubliczneLokale } from "@/lib/cache-katalog";
import { pobierzProfilKlienta } from "@/lib/db/queries/konto";
import { uslugodawcyZBazy } from "@/lib/katalog";
import { odczytajKontekstZapytania } from "@/lib/kontekst-klienta";
import { metadaneBezIndeksu } from "@/lib/metadane";

export const metadata: Metadata = metadaneBezIndeksu(
  "Krótka lista — zapytaj wybrane obiekty",
  "Wyślij jedno zapytanie do wszystkich odłożonych lokali i usługodawców naraz.",
);

export default async function Strona({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [widz, parametry, lokaleBaza] = await Promise.all([
    widzZZadania(await headers()),
    searchParams,
    pobierzPubliczneLokale(),
  ]);
  const [profilKlienta, uslugodawcyBaza] = await Promise.all([
    pobierzProfilKlienta(widz),
    uslugodawcyZBazy(widz),
  ]);
  const kontekst = odczytajKontekstZapytania(parametry);

  const znanePozycje: PozycjaKrotkiejListy[] = [
    ...[...lokaleBaza, ...pobierzLokale()].map((l) => ({
      slug: l.slug,
      nazwa: l.nazwa,
      zdjecie: l.zdjecie ?? null,
      lokalizacja: l.miejscowosc.nazwa,
      cena: cenaNaKarcie(l)?.glowna ?? null,
    })),
    ...[...uslugodawcyBaza, ...pobierzUslugodawcow()].map((u) => ({
      slug: u.slug,
      nazwa: u.nazwa,
      zdjecie: u.zdjecie ?? null,
      lokalizacja: u.miejscowosc.nazwa,
      cena: u.cenaOdGrosze === null ? null : `od ${zlote(u.cenaOdGrosze)}`,
    })),
  ];

  return (
    <KrotkaListaScreen
      zalogowany={widz.rodzaj !== "anonim"}
      znanePozycje={znanePozycje}
      domyslneZapytanie={{
        imie: profilKlienta?.imie ?? "",
        telefon: profilKlienta?.telefon ?? "",
        dataWydarzenia: kontekst.termin ?? "",
        liczbaOsob: kontekst.goscie !== null ? String(kontekst.goscie) : "",
        wiadomosc: kontekst.wiadomosc ?? "",
      }}
    />
  );
}
