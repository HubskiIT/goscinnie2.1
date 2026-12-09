"use client";

import { usePathname } from "next/navigation";
import { PasekAkcji } from "@/components/PasekAkcji";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";
import { adresDodajZlecenieZKontekstem } from "@/lib/kontekst-klienta";

function wyciagnijOkazjeZeSciezki(sciezka: string): string | null {
  if (!sciezka.startsWith("/okazje/")) return null;
  const segmenty = sciezka.split("/").filter(Boolean);
  return segmenty[1] ?? null;
}

function wyciagnijMiejscowoscZOkazji(sciezka: string): string | null {
  if (!sciezka.startsWith("/okazje/")) return null;
  const segmenty = sciezka.split("/").filter(Boolean);
  return segmenty[2] ?? null;
}

/**
 * Pasek akcji dla widoków katalogowych.
 *
 * Strona główna (`/`), karta lokalu (`/f/...`), formularz zlecenia oraz
 * krótka lista nie pokazują dolnego paska.
 */
export function PasekAkcjiSciezki() {
  const sciezka = usePathname();
  const { lista } = useKrotkaLista();

  if (
    sciezka === "/" ||
    sciezka.startsWith("/f/") ||
    sciezka === "/dodaj-zlecenie" ||
    sciezka === "/krotka-lista"
  ) {
    return null;
  }

  if (sciezka.startsWith("/lokale") || sciezka.startsWith("/okazje")) {
    if (lista.length === 0) {
      const adresZlecenia = adresDodajZlecenieZKontekstem({
        okazja: wyciagnijOkazjeZeSciezki(sciezka),
        miejscowosc: wyciagnijMiejscowoscZOkazji(sciezka),
      });
      return <PasekAkcji glowna={{ etykieta: "Wystaw zlecenie", adres: adresZlecenia }} />;
    }
    return (
      <PasekAkcji
        fakt={
          <>
            <span className="font-bold text-[#241C2B]">Krótka lista: {lista.length}</span>
            <br />
            Zapytaj wszystkie naraz.
          </>
        }
        glowna={{ etykieta: `Wyślij zapytanie (${lista.length})`, adres: "/krotka-lista" }}
      />
    );
  }

  if (sciezka.startsWith("/uslugodawcy")) {
    return <PasekAkcji glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }} />;
  }

  return null;
}
