"use client";

import Link from "next/link";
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

  if (sciezka === "/") {
    return (
      <PasekAkcji
        glowna={{ etykieta: "Znajdź lokal", adres: "/lokale" }}
        dodatkowa={
          <Link
            href="/dodaj-zlecenie"
            className="flex min-h-[44px] items-center rounded-[12px] border border-[#D9CCC2] bg-white px-4 text-[14px] font-semibold text-[#241C2B]"
          >
            Wystaw zlecenie
          </Link>
        }
      />
    );
  }

  if (sciezka.startsWith("/lokale") || sciezka.startsWith("/okazje")) {
    if (lista.length === 0) {
      return (
        <PasekAkcji
          fakt="Odkładaj obiekty na krótką listę i zapytaj wszystkie naraz."
          glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }}
        />
      );
    }
    return (
      <PasekAkcji
        fakt={
          <>
            <span className="font-bold text-[#241C2B]">Krótka lista: {lista.length}</span>
            <br />
            Jedno zapytanie do wszystkich naraz.
          </>
        }
        glowna={{ etykieta: `Wyślij zapytanie (${lista.length})`, adres: "/dodaj-zlecenie" }}
      />
    );
  }

  if (sciezka.startsWith("/uslugodawcy")) {
    return (
      <PasekAkcji
        fakt="Nie chcesz obdzwaniać? Opisz wydarzenie raz."
        glowna={{ etykieta: "Wystaw zlecenie", adres: "/dodaj-zlecenie" }}
      />
    );
  }

  return null;
}
