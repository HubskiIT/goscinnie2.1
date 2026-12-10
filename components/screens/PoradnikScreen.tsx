import Link from "next/link";
import type { Wpis } from "@/content/poradnik";
import { TRASY, wpisPoradnika } from "@/lib/trasy";

const KONTENER = "w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[110px] xl:px-[130px]";

/** Nazwa okazji do pokazania na karcie. Ekran nie zagląda do słownika sam. */
export interface PozycjaListy {
  wpis: Wpis;
  nazwaOkazji: string;
}

/** Element okruszków. `trasa` `null` oznacza pozycję bieżącą, bez odnośnika. */
export interface Okruszek {
  nazwa: string;
  trasa: string | null;
}

interface Props {
  pozycje: readonly PozycjaListy[];
  /**
   * Nagłówek i zapowiedź. Domyślne wartości opisują cały poradnik; węzeł
   * okazji podaje własne, bo ten sam H1 na dwóch adresach każe wyszukiwarce
   * wybierać między nimi.
   */
  naglowek?: string;
  wstep?: string;
  /** Pusta lista albo brak: zamiast okruszków sama etykieta „Poradnik". */
  okruszki?: readonly Okruszek[];
}

const NAGLOWEK = "Ile to kosztuje i jak to zorganizować";
const WSTEP =
  "Odpowiedzi liczone z katalogu Gościnnie, nie z cudzych zestawień. Przy każdej liczbie piszemy, z ilu obiektów ją policzyliśmy i kiedy.";

export function PoradnikScreen({
  pozycje,
  naglowek = NAGLOWEK,
  wstep = WSTEP,
  okruszki = [],
}: Props) {
  const [wyrozniony, ...pozostale] = pozycje;

  return (
    <div className="bg-[#FBF7F4] text-[#241C2B] min-h-screen">
      <section
        className="w-full pt-8 pb-10 sm:pt-12 sm:pb-14"
        style={{
          background:
            "radial-gradient(760px 420px at 30% 30%, rgba(240,166,46,0.20), rgba(240,166,46,0) 68%)",
        }}
      >
        <div className={KONTENER}>
          {okruszki.length === 0 ? (
            <div className="text-[13px] font-bold tracking-wider uppercase text-[#3F5142] mb-3">
              Poradnik
            </div>
          ) : (
            <nav className="text-[13px] text-[#6A5C70] mb-4" aria-label="Okruszki">
              {okruszki.map((okruszek, i) => (
                <span key={okruszek.nazwa}>
                  {i > 0 && <span className="mx-2">›</span>}
                  {okruszek.trasa === null ? (
                    okruszek.nazwa
                  ) : (
                    <Link href={okruszek.trasa} className="hover:text-[#241C2B]">
                      {okruszek.nazwa}
                    </Link>
                  )}
                </span>
              ))}
            </nav>
          )}
          <h1 className="m-0 mb-5 font-fraunces font-normal text-[34px] sm:text-[46px] lg:text-[58px] leading-[1.12] tracking-tight max-w-[860px]">
            {naglowek}
          </h1>
          <p className="m-0 text-[17px] sm:text-[19px] leading-[1.7] text-[#6A5C70] max-w-[640px]">
            {wstep}
          </p>
        </div>
      </section>

      <div className={`${KONTENER} pb-20`}>
        {pozycje.length === 0 ? (
          /*
           * Stan pusty napisany tutaj, a nie przez wspólny `StanPusty`.
           * Tamten renderuje własny `<main>` z `<h1>`, a ta strona ma już
           * swój nagłówek: dwa `h1` na stronie to błąd dostępności i SEO.
           */
          <div className="rounded-2xl border border-[#E2D5CA] bg-white/70 px-6 py-10 max-w-[680px] shadow-sm">
            <p className="font-fraunces text-[22px] mb-3">Jeszcze nic tu nie ma</p>
            <p className="text-[16px] leading-[1.7] text-[#6A5C70] mb-6">
              Pierwsze wpisy powstają teraz. W międzyczasie przejrzyj katalog albo opisz wydarzenie,
              a firmy prześlą wyceny.
            </p>
            <Link
              href={TRASY.lokale}
              className="inline-block rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] transition-colors px-6 py-3.5 font-bold text-[#241C2B]"
            >
              Przejrzyj lokale
            </Link>
          </div>
        ) : (
          <>
            {/*
              Pierwszy wpis szerszy od reszty. Lista bez hierarchii, w której
              każda karta waży tyle samo, każe czytelnikowi wybierać z pięciu
              równorzędnych rzeczy naraz. Wyróżniony pierwszy daje oku punkt
              zaczepienia, a przy jednym wpisie strona nadal wygląda celowo.
            */}
            {wyrozniony !== undefined && (
              <Link
                href={wpisPoradnika(wyrozniony.wpis.slug)}
                className="group mb-5 flex flex-col rounded-2xl border border-[#E2D5CA] hover:border-[#241C2B] transition-colors bg-white/70 px-6 py-7 sm:px-9 sm:py-9 shadow-sm max-w-[1180px]"
              >
                <span className="self-start rounded-full bg-[#E7EDE7] px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#3F5142] mb-4">
                  {wyrozniony.nazwaOkazji}
                </span>
                <h2 className="m-0 font-fraunces text-[28px] sm:text-[36px] leading-[1.18] mb-3 max-w-[680px]">
                  {wyrozniony.wpis.tytul}
                </h2>
                <p className="m-0 text-[16px] sm:text-[17px] leading-[1.7] text-[#6A5C70] max-w-[620px]">
                  {wyrozniony.wpis.wstep}
                </p>
                <span className="mt-6 flex items-center justify-between text-[14px]">
                  <span className="font-semibold text-[#8A5405]">
                    Czytaj
                    <span aria-hidden="true" className="ml-1.5">
                      →
                    </span>
                  </span>
                  <span className="text-[13px] text-[#6A5C70]">
                    {wyrozniony.wpis.zaktualizowano}
                  </span>
                </span>
              </Link>
            )}

            {pozostale.length > 0 && (
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 max-w-[1180px]">
                {pozostale.map(({ wpis, nazwaOkazji }) => (
                  <li key={wpis.slug}>
                    <Link
                      href={wpisPoradnika(wpis.slug)}
                      className="group flex h-full flex-col rounded-2xl border border-[#E2D5CA] hover:border-[#241C2B] transition-colors bg-white/70 px-6 py-6 shadow-sm"
                    >
                      <span className="self-start rounded-full bg-[#E7EDE7] px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#3F5142] mb-4">
                        {nazwaOkazji}
                      </span>
                      <h2 className="m-0 font-fraunces text-[22px] leading-[1.25] mb-3">
                        {wpis.tytul}
                      </h2>
                      <p className="m-0 text-[15px] leading-[1.7] text-[#6A5C70] grow">
                        {wpis.wstep}
                      </p>
                      <span className="mt-5 flex items-center justify-between text-[14px]">
                        <span className="font-semibold text-[#8A5405]">
                          Czytaj
                          <span aria-hidden="true" className="ml-1.5">
                            →
                          </span>
                        </span>
                        <span className="text-[13px] text-[#6A5C70]">{wpis.zaktualizowano}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {/*
          Wyjście dla kogoś, kto przeczytał listę i nie znalazł swojego pytania.
          Przy jednym wpisie to jedyna rzecz, która broni tej strony przed byciem
          ślepym zaułkiem.
        */}
        <section className="mt-14 rounded-2xl bg-[#241C2B] text-[#FBF7F4] px-6 sm:px-8 py-8 sm:py-10 max-w-[1180px]">
          <h2 className="m-0 mb-3 font-fraunces text-[24px] sm:text-[28px] leading-[1.25]">
            Nie ma tu Twojego pytania?
          </h2>
          <p className="m-0 mb-7 text-[15px] leading-[1.7] text-[#C9BFCE] max-w-[520px]">
            Opisz wydarzenie raz, a wolne lokale i usługodawcy z okolicy odpowiedzą konkretną
            wyceną. Twoje dane zobaczy tylko ta firma, którą sam wybierzesz.
          </p>
          <Link
            href={TRASY.dodajZlecenie}
            className="inline-block rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] transition-colors px-7 py-3.5 font-bold text-[#241C2B]"
          >
            Opisz wydarzenie
          </Link>
          <p className="m-0 mt-3 text-[13px] text-[#C9BFCE]">Bezpłatnie, bez prowizji.</p>
        </section>
      </div>
    </div>
  );
}
