import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrzejmijProfilFormularz } from "@/components/PrzejmijProfilFormularz";
import { widzZZadania } from "@/lib/auth/widz";
import { pobierzProfilFirmy } from "@/lib/db/queries/firmy";
import { metadaneBezIndeksu } from "@/lib/metadane";
import { firma as trasaFirmy } from "@/lib/trasy";

/**
 * GET /f/[slug]/przejmij — odbiór profilu przez lokal, który dostał zaproszenie.
 *
 * PO CO OSOBNA STRONA. Wcześniej to samo wezwanie stało kafelkiem w środku
 * publicznego profilu, czyli na stronie, na której klient wybiera salę.
 * Mówiło mu wprost, że tego lokalu u nas tak naprawdę nie ma, i robiło to
 * w połowie drogi do wysłania zapytania. Lokal i tak trafia tu z maila,
 * nie z przypadkowej wizyty na własnym profilu.
 *
 * BEZ INDEKSOWANIA. Strona jest dla zaproszonych, nie dla wyszukiwarki,
 * więc nie ma jej w mapie strony i ma `robots: index false`.
 *
 * Widoczność rozstrzyga `lib/permissions.ts` przez `wezwanieDoPrzejecia`,
 * dokładnie tak jak przed przeniesieniem. Ta strona niczego o uprawnieniach
 * nie decyduje, tylko pokazuje wynik.
 */
export const metadata: Metadata = metadaneBezIndeksu(
  "Odbierz profil swojej firmy",
  "Przejmij prowadzenie profilu w katalogu Gościnnie.",
);

export default async function Strona({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const widz = await widzZZadania(await headers());
  const profil = await pobierzProfilFirmy(widz, slug);

  if (!profil?.widocznosc.widoczny) notFound();

  return (
    <main className="mx-auto w-full max-w-[680px] px-4 py-10">
      <p className="m-0 mb-2 text-[13px] text-[#6A5C70]">
        <Link href={trasaFirmy(slug)} className="text-[#8A5405]">
          Wróć do profilu „{profil.nazwa}”
        </Link>
      </p>

      <h1 className="m-0 mb-3 font-fraunces font-medium text-[28px] leading-[1.25]">
        Profil „{profil.nazwa}” czeka na odbiór
      </h1>

      <p className="m-0 mb-5 text-[15px] leading-[1.6] text-[#3E3344]">
        Opis w katalogu powstał na podstawie informacji ze strony lokalu. Po odbiorze profil
        prowadzi firma: poprawia treść, dodaje wydarzenia i odbiera zapytania klientów prosto od
        nas.
      </p>

      {profil.widocznosc.wezwanieDoPrzejecia ? (
        <PrzejmijProfilFormularz
          slug={slug}
          nazwaFirmy={profil.nazwa}
          zalogowany={widz.rodzaj !== "anonim"}
        />
      ) : (
        /*
         * Stan pusty, czyli profil już odebrany albo odbiera go ktoś,
         * kto jest w tej firmie. Nie pokazujemy formularza, bo nie ma
         * czego zgłaszać, i nie zostawiamy człowieka bez wyjścia.
         */
        <div className="mt-4 border border-[#E2D5CA] rounded-[20px] bg-white p-6">
          <h2 className="m-0 mb-1.5 font-fraunces font-medium text-[19px]">
            Ten profil ma już właściciela
          </h2>
          <p className="m-0 mb-4 text-[14px] leading-[1.6] text-[#3E3344]">
            Profil „{profil.nazwa}” jest prowadzony przez firmę. Jeśli to Twoja firma, a nie masz do
            niego dostępu, napisz do nas, a sprawdzimy to ręcznie.
          </p>
          <Link
            href={trasaFirmy(slug)}
            className="inline-block text-[14px] font-bold text-[#241C2B] bg-white border border-[#241C2B] rounded-[10px] px-4 py-2.5"
          >
            Zobacz profil
          </Link>
        </div>
      )}
    </main>
  );
}
