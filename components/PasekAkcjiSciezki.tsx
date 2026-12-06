"use client";

import { usePathname } from "next/navigation";
import { PasekAkcji } from "@/components/PasekAkcji";
import { useKrotkaLista } from "@/hooks/use-krotka-lista";

/**
 * Pasek akcji dla widoków, które same go nie składają.
 *
 * Karta lokalu ma własny (`PasekAkcjiLokalu`), bo zna cenę i nazwę obiektu.
 * Tam, gdzie nie ma jednej oczywistej akcji, pasek nie pojawia się wcale:
 * pasek wystawiony na siłę zabiera 64 px ekranu i niczego nie załatwia.
 */
export function PasekAkcjiSciezki() {
  const sciezka = usePathname();
  const { lista } = useKrotkaLista();

  // Karta lokalu i formularze mają własną akcję główną w treści strony.
  if (sciezka.startsWith("/f/") || sciezka === "/dodaj-zlecenie") return null;

  /*
   * Na stronie glownej pasek nie powtarza wyszukiwarki, ktora stoi tuz
   * nad nim w hero. Niesie druga droge, ktorej hero nie pokazuje: zamiast
   * szukac samemu, opisac wydarzenie i poczekac na oferty.
   */
  if (sciezka === "/") {
    return <PasekAkcji glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }} />;
  }

  if (sciezka.startsWith("/lokale") || sciezka.startsWith("/okazje")) {
    if (lista.length === 0) {
      return <PasekAkcji glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }} />;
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
        glowna={{ etykieta: `Wyślij zapytanie (${lista.length})`, adres: "/dodaj-zlecenie" }}
      />
    );
  }

  if (sciezka.startsWith("/uslugodawcy")) {
    return <PasekAkcji glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }} />;
  }

  return null;
}
