import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { metadaneStrony } from "@/lib/metadane";
import { okruszkiJsonLd } from "@/lib/seo";
import { KONTAKT_EMAIL, NAZWA } from "@/lib/serwis";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Regulamin serwisu",
  opis: "Zasady korzystania z katalogu lokali, usługodawców i giełdy zleceń Gościnnie. Zero prowizji od umów.",
  sciezka: TRASY.regulamin,
});

export default function Strona() {
  const jsonLd = okruszkiJsonLd([
    { nazwa: NAZWA, sciezka: TRASY.glowna },
    { nazwa: "Regulamin", sciezka: TRASY.regulamin },
  ]);

  return (
    <main className="w-full max-w-[960px] mx-auto px-6 sm:px-12 py-14 bg-[#FBF7F4] text-[#241C2B]">
      <JsonLd dane={jsonLd} />

      <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
        <Link href="/" className="text-[#6A5C70] hover:text-[#241C2B]">
          {NAZWA}
        </Link>{" "}
        &nbsp;›&nbsp; Regulamin
      </p>

      <h1 className="m-0 mb-6 font-fraunces font-normal text-[34px] sm:text-[44px] tracking-tight">
        Regulamin serwisu {NAZWA}
      </h1>

      <div className="flex flex-col gap-6 text-[16px] leading-[1.7] text-[#3E3344]">
        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            1. Czym jest serwis {NAZWA}
          </h2>
          <p className="m-0">
            {NAZWA} (goscinnie.pl) jest internetowym katalogiem sal, lokali oraz usługodawców na
            uroczystości i imprezy okolicznościowe, a także giełdą zleceń łączącą organizatorów
            wydarzeń bezpośrednio z firmami.
          </p>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            2. Zasady dla klientów (organizatorów)
          </h2>
          <ul className="m-0 pl-5 flex flex-col gap-2">
            <li>
              Przeglądanie katalogu, wysyłanie zapytań oraz wystawianie zleceń na giełdzie jest dla
              klientów całkowicie bezpłatne.
            </li>
            <li>
              Serwis nie pobiera prowizji od umów zawieranych pomiędzy klientem a lokalem lub
              usługodawcą.
            </li>
            <li>
              Umowy rezerwacji, zaliczki i rozliczenia realizowane są bezpośrednio między klientem a
              wybraną firmą.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            3. Zasady dla firm (lokali i usługodawców)
          </h2>
          <ul className="m-0 pl-5 flex flex-col gap-2">
            <li>
              Każda firma publikowana w katalogu przechodzi weryfikację danych (w tym NIP oraz
              kontakt) i moderację treści przed publikacją.
            </li>
            <li>
              Właściciel profilu zobowiązuje się do podawania prawdziwych informacji o ofercie,
              orientacyjnych cenach „od” oraz dostępności.
            </li>
            <li>
              W przypadku wizytówki utworzonej na podstawie publicznie dostępnych danych właściciel
              obiektu może w każdej chwili przejąć profil lub zażądać jego usunięcia.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            4. Zgłaszanie naruszeń i kontakt
          </h2>
          <p className="m-0">
            Uwagi, reklamacje oraz zgłoszenia nieprawidłowych treści można przesyłać na adres{" "}
            <a href={`mailto:${KONTAKT_EMAIL}`} className="font-semibold text-[#8A5405] underline">
              {KONTAKT_EMAIL}
            </a>{" "}
            lub przez stronę{" "}
            <Link href={TRASY.kontakt} className="font-semibold text-[#8A5405] underline">
              Kontakt
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
