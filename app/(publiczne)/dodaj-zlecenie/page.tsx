import type { Metadata } from "next";
import { headers } from "next/headers";
import { NoweZlecenieScreen } from "@/components/screens/NoweZlecenieScreen";
import { OKAZJA_INNA, pobierzOkazje_ } from "@/content/okazje";
import { widzZZadania } from "@/lib/auth/widz";
import { znajdzMiejscowoscDoZlecenia } from "@/lib/db/queries/requests";
import { odczytajDateZAdresu, odczytajGosciZAdresu } from "@/lib/kontekst-klienta";
import { metadaneStrony } from "@/lib/metadane";
import { TRASY } from "@/lib/trasy";
import { PARAMETRY } from "@/lib/wyszukiwanie";

export const metadata: Metadata = metadaneStrony({
  tytul: "Wystaw zlecenie",
  opis: "Opisz raz, czego szukasz, a firmy same przyślą oferty. Bezpłatnie i bez podawania numeru telefonu.",
  sciezka: TRASY.dodajZlecenie,
});

/**
 * Strona jest dostępna dla niezalogowanych i to jest decyzja, nie przeoczenie:
 * wejścia z wyszukiwarki prowadzą wprost tutaj, a ekran zaczynający się od
 * żądania konta odbija większość z nich. Zapis i tak wymaga konta, czego
 * pilnują dwie bariery w `lib/akcje/zlecenia.ts` i `lib/db/queries/requests.ts`.
 */
interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pierwszyTekst(wartosc: string | string[] | undefined): string {
  if (wartosc === undefined) return "";
  const tekst = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  return tekst?.trim() ?? "";
}

export default async function Strona({ searchParams }: Props) {
  const [widz, parametry] = await Promise.all([widzZZadania(await headers()), searchParams]);
  const slugOkazji = pierwszyTekst(parametry.okazja);
  const domyslnaOkazja =
    slugOkazji && (pobierzOkazje_(slugOkazji) || slugOkazji === OKAZJA_INNA.slug) ? slugOkazji : "";

  const frazaMiejscowosci = pierwszyTekst(
    parametry[PARAMETRY.miejscowosc] ?? parametry.miejscowosc,
  );
  const dopasowanaMiejscowosc = frazaMiejscowosci
    ? await znajdzMiejscowoscDoZlecenia(widz, frazaMiejscowosci)
    : null;

  const goscie = odczytajGosciZAdresu(parametry[PARAMETRY.goscie] ?? parametry.liczbaOsob);
  const termin = odczytajDateZAdresu(parametry[PARAMETRY.termin] ?? parametry.data);
  const opis = pierwszyTekst(parametry.opis).slice(0, 1500);

  return (
    <NoweZlecenieScreen
      zalogowany={widz.rodzaj !== "anonim"}
      domyslnaOkazja={domyslnaOkazja}
      domyslneWartosci={{
        miejscowosc: dopasowanaMiejscowosc?.nazwa ?? frazaMiejscowosci,
        cityId: dopasowanaMiejscowosc?.id ?? "",
        liczbaOsob: goscie !== null ? String(goscie) : "",
        dataWydarzenia: termin ?? "",
        opis,
      }}
    />
  );
}
