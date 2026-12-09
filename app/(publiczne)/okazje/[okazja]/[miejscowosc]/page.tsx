import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import {
  CENA_U_ORGANIZATORA,
  dataDluga,
  dzienTygodnia,
  odmiana,
  WSTEP_WOLNY,
  zlote,
} from "@/content/format";
import { pobierzKategorie } from "@/content/kategorie";
import { nazwaMiejscowosci, pobierzMiejscowosc } from "@/content/miejscowosci";
import { czyOkazjaImprezyOtwartej, OKAZJE, pobierzOkazje_ } from "@/content/okazje";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import {
  pobierzPubliczneAktywneTrasy,
  pobierzPubliczneImprezyWg,
  pobierzPubliczneLokale,
} from "@/lib/cache-katalog";
import { metadaneStrony } from "@/lib/metadane";
import { aktywneTrasyOkazji, listaPozycjiJsonLd, okruszkiJsonLd } from "@/lib/seo";
import {
  lokaleWg,
  okazjaWg,
  TRASY,
  firma as trasaFirmy,
  impreza as trasaImprezy,
  okazja as trasaOkazji,
} from "@/lib/trasy";
import { PARAMETRY } from "@/lib/wyszukiwanie";
import { wyszukajLokale } from "@/lib/wyszukiwanie-serwer";

interface Props {
  params: Promise<{ okazja: string; miejscowosc: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { okazja: slugOkazji, miejscowosc: slugMiasta } = await params;
  const okazja = pobierzOkazje_(slugOkazji);
  const miasto = pobierzMiejscowosc(slugMiasta);
  if (!okazja || !miasto) return { title: "Nie ma takiej strony" };

  return metadaneStrony({
    tytul: `Lokal na ${okazja.naCo}: ${miasto.nazwa}`,
    opis: `Sale i lokale na ${okazja.naCo} w miejscowości ${miasto.nazwa} i okolicy. Porównaj ceny od, pojemność i wyślij jedno bezpłatne zapytanie bez prowizji.`,
    sciezka: okazjaWg(okazja.slug, miasto.slug),
  });
}

export default async function Strona({ params }: Props) {
  const { okazja: slugOkazji, miejscowosc: slugMiasta } = await params;
  const okazja = pobierzOkazje_(slugOkazji);
  const miasto = pobierzMiejscowosc(slugMiasta);
  if (!okazja || !miasto) notFound();

  const [zBazy, aktywneTrasy, imprezyWMiescie] = await Promise.all([
    pobierzPubliczneLokale(),
    pobierzPubliczneAktywneTrasy(),
    czyOkazjaImprezyOtwartej(okazja.slug)
      ? pobierzPubliczneImprezyWg(okazja.slug, miasto.slug)
      : Promise.resolve([]),
  ]);

  const wOkolicy = wyszukajLokale(
    {
      rodzaj: null,
      /*
       * Okazja celowo pusta, choć strona jej dotyczy. Zawężenie po okazji
       * wycięłoby stąd wszystkie lokale, które jeszcze nie zadeklarowały
       * żadnej, czyli dziś prawie wszystkie, a ta strona ma pokazywać, co
       * jest w okolicy. Dopasowanie do okazji robi `pasujace` niżej, po
       * rodzaju lokalu, i z łagodnym zejściem do pełnej listy.
       */
      okazja: null,
      miejscowosc: miasto.slug,
      promienKm: 25,
      goscie: null,
      termin: null,
      udogodnienia: [],
      cechySal: [],
    },
    zBazy,
  ).lokale;
  const pasujace = wOkolicy.filter((l) => okazja.rodzajeLokali.includes(l.rodzaj));
  const doPokazania = pasujace.length > 0 ? pasujace : wOkolicy;

  const ceny = doPokazania
    .map((l) => l.cenaOdGrosze)
    .filter((c): c is number => c !== null && c > 0);
  const najtansza = ceny.length > 0 ? Math.min(...ceny) : null;

  const rodzaje = okazja.rodzajeLokali
    .map((r) => pobierzRodzajLokalu(r))
    .filter((r) => r !== undefined);
  const kategorie = pobierzKategorie().filter((k) => okazja.kategorieUslugodawcow.includes(k.slug));

  const wszystkieTrasyOkazji = aktywneTrasyOkazji(aktywneTrasy);
  const inneMiasta = wszystkieTrasyOkazji
    .filter((t) => t.okazja === okazja.slug && t.miejscowosc !== miasto.slug)
    .slice(0, 12);
  const inneOkazjeWMiescie = OKAZJE.filter(
    (o) =>
      o.slug !== okazja.slug &&
      wszystkieTrasyOkazji.some((t) => t.okazja === o.slug && t.miejscowosc === miasto.slug),
  );

  const pytania = [
    {
      pytanie: `Ile kosztuje lokal na ${okazja.naCo} w miejscowości ${miasto.nazwa}?`,
      odpowiedz:
        najtansza !== null
          ? `W katalogu Gościnnie oferty lokali w okolicy ${miasto.nazwa} zaczynają się od ${zlote(najtansza)}. Dokładną wycenę dopasowaną do liczby gości i terminu otrzymasz bezpłatnie po wystawieniu zlecenia.`
          : `Ceny zależą od terminu, liczby gości i wybranego menu. Wystaw jedno bezpłatne zlecenie w Gościnnie, aby otrzymać konkretne wyceny od wolnych lokali z okolicy ${miasto.nazwa}.`,
    },
    {
      pytanie: `Jak szybko zarezerwować salę na ${okazja.naCo} (${miasto.nazwa} i okolice)?`,
      odpowiedz: `Przejrzyj dostępne obiekty poniżej lub opisz swoją uroczystość w formularzu zlecenia. Zainteresowane lokale z promienia 25 km od ${miasto.nazwa} prześlą własne oferty bezpośrednio do Ciebie — bez obdzwaniania dziesiątek numerów.`,
    },
    {
      pytanie: `Czy Gościnnie pobiera prowizję za rezerwację na ${okazja.naCo}?`,
      odpowiedz:
        "Nie. Korzystanie z Gościnnie jest dla klientów całkowicie bezpłatne i nie doliczamy żadnej prowizji do umowy z lokalem ani usługodawcami.",
    },
  ];

  const nazwaStrony = `Lokal na ${okazja.naCo}: ${miasto.nazwa}`;
  const jsonLd = [
    okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: TRASY.glowna },
      { nazwa: okazja.nazwa, sciezka: trasaOkazji(okazja.slug) },
      { nazwa: miasto.nazwa, sciezka: okazjaWg(okazja.slug, miasto.slug) },
    ]),
    ...(doPokazania.length > 0
      ? [
          listaPozycjiJsonLd(
            nazwaStrony,
            doPokazania.map((l) => ({ nazwa: l.nazwa, sciezka: trasaFirmy(l.slug) })),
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
      <main className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 md:px-[130px] py-12 bg-[#FBF7F4] text-[#241C2B]">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link href="/" className="text-[#6A5C70] hover:text-[#241C2B]">
            Gościnnie
          </Link>{" "}
          &nbsp;›&nbsp;{" "}
          <Link href={trasaOkazji(okazja.slug)} className="text-[#6A5C70] hover:text-[#241C2B]">
            {okazja.nazwa}
          </Link>{" "}
          &nbsp;›&nbsp; {miasto.nazwa}
        </p>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-[740px]">
            <h1 className="m-0 mb-3 font-fraunces font-normal text-[34px] sm:text-[46px] tracking-tight leading-[1.15]">
              Lokal na {okazja.naCo}: {miasto.nazwa}
            </h1>
            <p className="m-0 text-[17px] leading-[1.65] text-[#3E3344]">{okazja.opis}</p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[32px] font-medium">
              {doPokazania.length} {odmiana(doPokazania.length, "obiekt", "obiekty", "obiektów")}
            </div>
            <div className="text-[14px] text-[#6A5C70]">
              {miasto.nazwa} i okolice (25 km)
              {najtansza !== null ? ` · od ${zlote(najtansza)}` : ""}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mb-10">
          <Link
            href={`${TRASY.dodajZlecenie}?okazja=${okazja.slug}`}
            className="text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3.5"
          >
            Wystaw bezpłatne zlecenie ({miasto.nazwa})
          </Link>
          <Link
            href={`${TRASY.lokale}?${PARAMETRY.miejscowosc}=${miasto.slug}`}
            className="text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[12px] px-6 py-3.5"
          >
            Wszystkie lokale w okolicy
          </Link>
        </div>

        {imprezyWMiescie.length > 0 ? (
          <section className="mb-14">
            <h2 className="m-0 mb-5 font-fraunces font-medium text-[26px]">
              Zapowiedziane imprezy — {okazja.nazwa} ({miasto.nazwa})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {imprezyWMiescie.map((imp) => (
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

        {/* Lista dopasowanych obiektów */}
        <section className="mb-14">
          <h2 className="m-0 mb-5 font-fraunces font-medium text-[26px]">
            Proponowane lokale — {miasto.nazwa} i okolice
          </h2>
          {doPokazania.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {doPokazania.map((lokal) => (
                <Link
                  key={lokal.slug}
                  href={trasaFirmy(lokal.slug)}
                  className="border border-[#E2D5CA] rounded-[16px] overflow-hidden bg-white flex flex-col hover:shadow-md transition-all"
                >
                  <ZdjecieFirmy
                    adres={lokal.zdjecie ?? null}
                    nazwaFirmy={lokal.nazwa}
                    className="h-[180px] w-full"
                  />
                  <div className="p-5 flex flex-col gap-2 grow">
                    <h3 className="m-0 font-fraunces font-medium text-[21px] text-[#241C2B]">
                      {lokal.nazwa}
                    </h3>
                    <p className="m-0 text-[14px] text-[#6A5C70]">
                      {lokal.miejscowosc.nazwa} · powiat {lokal.miejscowosc.powiat}
                      {lokal.pojemnoscMax !== null ? ` · do ${lokal.pojemnoscMax} osób` : ""}
                    </p>
                    {lokal.cenaOdGrosze !== null ? (
                      <div className="mt-auto pt-3 border-t border-[#EFE5DD] text-[15px]">
                        <strong className="text-[19px] border-b-2 border-[#F0A62E]">
                          od {zlote(lokal.cenaOdGrosze)}
                        </strong>{" "}
                        <span className="text-[#6A5C70]">{lokal.jednostkaCeny}</span>
                      </div>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center">
              <p className="m-0 mb-4 text-[16px] text-[#3E3344]">
                Nie mamy jeszcze pełnej listy sal dla {miasto.nazwa} w tej kategorii — wystaw
                bezpłatne zlecenie, a wolne lokale z okolicy same prześlą wycenę.
              </p>
              <Link
                href={`${TRASY.dodajZlecenie}?okazja=${okazja.slug}`}
                className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
              >
                Opisz uroczystość w 60 sekund
              </Link>
            </div>
          )}
        </section>

        {/* Linki do typów lokali i usługodawców */}
        <section className="mb-12 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="m-0 mb-3 font-fraunces font-medium text-[22px]">
              Rodzaje lokali na {okazja.naCo}
            </h2>
            <div className="flex flex-wrap gap-2">
              {rodzaje.map((rodzaj) => (
                <Link
                  key={rodzaj.slug}
                  href={lokaleWg(rodzaj.slug, miasto.slug)}
                  className="text-[14px] text-[#3F5142] bg-[#E7EDE7] hover:bg-[#dbe5db] transition-colors rounded-[10px] px-3.5 py-2"
                >
                  {rodzaj.nazwaMnoga} {miasto.nazwa}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h2 className="m-0 mb-3 font-fraunces font-medium text-[22px]">
              Usługodawcy na {okazja.naCo}
            </h2>
            <div className="flex flex-wrap gap-2">
              {kategorie.map((kategoria) => (
                <Link
                  key={kategoria.slug}
                  href={`${TRASY.uslugodawcy}?kategoria=${kategoria.slug}`}
                  className="text-[14px] text-[#3E3344] bg-white border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-[10px] px-3.5 py-2"
                >
                  {kategoria.nazwa}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-[74ch] mb-12">
          <h2 className="m-0 mb-5 font-fraunces font-medium text-[26px]">
            Najczęstsze pytania — {okazja.nazwa} ({miasto.nazwa})
          </h2>
          <div className="flex flex-col gap-5">
            {pytania.map((p) => (
              <div key={p.pytanie} className="border-b border-[#EADFD6] pb-4">
                <h3 className="m-0 mb-1.5 text-[17px] font-semibold text-[#241C2B]">{p.pytanie}</h3>
                <p className="m-0 text-[15px] leading-[1.65] text-[#55485A]">{p.odpowiedz}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Siatka linkowania wewnętrznego */}
        {inneOkazjeWMiescie.length > 0 || inneMiasta.length > 0 ? (
          <section className="border-t border-[#E2D5CA] pt-8 flex flex-col gap-6">
            {inneOkazjeWMiescie.length > 0 ? (
              <div>
                <h2 className="m-0 mb-3 font-fraunces font-medium text-[20px]">
                  Inne okazje w miejscowości {miasto.nazwa}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {inneOkazjeWMiescie.map((o) => (
                    <Link
                      key={o.slug}
                      href={okazjaWg(o.slug, miasto.slug)}
                      className="text-[14px] text-[#3E3344] bg-white border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-full px-3.5 py-1.5"
                    >
                      {o.nazwa} {miasto.nazwa}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            {inneMiasta.length > 0 ? (
              <div>
                <h2 className="m-0 mb-3 font-fraunces font-medium text-[20px]">
                  {okazja.nazwa} w innych miastach
                </h2>
                <div className="flex flex-wrap gap-2">
                  {inneMiasta.map((t) => (
                    <Link
                      key={t.miejscowosc}
                      href={okazjaWg(okazja.slug, t.miejscowosc)}
                      className="text-[14px] text-[#3E3344] bg-white border border-[#E2D5CA] hover:border-[#241C2B] transition-colors rounded-full px-3.5 py-1.5"
                    >
                      {okazja.nazwa} {nazwaMiejscowosci(t.miejscowosc)}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </>
  );
}
