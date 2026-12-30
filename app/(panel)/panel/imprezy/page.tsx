import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { StanPusty } from "@/components/StanPusty";
import { ImprezyFirmyScreen } from "@/components/screens/ImprezyFirmyScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzImprezyFirmy } from "@/lib/db/queries/imprezy";
import { mozeModerowac } from "@/lib/permissions";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = {
  title: "Twoje imprezy",
  description: "Zapowiedzi organizowane przez Twój lokal.",
};

/**
 * Imprezy lokalu.
 *
 * Moderator trafia bezpośrednio do Centrum moderacji na zakładkę dodawania
 * imprez, a zalogowany użytkownik bez lokalu dostaje czytelną wskazówkę
 * zamiast 404 po kliknięciu przycisku z /imprezy.
 */
export default async function Strona() {
  const widz = await widzZZadania(await headers());

  if (mozeModerowac(widz).wolno) {
    redirect("/moderacja?zakladka=imprezy-zlecenia");
  }

  if (widz.rodzaj !== "firma") {
    return (
      <StanPusty
        tytul="Dodawanie imprez otwartych"
        opis="Imprezy otwarte mogą zapowiadać lokale (sale, restauracje, dworki, stodoły). Pojedyncze wydarzenie zgłosisz bez zakładania profilu firmy."
        akcja={{ etykieta: "Zgłoś imprezę", adres: TRASY.zglosImpreze }}
      />
    );
  }

  const imprezy = await pobierzImprezyFirmy(widz, widz.companyId);
  if (!imprezy.ok) notFound();

  return <ImprezyFirmyScreen imprezy={imprezy.dane} />;
}
