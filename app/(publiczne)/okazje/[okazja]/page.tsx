import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { KartaLokalu } from "@/components/KartaLokalu";
import {
  CENA_U_ORGANIZATORA,
  dataDluga,
  dzienTygodnia,
  odmiana,
  WSTEP_WOLNY,
  zlote,
} from "@/content/format";
import { pobierzKategorie } from "@/content/kategorie";
import type { Lokal } from "@/content/ogloszenia";
import { czyOkazjaImprezyOtwartej, OKAZJE, pobierzOkazje_ } from "@/content/okazje";
import { MIN_WPISOW_NA_WEZEL, wpisyOkazji } from "@/content/poradnik";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import {
  pobierzPubliczneAktywneTrasy,
  pobierzPubliczneImprezyWg,
  pobierzPubliczneLokale,
} from "@/lib/cache-katalog";
import type { ImprezaPubliczna } from "@/lib/db/queries/imprezy";
import { metadaneStrony } from "@/lib/metadane";
import { miastaOkazji } from "@/lib/miasta-okazji";
import { aktywneTrasyOkazji, listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import { trasyOkazjiDoIndeksu } from "@/lib/strony-lokalne";
import {
  okazjaWg,
  poradnikOkazji,
  TRASY,
  impreza as trasaImprezy,
  okazja as trasaOkazji,
  wpisPoradnika,
} from "@/lib/trasy";
import { wybraneLokale } from "@/lib/wybor-lokali";
import { PARAMETRY } from "@/lib/wyszukiwanie";

/** Ile miast pokazujemy jako kafle. Reszta czeka pod „Pozostałe miejscowości”. */
const KAFLE_MIAST = 8;

interface Props {
  params: Promise<{ okazja: string }>;
}

export function generateStaticParams() {
  return OKAZJE.map((okazja) => ({ okazja: okazja.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { okazja: slug } = await params;
  const okazja = pobierzOkazje_(slug);
  if (!okazja) return { title: "Nie ma takiej strony" };
  return metadaneStrony({
    tytul: `Lokal na ${okazja.naCo}`,
    opis: `Jakie lokale i jacy usługodawcy pasują na ${okazja.naCo}. Ceny od, bez prowizji od umów.`,
    sciezka: trasaOkazji(okazja.slug),
  });
}

export default async function Strona({ params }: Props) {
  const { okazja: slug } = await params;
  const okazja = pobierzOkazje_(slug);
  if (!okazja) notFound();

  const rodzaje = okazja.rodzajeLokali
    .map((r) => pobierzRodzajLokalu(r))
    .filter((r) => r !== undefined);
  const kategorie = pobierzKategorie().filter((k) => okazja.kategorieUslugodawcow.includes(k.slug));
  /*
   * Wpisy poradnika dla tej okazji. Z `content/`, nie z bazy, więc nie
   * potrzebują `try` ani stanu błędu jak katalog niżej.
   */
  const wpisy = wpisyOkazji(okazja.slug);

  let aktywneMiasta: string[] = [];
  let lokaleOkazji: Lokal[] = [];
  let imprezyOkazji: ImprezaPubliczna[] = [];
  try {
    const [trasy, wszystkieLokale, zapowiedziane] = await Promise.all([
      pobierzPubliczneAktywneTrasy(),
      pobierzPubliczneLokale(),
      czyOkazjaImprezyOtwartej(okazja.slug)
        ? pobierzPubliczneImprezyWg(okazja.slug, null)
        : Promise.resolve([]),
    ]);
    // Linkujemy tylko miasta, które same są w indeksie.
    aktywneMiasta = trasyOkazjiDoIndeksu(aktywneTrasyOkazji(trasy), {
      lokale: wszystkieLokale,
      uslugodawcy: [],
      imprezy: zapowiedziane,
    })
      .filter((t) => t.okazja === okazja.slug)
      .map((t) => t.miejscowosc);
    lokaleOkazji = wszystkieLokale.filter((l) => okazja.rodzajeLokali.includes(l.rodzaj));
    imprezyOkazji = zapowiedziane;
  } catch {
    aktywneMiasta = [];
    lokaleOkazji = [];
    imprezyOkazji = [];
  }

  const polecane = wybraneLokale(lokaleOkazji, 6);
  const miasta = miastaOkazji(aktywneMiasta, lokaleOkazji);

  const ceny = lokaleOkazji
    .map((l) => l.cenaOdGrosze)
    .filter((c): c is number => c !== null && c > 0);
  const najtansza = ceny.length > 0 ? Math.min(...ceny) : null;

  const porownanieRodzajow = rodzaje.map((r) => {
    const pasujace = lokaleOkazji.filter((l) => l.rodzaj === r.slug);
    const cenyRodzaju = pasujace
      .map((l) => l.cenaOdGrosze)
      .filter((c): c is number => c !== null && c > 0);
    const pojemnosci = pasujace
      .map((l) => l.pojemnoscMax)
      .filter((p): p is number => p !== null && p > 0);
    return {
      slug: r.slug,
      nazwaMnoga: r.nazwaMnoga,
      liczba: pasujace.length,
      cenaOd: cenyRodzaju.length > 0 ? Math.min(...cenyRodzaju) : null,
      pojemnoscMax: pojemnosci.length > 0 ? Math.max(...pojemnosci) : null,
    };
  });

  const checklista = [
    `Określ orientacyjną liczbę gości i dwa lub trzy preferowane terminy na ${okazja.naCo}.`,
    "Sprawdź w katalogu Gościnnie rodzaje obiektów pasujące do charakteru przyjęcia oraz ich ceny „od”.",
    "Porównaj udogodnienia kluczowe dla gości: wyłączność sali, parking, ogród, noclegi lub zaplecze dla dzieci.",
    "Wystaw jedno bezpłatne zlecenie w Gościnnie, a wolne lokale i usługodawcy prześlą wyceny bezpośrednio do Ciebie.",
    "Ustal menu, zaliczkę i umowę bezpośrednio z wybraną firmą. Gościnnie nie pobiera prowizji od umów.",
  ];

  const pytania = [
    {
      pytanie: `Ile kosztuje lokal na ${okazja.naCo} w Polsce?`,
      odpowiedz:
        najtansza !== null
          ? `W katalogu Gościnnie oferty lokali pasujących na ${okazja.naCo} zaczynają się od ${zlote(najtansza)}. Ostateczny koszt zależy od miejscowości, terminu, liczby gości i wybranego menu. Po wystawieniu bezpłatnego zlecenia otrzymasz konkretne wyceny od wolnych obiektów.`
          : `Koszt zależy od miejscowości, liczby gości i wariantu menu. W Gościnnie możesz wystawić jedno bezpłatne zlecenie i porównać konkretne wyceny bezpośrednio od właścicieli lokali.`,
    },
    {
      pytanie: `Jak znaleźć lokal na ${okazja.naCo} bez pośredników?`,
      odpowiedz: `W Gościnnie możesz przejrzeć dostępne obiekty pasujące na ${okazja.naCo} lub wystawić jedno bezpłatne zlecenie, aby otrzymać oferty bezpośrednio od właścicieli lokali.`,
    },
    {
      pytanie: `Czy Gościnnie pobiera prowizję od rezerwacji na ${okazja.naCo}?`,
      odpowiedz:
        "Nie. Klienci korzystają z serwisu bezpłatnie, a szczegóły umowy i płatności ustalają bezpośrednio z wybranym lokalem lub usługodawcą.",
    },
    {
      pytanie: `Jakich usługodawców warto dobrać na ${okazja.naCo}?`,
      odpowiedz:
        kategorie.length > 0
          ? `Na ${okazja.naCo} najczęściej dobiera się takie usługi jak: ${kategorie.map((k) => k.nazwa.toLowerCase()).join(", ")}.`
          : `Zakres usług zależy od charakteru przyjęcia. W katalogu znajdziesz między innymi catering, oprawę muzyczną, fotografa i atrakcje dodatkowe.`,
    },
  ];

  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: okazja.nazwa, sciezka: trasaOkazji(okazja.slug) },
    ]),
    ...(imprezyOkazji.length > 0
      ? [
          listaPozycjiJsonLd(
            `Imprezy i bale: ${okazja.nazwa}`,
            imprezyOkazji.slice(0, 50).map((i) => ({
              nazwa: i.nazwa,
              sciezka: trasaImprezy(i.slug),
            })),
          ),
        ]
      : []),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: pytania.map((p) => ({
        "@type": "Question",
        name: p.pytanie,
        acceptedAnswer: {
          "@type": "Answer",
          text: p.odpowiedz,
        },
      })),
    },
  ];

  return (
    <>
      <JsonLd dane={jsonLd} />
      <main className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 md:px-[130px] py-14">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link href="/" className="text-[#6A5C70] hover:text-[#241C2B]">
            Gościnnie
          </Link>{" "}
          &nbsp;›&nbsp; Okazje &nbsp;›&nbsp; {okazja.nazwa}
        </p>

        <h1 className="m-0 mb-4 font-fraunces font-normal text-[36px] sm:text-[48px] tracking-tight">
          Lokal na {okazja.naCo}
        </h1>

        {/* Opis pisze właściciel (punkt 10.2 planu). Dopóki go nie ma,
          nie udajemy poradnika i nie podajemy żadnych liczb. */}
        {okazja.opis === "" ? null : (
          <p className="m-0 mb-8 text-[17px] leading-[1.7] text-[#3E3344] max-w-[70ch]">
            {okazja.opis}
          </p>
        )}

        <div className="flex flex-wrap gap-3.5 mb-12">
          <Link
            href={`/lokale?${PARAMETRY.rodzaj}=${rodzaje[0]?.slug ?? ""}`}
            className="text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3.5"
          >
            Szukaj lokalu
          </Link>
          <Link
            href={`/dodaj-zlecenie?okazja=${okazja.slug}`}
            className="text-[16px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[12px] px-6 py-3.5 hover:bg-[#241C2B] hover:text-white transition-colors"
          >
            Dodaj zlecenie
          </Link>
        </div>

        {/*
          Odnośnik do poradnika stoi wysoko, zaraz pod przyciskami, a nie na
          końcu strony. Pytanie „ile to kosztuje" pada przed wyborem obiektu,
          więc odnośnik ma być tam, gdzie pada, a nie tam, gdzie zostało
          miejsce. Blok jest zwięzły, żeby nie odepchnąć kart lokali poniżej
          pierwszego ekranu.
        */}
        {wpisy.length > 0 ? (
          <section className="mb-14 max-w-[74ch] rounded-[16px] border border-[#E2D5CA] bg-white px-5 py-5 sm:px-6">
            <h2 className="m-0 mb-1.5 font-fraunces font-medium text-[22px]">
              Ile kosztuje {okazja.naCo}
            </h2>
            <p className="m-0 mb-4 text-[15px] leading-[1.65] text-[#55485A]">
              Widełki policzone z obiektów w katalogu, z datą przeliczenia i liczbą ofert, na
              których się opierają.
            </p>
            <ul className="m-0 list-none p-0 flex flex-col gap-2.5">
              {wpisy.map((wpis) => (
                <li key={wpis.slug}>
                  <Link
                    href={wpisPoradnika(wpis.slug)}
                    className="text-[16px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
                  >
                    {wpis.tytul}
                  </Link>
                  <span className="ml-2 text-[13px] text-[#6A5C70]">
                    zaktualizowano {wpis.zaktualizowano}
                  </span>
                </li>
              ))}
            </ul>
            {wpisy.length >= MIN_WPISOW_NA_WEZEL ? (
              <Link
                href={poradnikOkazji(okazja.slug)}
                className="inline-block mt-4 text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
              >
                Wszystkie wpisy o {okazja.naCo} ({wpisy.length})
              </Link>
            ) : null}
          </section>
        ) : null}

        {polecane.length > 0 ? (
          <section className="mb-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
              <h2 className="m-0 font-fraunces font-medium text-[26px]">Lokale na {okazja.naCo}</h2>
              <Link
                href={`/lokale?${PARAMETRY.rodzaj}=${rodzaje[0]?.slug ?? ""}`}
                className="text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
              >
                Wszystkie obiekty ({lokaleOkazji.length})
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[26px]">
              {polecane.map((lokal) => (
                <KartaLokalu key={lokal.slug} lokal={lokal} />
              ))}
            </div>
          </section>
        ) : null}

        {imprezyOkazji.length > 0 ? (
          <section className="mb-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
              <h2 className="m-0 font-fraunces font-medium text-[26px]">
                Zapowiedziane imprezy i bale: {okazja.nazwa} ({imprezyOkazji.length})
              </h2>
              <Link
                href={`${TRASY.imprezy}?okazja=${okazja.slug}`}
                className="text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
              >
                Zobacz wszystkie w katalogu imprez
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {imprezyOkazji.slice(0, 12).map((imp) => (
                <Link
                  key={imp.slug}
                  href={trasaImprezy(imp.slug)}
                  className="border border-[#E2D5CA] rounded-[16px] bg-white hover:shadow-md transition-all p-5 flex flex-col gap-2"
                >
                  <span className="text-[13px] font-semibold text-[#8A5405]">
                    {dzienTygodnia(imp.data)}, {dataDluga(imp.data)} · od{" "}
                    {imp.godzinaOd.slice(0, 5)}
                  </span>
                  <h3 className="m-0 font-fraunces font-medium text-[20px] leading-[1.3] text-[#241C2B]">
                    {imp.nazwa}
                  </h3>
                  <span className="text-[14px] text-[#6A5C70]">
                    {imp.lokal.nazwa} · {imp.lokal.miejscowosc}
                  </span>
                  <span className="mt-auto pt-2.5 border-t border-[#EFE5DD] text-[15px] text-[#241C2B]">
                    {imp.cenaUOrganizatora ? (
                      <strong>{CENA_U_ORGANIZATORA}</strong>
                    ) : imp.cenaBiletuGrosze === null || imp.cenaBiletuGrosze === 0 ? (
                      <strong>{WSTEP_WOLNY}</strong>
                    ) : (
                      <>
                        <strong className="text-[18px] border-b-2 border-[#F0A62E]">
                          {zlote(imp.cenaBiletuGrosze)}
                        </strong>{" "}
                        <span className="text-[#6A5C70]">od osoby</span>
                      </>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {miasta.length > 0 ? (
          <section className="mb-12">
            <h2 className="m-0 mb-5 font-fraunces font-medium text-[26px]">
              Lokal na {okazja.naCo} w Twojej okolicy
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {miasta.slice(0, KAFLE_MIAST).map((m) => (
                <Link
                  key={m.slug}
                  href={okazjaWg(okazja.slug, m.slug)}
                  className="border border-[#E2D5CA] rounded-[14px] bg-white hover:border-[#241C2B] transition-colors px-4 py-3.5 flex flex-col gap-0.5"
                >
                  <span className="font-fraunces text-[19px] text-[#241C2B]">{m.nazwa}</span>
                  <span className="text-[13px] text-[#6A5C70]">
                    {m.liczba} {odmiana(m.liczba, "obiekt", "obiekty", "obiektów")}
                  </span>
                </Link>
              ))}
            </div>
            {miasta.length > KAFLE_MIAST ? (
              <details className="mt-4">
                <summary className="cursor-pointer text-[15px] font-semibold text-[#8A5405] hover:text-[#241C2B]">
                  Pozostałe miejscowości ({miasta.length - KAFLE_MIAST})
                </summary>
                <div className="flex flex-wrap gap-2 mt-3.5">
                  {miasta.slice(KAFLE_MIAST).map((m) => (
                    <Link
                      key={m.slug}
                      href={okazjaWg(okazja.slug, m.slug)}
                      className="text-[14px] text-[#3E3344] bg-white border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-full px-3.5 py-1.5"
                    >
                      {m.nazwa}
                    </Link>
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        ) : null}

        <section className="mb-12">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">Jakie lokale tu pasują</h2>
          <div className="flex flex-wrap gap-2.5">
            {rodzaje.map((rodzaj) => (
              <Link
                key={rodzaj.slug}
                href={`/lokale?${PARAMETRY.rodzaj}=${rodzaj.slug}`}
                className="text-[15px] text-[#3F5142] bg-[#E7EDE7] hover:bg-[#dbe5db] transition-colors rounded-[10px] px-4 py-2.5"
              >
                {rodzaj.nazwaMnoga}
              </Link>
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">
            Kogo zwykle się do tego dobiera
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {kategorie.map((kategoria) => (
              <Link
                key={kategoria.slug}
                href={`/uslugodawcy?kategoria=${kategoria.slug}`}
                className="text-[15px] text-[#3E3344] bg-white border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-[10px] px-4 py-2.5"
              >
                {kategoria.nazwa}
              </Link>
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">
            Porównanie rodzajów lokali na {okazja.naCo}
          </h2>
          {lokaleOkazji.length > 0 ? (
            <p className="m-0 mb-4 text-[15px] text-[#55485A]">
              Aktualnie w katalogu Gościnnie znajduje się{" "}
              <strong className="text-[#241C2B]">
                {lokaleOkazji.length}{" "}
                {odmiana(lokaleOkazji.length, "obiekt", "obiekty", "obiektów")}
              </strong>{" "}
              pasujących na {okazja.naCo}
              {najtansza !== null ? ` (ceny od ${zlote(najtansza)})` : ""}.
            </p>
          ) : null}
          <div className="overflow-x-auto border border-[#E2D5CA] rounded-[16px] bg-white">
            <table className="w-full border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E2D5CA] bg-[#F2E9E2]/60 text-[13px] uppercase tracking-wider text-[#55485A]">
                  <th className="py-3.5 px-4 font-semibold">Rodzaj lokalu</th>
                  <th className="py-3.5 px-4 font-semibold">Obiekty w katalogu</th>
                  <th className="py-3.5 px-4 font-semibold">Cena od</th>
                  <th className="py-3.5 px-4 font-semibold">Pojemność do</th>
                  <th className="py-3.5 px-4 font-semibold">Katalog</th>
                </tr>
              </thead>
              <tbody>
                {porownanieRodzajow.map((r) => (
                  <tr key={r.slug} className="border-b border-[#EFE5DD] last:border-b-0">
                    <td className="py-3.5 px-4 font-semibold text-[#241C2B]">{r.nazwaMnoga}</td>
                    <td className="py-3.5 px-4 text-[#3E3344]">
                      {r.liczba > 0 ? r.liczba : "w rozbudowie"}
                    </td>
                    <td className="py-3.5 px-4 text-[#3E3344]">
                      {r.cenaOd !== null ? `od ${zlote(r.cenaOd)}` : "wycena indywidualna"}
                    </td>
                    <td className="py-3.5 px-4 text-[#3E3344]">
                      {r.pojemnoscMax !== null ? `${r.pojemnoscMax} osób` : "zależnie od sali"}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/lokale?${PARAMETRY.rodzaj}=${r.slug}`}
                        className="font-semibold text-[#8A5405] hover:text-[#241C2B] underline"
                      >
                        Zobacz oferty
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mb-12 max-w-[74ch]">
          <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">
            Jak zarezerwować lokal na {okazja.naCo} w 5 krokach
          </h2>
          <ol className="m-0 pl-5 flex flex-col gap-2.5 text-[15px] leading-[1.65] text-[#3E3344]">
            {checklista.map((krok) => (
              <li key={krok}>{krok}</li>
            ))}
          </ol>
        </section>

        <section className="max-w-[70ch]">
          <h2 className="m-0 mb-5 font-fraunces font-medium text-[26px]">Najczęstsze pytania</h2>
          <div className="flex flex-col gap-5">
            {pytania.map((p) => (
              <div key={p.pytanie} className="border-b border-[#EADFD6] pb-4">
                <h3 className="m-0 mb-1.5 text-[17px] font-semibold text-[#241C2B]">{p.pytanie}</h3>
                <p className="m-0 text-[15px] leading-[1.65] text-[#55485A]">{p.odpowiedz}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
