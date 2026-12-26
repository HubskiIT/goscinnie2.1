import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { StanPusty } from "@/components/StanPusty";
import { ImprezyFirmyScreen } from "@/components/screens/ImprezyFirmyScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzImprezyFirmy } from "@/lib/db/queries/imprezy";
import { mozeModerowac } from "@/lib/permissions";
import { adresZdjecia } from "@/lib/zdjecia/skladowanie";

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
        opis="Imprezy otwarte mogą zapowiadać lokale (sale, restauracje, dworki, stodoły). Dodaj swój lokal do katalogu bezpłatnie, aby wystawiać wydarzenia."
        akcja={{ etykieta: "Dodaj swój lokal", adres: "/rejestracja-firmy" }}
      />
    );
  }

  const imprezy = await pobierzImprezyFirmy(widz, widz.companyId);
  if (!imprezy.ok) notFound();

  const zAdresami = imprezy.dane.map((impreza) => ({
    ...impreza,
    zdjecia: impreza.zdjecia.flatMap((z) => {
      const adres = adresZdjecia(z.sciezka);
      return adres ? [{ id: z.id, adres }] : [];
    }),
  }));

  return <ImprezyFirmyScreen imprezy={zAdresami} />;
}
