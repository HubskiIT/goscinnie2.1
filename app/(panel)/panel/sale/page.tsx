import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { StanPusty } from "@/components/StanPusty";
import { SaleFirmyScreen } from "@/components/screens/SaleFirmyScreen";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzSaleDoPanelu } from "@/lib/db/queries/sale";

export const metadata: Metadata = {
  title: "Twoje sale",
  description: "Sale i przestrzenie Twojego obiektu.",
};

/**
 * Sale obiektu.
 *
 * Zalogowany bez lokalu dostaje czytelną wskazówkę zamiast 404: ta strona
 * bywa odwiedzana z panelu, a przycisk prowadzący pod adres, który odpowie
 * błędem, jest gorszy niż jego brak.
 *
 * STRONA OBSŁUGUJE JEDNĄ FIRMĘ: tę, na którą rozwiązał się widz. Człowiek
 * należący do kilku firm zobaczy sale tylko jednej z nich i nie ma tu
 * przełącznika. To samo ograniczenie ma `/panel/imprezy` i wynika z tego,
 * że `Widz` niesie jeden `companyId` naraz. Zostawione świadomie, bo
 * przełącznik firmy jest zmianą w warstwie widza, a nie na tej stronie.
 *
 * Nagłówek celowo NIE NAZYWA firmy. Pierwsza wersja brała nazwę z listy
 * własnych firm człowieka, czyli pierwszą z brzegu, a sale pokazywała z tej
 * z widza. Przy kimś z czterema firmami nagłówek nazywał jedną, a lista
 * należała do innej, i nic tego nie zdradzało.
 */
export default async function Strona() {
  const widz = await widzZZadania(await headers());

  if (widz.rodzaj !== "firma") {
    return (
      <StanPusty
        tytul="Sale i przestrzenie"
        opis="Sale opisują lokale (sale weselne, restauracje, dworki, hotele). Dodaj swój lokal do katalogu bezpłatnie, aby opisać, co wynajmujesz."
        akcja={{ etykieta: "Dodaj swój lokal", adres: "/rejestracja-firmy" }}
      />
    );
  }

  const sale = await pobierzSaleDoPanelu(widz, widz.companyId);
  if (!sale.ok) notFound();

  return <SaleFirmyScreen sale={sale.dane} />;
}
