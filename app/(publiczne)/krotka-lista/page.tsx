import type { Metadata } from "next";
import { headers } from "next/headers";
import { KrotkaListaScreen } from "@/components/screens/KrotkaListaScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzProfilKlienta } from "@/lib/db/queries/konto";
import { odczytajKontekstZapytania } from "@/lib/kontekst-klienta";
import { metadaneBezIndeksu } from "@/lib/metadane";

export const metadata: Metadata = metadaneBezIndeksu(
  "Krótka lista — zapytaj wybrane lokale",
  "Wyślij jedno zapytanie do wszystkich odłożonych lokali naraz.",
);

export default async function Strona({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [widz, parametry] = await Promise.all([widzZZadania(await headers()), searchParams]);
  const profilKlienta = await pobierzProfilKlienta(widz);
  const kontekst = odczytajKontekstZapytania(parametry);

  return (
    <KrotkaListaScreen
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
