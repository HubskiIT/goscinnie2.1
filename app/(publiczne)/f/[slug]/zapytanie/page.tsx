import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ZapytanieScreen } from "@/components/screens/ZapytanieScreen";
import { czyRodzajLokalu } from "@/content/rodzaje-lokali";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzProfilFirmy } from "@/lib/db/queries/firmy";
import { pobierzProfilKlienta } from "@/lib/db/queries/konto";
import { odczytajKontekstZapytania } from "@/lib/kontekst-klienta";
import { metadaneBezIndeksu } from "@/lib/metadane";

export const metadata: Metadata = metadaneBezIndeksu(
  "Zapytanie do firmy",
  "Wyślij zapytanie o termin i wycenę.",
);

export default async function Strona({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, parametry, widz] = await Promise.all([
    params,
    searchParams,
    widzZZadania(await headers()),
  ]);
  const [profil, profilKlienta] = await Promise.all([
    pobierzProfilFirmy(widz, slug),
    pobierzProfilKlienta(widz),
  ]);
  if (!profil?.widocznosc.widoczny) notFound();

  const kontekst = odczytajKontekstZapytania(parametry);

  return (
    <ZapytanieScreen
      firma={{
        slug: profil.slug,
        nazwa: profil.nazwa,
        miasto: profil.miasto,
        powiat: profil.powiat,
      }}
      czyUslugodawca={
        profil.kategorie.length > 0 && profil.kategorie.every((k) => !czyRodzajLokalu(k))
      }
      wolneTerminy={profil.wolneTerminy}
      przyjmujeZapytania={profil.przyjmujeZapytania}
      zalogowany={widz.rodzaj !== "anonim"}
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
