import type { Metadata } from "next";
import { headers } from "next/headers";
import { ZleceniaScreen } from "@/components/screens/ZleceniaScreen";
import { pobierzOkazje_ } from "@/content/okazje";
import { widzZZadania } from "@/lib/auth/widz";
import { type ListaDlaWidza, pobierzListeDlaWidza } from "@/lib/db/queries/requests";
import { type KryteriaZlecen, odczytajKryteriaZlecen, wyszukajZlecenia } from "@/lib/filtry";
import { metadaneStrony } from "@/lib/metadane";
import { widocznoscZlecenia } from "@/lib/permissions";
import { TRASY } from "@/lib/trasy";
import {
  pelnyZakresGieldy,
  type ZlecenieDoPokazania,
  zlecenieDoPokazania,
} from "@/lib/zlecenia-widok";

export const metadata: Metadata = metadaneStrony({
  tytul: "Giełda zleceń",
  opis: "Zlecenia od klientów szukających lokalu i usług. Przeglądaj okazje w swojej okolicy.",
  sciezka: TRASY.zlecenia,
});

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function bezZnakow(tekst: string): string {
  return tekst
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function pasujeDoKryteriow(
  zlecenie: { rodzajOkazji: string; powiat: string; dataWydarzenia: string },
  kryteria: KryteriaZlecen,
): boolean {
  if (kryteria.okazja !== null) {
    const zeSlownika = pobierzOkazje_(kryteria.okazja);
    const oczekiwana = zeSlownika ? zeSlownika.nazwa : kryteria.okazja;
    if (bezZnakow(zlecenie.rodzajOkazji) !== bezZnakow(oczekiwana)) return false;
  }
  if (
    kryteria.powiat !== null &&
    !bezZnakow(zlecenie.powiat).includes(bezZnakow(kryteria.powiat))
  ) {
    return false;
  }
  if (kryteria.od !== null && zlecenie.dataWydarzenia < kryteria.od) return false;
  if (kryteria.do !== null && zlecenie.dataWydarzenia > kryteria.do) return false;
  return true;
}

function zBazyNaWidok(lista: ListaDlaWidza, kryteria: KryteriaZlecen): ZlecenieDoPokazania[] {
  if (lista.zakres === "jawny") {
    return lista.zlecenia
      .filter((z) => pasujeDoKryteriow(z, kryteria))
      .map((z) => ({
        id: z.id,
        przykladowe: false,
        okazja: z.rodzajOkazji,
        data: z.dataWydarzenia,
        liczbaGosci: z.liczbaOsob,
        powiat: z.powiat,
        opis: { rodzaj: "brak" },
        budzet: { rodzaj: "ukryty" },
      }));
  }
  if (lista.zakres === "zajawka") {
    return lista.zlecenia
      .filter((z) => pasujeDoKryteriow(z, kryteria))
      .map((z) => ({
        id: z.id,
        przykladowe: false,
        okazja: z.rodzajOkazji,
        data: z.dataWydarzenia,
        liczbaGosci: z.liczbaOsob,
        powiat: z.powiat,
        opis: {
          rodzaj: "zajawka",
          tekst: z.opisZajawka,
          znakowWCalosci: z.opisZajawka.length + 1,
        },
        budzet: { rodzaj: "ukryty" },
      }));
  }
  return lista.zlecenia
    .filter((z) => pasujeDoKryteriow(z, kryteria))
    .map((z) => ({
      id: z.id,
      przykladowe: false,
      okazja: z.rodzajOkazji,
      data: z.dataWydarzenia,
      liczbaGosci: z.liczbaOsob,
      powiat: z.powiat,
      opis: { rodzaj: "caly", tekst: z.opis },
      budzet: { rodzaj: "jawny", grosze: z.budzetMax ?? z.budzetMin },
    }));
}

export default async function Strona({ searchParams }: Props) {
  const kryteria = odczytajKryteriaZlecen(await searchParams);
  const widz = await widzZZadania(await headers());
  const widocznosc = widocznoscZlecenia(widz);
  const listaZBazy = await pobierzListeDlaWidza(widz, { limit: 50, offset: 0 });

  const zlecenia: ZlecenieDoPokazania[] = [
    ...zBazyNaWidok(listaZBazy, kryteria),
    ...wyszukajZlecenia(kryteria).map((zlecenie) => zlecenieDoPokazania(zlecenie, widocznosc)),
  ];

  return (
    <ZleceniaScreen
      zlecenia={zlecenia}
      kryteria={kryteria}
      pelnyZakres={pelnyZakresGieldy(widocznosc)}
    />
  );
}
