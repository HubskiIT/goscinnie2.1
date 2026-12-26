"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { dataDluga, odmiana } from "@/content/format";
import { wyslijZaproszenieAkcja } from "@/lib/akcje/zaproszenia";
import type { FirmaDoZaproszenia, PowodBlokady } from "@/lib/db/queries/zaproszenia";
import { STAN_POCZATKOWY } from "@/lib/formularze";
import {
  MAKS_ZAPROSZEN_NA_FIRME,
  ODSTEP_ZAPROSZEN_DNI,
  OKRES_STATYSTYK_DNI,
  PROG_DOBREGO_WYNIKU,
} from "@/lib/serwis";

interface ZaproszeniaScreenProps {
  firmy: readonly FirmaDoZaproszenia[];
}

const OPIS_BLOKADY: Record<PowodBlokady, string> = {
  "zaproszenie-w-locie": "Wysyłka w toku",
  "za-wczesnie": `Za wcześnie, odstęp to ${ODSTEP_ZAPROSZEN_DNI} dni`,
  "limit-wyczerpany": `Limit ${MAKS_ZAPROSZEN_NA_FIRME} zaproszeń wyczerpany`,
};

type Filtr = "dobry-wynik" | "mozna" | "zablokowane" | "wszystkie";

/** Można napisać i jest się czym pochwalić: mail wspomni o wyniku. */
function maDobryWynik(f: FirmaDoZaproszenia): boolean {
  return f.blokada === null && f.odsloniec >= PROG_DOBREGO_WYNIKU;
}

const KLASA_PRZYCISKU =
  "text-[14px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 disabled:cursor-not-allowed border-0 rounded-[10px] px-5 py-2.5 cursor-pointer";

export function ZaproszeniaScreen({ firmy }: ZaproszeniaScreenProps) {
  const [stan, akcja, czeka] = useActionState(wyslijZaproszenieAkcja, STAN_POCZATKOWY);
  const [filtr, setFiltr] = useState<Filtr>("mozna");

  const liczniki = useMemo(
    () => ({
      dobryWynik: firmy.filter(maDobryWynik).length,
      mozna: firmy.filter((f) => f.blokada === null).length,
      zablokowane: firmy.filter((f) => f.blokada !== null).length,
      wszystkie: firmy.length,
    }),
    [firmy],
  );

  const widoczne = useMemo(() => {
    if (filtr === "dobry-wynik") {
      return firmy.filter(maDobryWynik).sort((a, b) => b.odsloniec - a.odsloniec);
    }
    if (filtr === "mozna") return firmy.filter((f) => f.blokada === null);
    if (filtr === "zablokowane") return firmy.filter((f) => f.blokada !== null);
    return firmy;
  }, [firmy, filtr]);

  return (
    <div className="bg-[#FBF7F4] min-h-screen">
      <section className="max-w-[1100px] mx-auto px-5 py-10">
        <h1 className="m-0 mb-2 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
          Zaproszenia do przejęcia
        </h1>
        <p className="m-0 mb-6 text-[16px] leading-[1.6] text-[#3E3344] max-w-[68ch]">
          Wpisy, które czekają na odbiór przez firmę i mają adres e-mail z pozyskania. Jedno
          kliknięcie to jedna wiadomość do jednego lokalu. Każda wysyłka zostaje zapisana, więc
          widać, do kogo już pisaliśmy i kiedy. Odstęp między zaproszeniami to{" "}
          {ODSTEP_ZAPROSZEN_DNI} dni, a górna granica {MAKS_ZAPROSZEN_NA_FIRME}{" "}
          {odmiana(MAKS_ZAPROSZEN_NA_FIRME, "wiadomość", "wiadomości", "wiadomości")} na firmę.
        </p>

        <p className="m-0 mb-6 rounded-[12px] bg-[#FEF4E4] p-4 text-[15px] leading-[1.6] text-[#3E3344] max-w-[68ch]">
          Wysyłaj tylko do firm, które zgodziły się na maila. Zaproszenie to informacja handlowa, a
          art. 398 Prawa komunikacji elektronicznej wymaga zgody przed wysłaniem. Publiczny adres na
          stronie firmy nią nie jest.
        </p>

        <p className="m-0 mb-6 text-[16px] leading-[1.6] text-[#3E3344] max-w-[68ch]">
          Od {PROG_DOBREGO_WYNIKU} odsłonięć kontaktu w ciągu {OKRES_STATYSTYK_DNI} dni zaproszenie
          samo chwali się wynikiem. Przy mniejszej liczbie mail o niej nie wspomina.
        </p>

        <div className="flex flex-wrap gap-2 mb-2">
          <PrzyciskFiltra
            aktywny={filtr === "dobry-wynik"}
            onClick={() => setFiltr("dobry-wynik")}
            etykieta={`Z dobrym wynikiem (${liczniki.dobryWynik})`}
          />
          <PrzyciskFiltra
            aktywny={filtr === "mozna"}
            onClick={() => setFiltr("mozna")}
            etykieta={`Można wysłać (${liczniki.mozna})`}
          />
          <PrzyciskFiltra
            aktywny={filtr === "zablokowane"}
            onClick={() => setFiltr("zablokowane")}
            etykieta={`Wstrzymane (${liczniki.zablokowane})`}
          />
          <PrzyciskFiltra
            aktywny={filtr === "wszystkie"}
            onClick={() => setFiltr("wszystkie")}
            etykieta={`Wszystkie (${liczniki.wszystkie})`}
          />
        </div>

        <KomunikatFormularza stan={stan} />

        {firmy.length === 0 ? (
          <p className="m-0 mt-6 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] text-[#6A5C70]">
            Nie ma do kogo napisać. Albo wszystkie wpisy mają już właścicieli, albo pozyskania, z
            których powstały, nie mają adresu e-mail firmy. Adresy uzupełnia się w{" "}
            <Link href="/moderacja/pozyskania" className="underline text-[#3E3344]">
              pozyskaniach
            </Link>
            .
          </p>
        ) : widoczne.length === 0 ? (
          <p className="m-0 mt-6 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] text-[#6A5C70]">
            {filtr === "dobry-wynik"
              ? `Żadna firma nie ma jeszcze ${PROG_DOBREGO_WYNIKU} odsłonięć kontaktu. Zajrzyj tu za kilka dni albo wybierz „Można wysłać”.`
              : filtr === "mozna"
                ? "Na teraz nie ma do kogo napisać: wszystkie wpisy czekają na upływ odstępu albo mają wyczerpany limit. Wróć tu za kilka dni."
                : "Żaden wpis nie jest wstrzymany. Wybierz inny filtr powyżej."}
          </p>
        ) : (
          <ul className="m-0 mt-6 list-none p-0 flex flex-col gap-4">
            {widoczne.map((f) => (
              <KartaFirmy key={f.companyId} f={f} akcja={akcja} czeka={czeka} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PrzyciskFiltra({
  aktywny,
  onClick,
  etykieta,
}: {
  aktywny: boolean;
  onClick: () => void;
  etykieta: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-[14px] font-semibold rounded-[10px] px-4 py-2 cursor-pointer border ${
        aktywny
          ? "bg-[#241C2B] text-white border-[#241C2B]"
          : "bg-white text-[#3E3344] border-[#D9CCC2] hover:bg-[#F2E9E2]"
      }`}
    >
      {etykieta}
    </button>
  );
}

function KartaFirmy({
  f,
  akcja,
  czeka,
}: {
  f: FirmaDoZaproszenia;
  akcja: (dane: FormData) => void;
  czeka: boolean;
}) {
  const ktora = f.wyslanych + 1;
  return (
    <li className="border border-[#E2D5CA] rounded-[18px] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h2 className="m-0 font-fraunces font-normal text-[22px]">{f.nazwa}</h2>
        {f.blokada ? (
          <span className="text-[13px] font-semibold rounded-full px-3 py-1 bg-[#F2E9E2] text-[#3E3344]">
            {OPIS_BLOKADY[f.blokada]}
          </span>
        ) : (
          <span className="text-[13px] font-semibold rounded-full px-3 py-1 bg-[#FEF4E4] text-[#8A5405]">
            {f.wyslanych === 0 ? "Pierwsze zaproszenie" : `Przypomnienie numer ${ktora}`}
          </span>
        )}
      </div>

      <p className="m-0 mb-3 text-[14px] text-[#6A5C70]">
        {f.miejscowosc} · {f.email}
      </p>

      <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
        {f.wyslanych === 0
          ? "Jeszcze nie pisaliśmy."
          : `Wysłanych: ${f.wyslanych}, ostatnio ${f.ostatnieWyslanie ? dataDluga(f.ostatnieWyslanie) : "nie wiadomo kiedy"}.`}
        {f.nieudanych > 0
          ? ` Nieudanych prób: ${f.nieudanych}, ostatnia do sprawdzenia w dzienniku.`
          : ""}
      </p>

      <p className="m-0 mb-4 text-[14px] text-[#3E3344]">
        Ostatnie {OKRES_STATYSTYK_DNI} dni:{" "}
        <strong>
          {f.odsloniec} {odmiana(f.odsloniec, "odsłonięcie", "odsłonięcia", "odsłonięć")} kontaktu
        </strong>
        , {f.zapytan} {odmiana(f.zapytan, "zapytanie", "zapytania", "zapytań")}.
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <form action={akcja}>
          <input type="hidden" name="companyId" value={f.companyId} />
          <label className="mb-3 flex flex-col gap-1.5 text-[14px] text-[#3E3344]">
            Skąd i kiedy masz zgodę na maila
            <input
              type="text"
              name="zgoda"
              required
              minLength={10}
              maxLength={500}
              disabled={f.blokada !== null}
              placeholder="np. rozmowa telefoniczna 28.12, zgodził się kierownik sali"
              className="w-full border border-[#D9CCC2] rounded-[10px] bg-white px-3 py-2.5 text-[14px]"
            />
          </label>
          <button type="submit" className={KLASA_PRZYCISKU} disabled={czeka || f.blokada !== null}>
            {czeka
              ? "Wysyłam..."
              : f.wyslanych === 0
                ? "Wyślij zaproszenie"
                : "Wyślij przypomnienie"}
          </button>
        </form>
        <Link href={`/f/${f.slug}`} className="text-[14px] underline text-[#3E3344]">
          Zobacz profil
        </Link>
      </div>
    </li>
  );
}
