import Link from "next/link";
import type { Wpis } from "@/content/poradnik";
import { TRASY, wpisPoradnika } from "@/lib/trasy";

interface Props {
  wpisy: readonly Wpis[];
}

export function PoradnikScreen({ wpisy }: Props) {
  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] min-h-screen">
      <div className="px-6 sm:px-12 md:px-[130px] pt-11 pb-20">
        <div className="text-[13px] font-bold tracking-wider uppercase text-[#3F5142] mb-3">
          Poradnik
        </div>
        <h1 className="font-fraunces text-[34px] sm:text-[42px] leading-[1.15] mb-4 max-w-[760px]">
          Ile to kosztuje i jak to zorganizować
        </h1>
        <p className="text-[17px] leading-[1.7] text-[#6A5C70] max-w-[680px] mb-10">
          Odpowiedzi liczone z katalogu Gościnnie, nie z cudzych zestawień. Przy każdej liczbie
          piszemy, z ilu obiektów ją policzyliśmy i kiedy.
        </p>

        {wpisy.length === 0 ? (
          /*
           * Stan pusty napisany tutaj, a nie przez wspólny `StanPusty`.
           * Tamten renderuje własny `<main>` z `<h1>`, a ta strona ma już
           * swój nagłówek: dwa `h1` na stronie to błąd dostępności i SEO.
           */
          <div className="rounded-[18px] border border-[#E2D5CA] bg-white/60 px-6 py-10 max-w-[680px]">
            <p className="font-fraunces text-[22px] mb-3">Jeszcze nic tu nie ma</p>
            <p className="text-[16px] leading-[1.7] text-[#6A5C70] mb-6">
              Pierwsze wpisy powstają teraz. W międzyczasie przejrzyj katalog albo opisz wydarzenie,
              a firmy prześlą wyceny.
            </p>
            <Link
              href={TRASY.lokale}
              className="inline-block rounded-[12px] bg-[#F0A62E] px-6 py-3.5 font-bold text-[#241C2B]"
            >
              Przejrzyj lokale
            </Link>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 max-w-[1100px]">
            {wpisy.map((wpis) => (
              <li key={wpis.slug}>
                <Link
                  href={wpisPoradnika(wpis.slug)}
                  className="flex h-full flex-col rounded-[18px] border border-[#E2D5CA] bg-white/60 px-6 py-6 hover:border-[#5E7360]"
                >
                  <h2 className="font-fraunces text-[22px] leading-[1.25] mb-3">{wpis.tytul}</h2>
                  <p className="text-[15px] leading-[1.65] text-[#6A5C70] grow">{wpis.wstep}</p>
                  <span className="mt-4 text-[14px] font-semibold text-[#8A5405]">Czytaj →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
