import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { metadaneStrony } from "@/lib/metadane";
import { okruszkiJsonLd } from "@/lib/seo";
import { KONTAKT_EMAIL, NAZWA } from "@/lib/serwis";
import { TRASY } from "@/lib/trasy";

export const metadata: Metadata = metadaneStrony({
  tytul: "Polityka prywatności",
  opis: "Jak przetwarzamy dane osobowe użytkowników i firm w serwisie Gościnnie (RODO).",
  sciezka: TRASY.politykaPrywatnosci,
});

export default function Strona() {
  const jsonLd = okruszkiJsonLd([
    { nazwa: NAZWA, sciezka: TRASY.glowna },
    { nazwa: "Polityka prywatności", sciezka: TRASY.politykaPrywatnosci },
  ]);

  return (
    <main className="w-full max-w-[960px] mx-auto px-6 sm:px-12 py-14 bg-[#FBF7F4] text-[#241C2B]">
      <JsonLd dane={jsonLd} />

      <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
        <Link href="/" className="text-[#6A5C70] hover:text-[#241C2B]">
          {NAZWA}
        </Link>{" "}
        &nbsp;›&nbsp; Polityka prywatności
      </p>

      <h1 className="m-0 mb-6 font-fraunces font-normal text-[34px] sm:text-[44px] tracking-tight">
        Polityka prywatności {NAZWA}
      </h1>

      <div className="flex flex-col gap-6 text-[16px] leading-[1.7] text-[#3E3344]">
        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            1. Zakres i cel przetwarzania danych
          </h2>
          <p className="m-0">
            Przetwarzamy wyłącznie dane niezbędne do działania serwisu {NAZWA}: obsługi konta
            użytkownika lub firmy, publikacji wizytówek w katalogu, przekazywania zapytań i zleceń
            pomiędzy klientami a firmami oraz weryfikacji tożsamości podmiotów (NIP, adres e-mail,
            telefon).
          </p>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            2. Ochrona danych kontaktowych klienta
          </h2>
          <p className="m-0">
            Dane kontaktowe klienta wystawione w zleceniu nie są publikowane publicznie w internecie
            i nie są udostępniane podmiotom trzecim w celach marketingowych. Dostęp do nich
            otrzymuje wyłącznie firma, której ofertę klient zdecyduje się wybrać lub do której wyśle
            bezpośrednie zapytanie.
          </p>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            3. Pliki cookies i sesja
          </h2>
          <p className="m-0">
            Serwis wykorzystuje niezbędne techniczne pliki cookies służące do utrzymania sesji
            logowania i zapewnienia bezpieczeństwa formularzy.
          </p>
        </section>

        <section>
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            4. Twoje prawa (RODO) i kontakt
          </h2>
          <p className="m-0">
            Masz prawo do dostępu do swoich danych, ich sprostowania, usunięcia lub ograniczenia
            przetwarzania. W sprawach dotyczących prywatności napisz na adres{" "}
            <a href={`mailto:${KONTAKT_EMAIL}`} className="font-semibold text-[#8A5405] underline">
              {KONTAKT_EMAIL}
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
