import Link from "next/link";
import {
  type DomyslneWartosciZapytania,
  FormularzZapytania,
} from "@/components/FormularzZapytania";
import { JedzenieLokalu } from "@/components/JedzenieLokalu";
import { PasekAkcjiLokalu, PrzyciskKrotkiejListy } from "@/components/PasekAkcjiLokalu";
import { PodgladZdjec, ZdjecieDoPowiekszenia } from "@/components/PodgladZdjec";
import { PokazKontakt } from "@/components/PokazKontakt";
import { SaleLokalu } from "@/components/SaleLokalu";
import { UdostepnijPrzycisk } from "@/components/UdostepnijPrzycisk";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { ZwijanyPanelZapytania } from "@/components/ZwijanyPanelZapytania";
import { dataDluga, dzienMiesiaca, dzienTygodnia, miesiacSkrot, zlote } from "@/content/format";
import { pobierzKategorie_ } from "@/content/kategorie";
import { pobierzOkazje_ } from "@/content/okazje";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import type { ImprezaPubliczna } from "@/lib/db/queries/imprezy";
import type { FirmaWKatalogu, KontaktFirmy } from "@/lib/db/queries/katalog";
import type { GrupaOdpowiedzi } from "@/lib/szczegoly-profil";
import { wyjscie } from "@/lib/trasy";

interface ProfilFirmyScreenProps {
  /**
   * Odpowiedzi na pytania szczegółowe, pogrupowane, już przetłumaczone
   * na zdania przez `szczegolyNaProfil`. Pytania bez odpowiedzi w ogóle
   * tu nie docierają: profil mówi, co wiadomo, a nie czego brakuje.
   */
  szczegoly?: readonly GrupaOdpowiedzi[];
  firma: FirmaWKatalogu;
  wolneTerminy?: readonly string[];
  /** Czy firma ma rzeczywisty adres e-mail do przyjęcia zapytania z formularza. */
  przyjmujeZapytania?: boolean;
  /** Zapowiedziane imprezy tego lokalu, od najbliższej. */
  imprezy?: readonly ImprezaPubliczna[];
  /** Czy ktoś jest zalogowany: formularz zapytania wymaga konta. */
  zalogowany?: boolean;
  /** Domyślne wartości formularza zapytania z konta klienta i kontekstu adresu. */
  domyslneZapytanie?: DomyslneWartosciZapytania;
}

/**
 * Profil firmy, która dodała się przez kreator.
 *
 * Pokazuje wyłącznie to, co firma wpisała. Nie ma tu kalendarza, cennika
 * pozycji, opinii ani udogodnień, bo kreator o nie jeszcze nie pyta. Ekran
 * przykładowego lokalu (ProfilScreen) ma te sekcje wypełnione treścią
 * prototypu i dla prawdziwej firmy pokazywałby cudze liczby.
 *
 * Zdjęcia są, odkąd kreator o nie pyta. Firma bez zdjęć nie dostaje w ich
 * miejsce żadnego komunikatu: profil ma wtedy po prostu mniej sekcji, a nie
 * dziurę z napisem o tym, czego właściciel nie zrobił.
 */
export function ProfilFirmyScreen({
  firma,
  szczegoly = [],
  wolneTerminy = [],
  przyjmujeZapytania = true,
  imprezy = [],
  zalogowany = false,
  domyslneZapytanie,
}: ProfilFirmyScreenProps) {
  const rodzajLokalu = pobierzRodzajLokalu(firma.kategoria);
  const kategoria = rodzajLokalu ?? pobierzKategorie_(firma.kategoria);
  const powrot = rodzajLokalu
    ? { adres: "/lokale", etykieta: "Lokale i sale" }
    : { adres: "/uslugodawcy", etykieta: "Usługodawcy" };

  const pojemnosc =
    firma.pojemnoscMin !== null && firma.pojemnoscMax !== null
      ? `od ${firma.pojemnoscMin} do ${firma.pojemnoscMax} osób`
      : firma.pojemnoscMax !== null
        ? `do ${firma.pojemnoscMax} osób`
        : null;

  const polozenie = [
    firma.miejscowosc.nazwa,
    firma.miejscowosc.gmina && firma.miejscowosc.gmina !== firma.miejscowosc.nazwa
      ? `gmina ${firma.miejscowosc.gmina}`
      : null,
    `powiat ${firma.miejscowosc.powiat}`,
  ]
    .filter(Boolean)
    .join(", ");

  /*
   * Jedna seria do podglądu: zdjęcie główne i galeria. Na ekranie stoją
   * w dwóch miejscach, ale strzałka w podglądzie przechodzi z głównego
   * prosto do pierwszego z galerii.
   */
  const wszystkieZdjecia = firma.glowneZdjecie
    ? [firma.glowneZdjecie, ...firma.galeria]
    : firma.galeria;
  const przesuniecieGalerii = firma.glowneZdjecie ? 1 : 0;
  const najblizsza = imprezy[0] ?? null;

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <nav aria-label="Okruszki" className="px-6 md:px-[110px] pt-6 text-[14px] text-[#6A5C70]">
        <Link href={powrot.adres} className="text-[#6A5C70] hover:text-[#241C2B]">
          {powrot.etykieta}
        </Link>
        &nbsp;›&nbsp; {firma.nazwa}
      </nav>

      <div className="grow px-6 md:px-[110px] pt-8 pb-20 flex flex-col lg:flex-row gap-10 md:gap-14">
        <main className="grow w-full max-w-[760px]">
          <PodgladZdjec zdjecia={wszystkieZdjecia} nazwa={firma.nazwa}>
            {kategoria ? (
              <p className="m-0 mb-3 text-[13px] font-bold tracking-wider uppercase text-[#5E7360]">
                {kategoria.nazwa}
              </p>
            ) : null}

            <h1 className="m-0 mb-3 font-fraunces font-normal text-[36px] sm:text-[46px] tracking-tight">
              {firma.nazwa}
            </h1>
            <p className="m-0 mb-6 text-[16px] text-[#6A5C70]">{polozenie}</p>

            {najblizsza ? (
              /*
               * Najbliższa impreza na samej górze profilu. W sezonie to jest
               * powód wizyty, a wcześniej trzeba było po nią przewinąć cały
               * opis. Z ceną, bo cena to pierwsze pytanie klienta.
               */
              <Link
                href={`/imprezy/${najblizsza.slug}`}
                className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] border border-[#E2D5CA] bg-white px-4 py-3 text-[15px] text-[#241C2B] shadow-2xs hover:border-[#241C2B] transition-colors"
              >
                <span className="rounded-full bg-[#241C2B] text-[#FBF7F4] text-[12px] font-bold tracking-wide uppercase px-2.5 py-1">
                  {najblizsza.okazja}
                </span>
                <span className="font-semibold">
                  {dzienTygodnia(najblizsza.data)}, {dataDluga(najblizsza.data)}
                </span>
                {najblizsza.cenaBiletuGrosze !== null && najblizsza.cenaBiletuGrosze > 0 ? (
                  <span>
                    <strong className="border-b-2 border-[#F0A62E]">
                      {zlote(najblizsza.cenaBiletuGrosze)}
                    </strong>{" "}
                    za osobę
                  </span>
                ) : null}
                <span aria-hidden="true" className="ml-auto font-semibold text-[#8A5405]">
                  Szczegóły →
                </span>
              </Link>
            ) : null}

            {firma.cenaOd !== null || pojemnosc ? (
              <div className="flex gap-2 flex-wrap mb-8">
                {firma.cenaOd !== null ? (
                  <span className="text-[14px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5">
                    cena od {zlote(firma.cenaOd)}
                  </span>
                ) : null}
                {pojemnosc ? (
                  <span className="text-[14px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5">
                    {pojemnosc}
                  </span>
                ) : null}
              </div>
            ) : null}

            {firma.glowneZdjecie ? (
              /*
               * Zdjęcie główne pokazujemy w całości, a nie w kadrze.
               *
               * Sztywna wysokość przy `object-cover` ucinała każde zdjęcie
               * pionowe: sala sfotografowana z ręki traciła sufit i podłogę,
               * a zdjęcie człowieka głowę. Firma dodaje jedno zdjęcie główne
               * i to ono ma sprzedawać, więc nie wolno go przycinać za nią.
               *
               * `max-h` zostaje, żeby bardzo wysokie zdjęcie nie zepchnęło
               * opisu poza pierwszy ekran. Górna granica ucina miejsce, a nie
               * samo zdjęcie: przy `object-contain` obraz mieści się w całości,
               * tylko mniejszy.
               */
              <ZdjecieDoPowiekszenia
                indeks={0}
                etykieta={`Powiększ zdjęcie 1 z ${wszystkieZdjecia.length}`}
                className="mb-8"
              >
                <ZdjecieFirmy
                  adres={firma.glowneZdjecie}
                  nazwaFirmy={firma.nazwa}
                  dopasowanie="cale"
                  className="w-full h-auto max-h-[560px] rounded-[16px]"
                />
              </ZdjecieDoPowiekszenia>
            ) : null}

            {/*
              Lokal to miejsce, a nie firma: klient czyta tu o sali, kuchni
              i otoczeniu. „O firmie” zostaje przy usługodawcach.
            */}
            {firma.opis ? (
              <h2 className="m-0 mb-3 font-fraunces font-medium text-[24px]">
                {rodzajLokalu ? "O lokalu" : "O firmie"}
              </h2>
            ) : null}
            <p className="m-0 text-[16px] leading-[1.75] text-[#3E3344] whitespace-pre-line">
              {firma.opis}
            </p>

            {/*
             * Sale zaraz pod opisem, przed imprezami i przed szczegółami.
             *
             * Bo to jest odpowiedź na pytanie, z którym człowiek tu przyszedł:
             * „czy zmieścimy się na tej sali”. Dotąd ta odpowiedź leżała
             * w opisie, jeśli w ogóle, i nie dało się jej z niego wyjąć.
             */}
            <SaleLokalu sale={firma.sale} />

            {/*
              Jedzenie zaraz po salach, przed okazjami i imprezami. Przy
              weselu, komunii i stypie to jest druga rzecz, o którą człowiek
              pyta, zaraz po tym, czy się zmieści.
            */}
            <JedzenieLokalu pakiety={firma.pakietyMenu} jedzenie={firma.jedzenie} />

            {/*
              Okazje, które lokal przyjmuje. Pokazujemy tylko wtedy, gdy
              cokolwiek zadeklarował: lista „przyjmujemy wszystko”, zbudowana
              z braku odpowiedzi, byłaby obietnicą, której nikt tu nie złożył.
            */}
            {firma.okazje.length > 0 ? (
              <section className="mt-10">
                <h2 className="m-0 mb-3 font-fraunces font-medium text-[24px]">
                  Jakie uroczystości przyjmujemy
                </h2>
                <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
                  {firma.okazje.map((slug) => (
                    <li
                      key={slug}
                      className="text-[14px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3.5 py-1.5"
                    >
                      {pobierzOkazje_(slug)?.nazwa ?? slug}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/*
            Imprezy zaraz pod opisem, przed szczegółami. Ktoś, kto trafił
            na profil z wyszukiwarki w grudniu, szuka sylwestra, a strona
            imprezy prowadziła do profilu, ale profil nie prowadził z powrotem.
          */}
            {imprezy.length > 0 ? (
              <section className="mt-10">
                <h2 className="m-0 mb-3 font-fraunces font-medium text-[24px]">
                  Nadchodzące imprezy
                </h2>
                <ul className="m-0 p-0 list-none flex flex-col gap-3">
                  {imprezy.map((impreza) => (
                    <li key={impreza.slug}>
                      <Link
                        href={`/imprezy/${impreza.slug}`}
                        className="flex items-center gap-4 border border-[#E2D5CA] rounded-[14px] bg-white p-4 hover:shadow-sm transition-shadow text-[#241C2B]"
                      >
                        <span className="shrink-0 w-[56px] bg-[#F2E9E2] rounded-[10px] py-2 text-center">
                          <span className="block font-fraunces text-[22px] font-medium leading-none">
                            {dzienMiesiaca(impreza.data)}
                          </span>
                          <span className="block text-[11px] font-bold tracking-wider uppercase text-[#6A5C70] mt-0.5">
                            {miesiacSkrot(impreza.data)}
                          </span>
                        </span>
                        <span className="grow min-w-0">
                          <span className="block font-fraunces text-[18px] font-medium">
                            {impreza.nazwa}
                          </span>
                          <span className="block text-[14px] leading-[1.55] text-[#3E3344] line-clamp-2 mt-0.5">
                            {impreza.opis}
                          </span>
                          <span className="block text-[14px] text-[#6A5C70] mt-1">
                            {dzienTygodnia(impreza.data)}, od {impreza.godzinaOd}
                            {impreza.cenaBiletuGrosze !== null && impreza.cenaBiletuGrosze > 0
                              ? ` · ${zlote(impreza.cenaBiletuGrosze)} od osoby`
                              : ""}
                          </span>
                        </span>
                        <span aria-hidden="true" className="shrink-0 text-[20px] text-[#8A5405]">
                          ›
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/*
            Konkrety pod opisem, a nie nad nim. Opis sprzedaje, konkrety
            rozstrzygają, a człowiek czyta w tej kolejności: najpierw „czy
            mi się podoba”, potem „czy się da”.
          */}
            {szczegoly.map((grupa) => (
              <section key={grupa.tytul} className="mt-8">
                <h3 className="m-0 mb-3 font-fraunces font-medium text-[20px]">{grupa.tytul}</h3>
                <dl className="m-0 grid sm:grid-cols-2 gap-x-8 gap-y-2.5">
                  {grupa.odpowiedzi.map((pozycja) => (
                    <div
                      key={pozycja.pytanie}
                      className="flex justify-between gap-4 border-b border-[#EFE5DD] pb-2"
                    >
                      <dt className="m-0 text-[15px] text-[#6A5C70]">{pozycja.pytanie}</dt>
                      <dd className="m-0 text-[15px] font-semibold text-[#241C2B] text-right">
                        {pozycja.odpowiedz}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            {firma.galeria.length > 0 ? (
              <>
                <h2 className="m-0 mt-10 mb-3 font-fraunces font-medium text-[24px]">Zdjęcia</h2>
                <ul className="m-0 list-none grid grid-cols-2 sm:grid-cols-3 gap-3 p-0">
                  {firma.galeria.map((adres, i) => (
                    <li key={adres}>
                      <ZdjecieDoPowiekszenia
                        indeks={i + przesuniecieGalerii}
                        etykieta={`Powiększ zdjęcie ${i + przesuniecieGalerii + 1} z ${wszystkieZdjecia.length}`}
                      >
                        <ZdjecieFirmy
                          adres={adres}
                          nazwaFirmy={firma.nazwa}
                          className="w-full h-[140px] rounded-[12px]"
                        />
                      </ZdjecieDoPowiekszenia>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </PodgladZdjec>
        </main>

        {/*
         * "Zapytaj o termin" stoi przed kontaktem, na kazdej szerokosci.
         *
         * Wczesniej numer telefonu lokalu byl na telefonie na ekranie 1,7,
         * a formularz zapytania dopiero na 2,1: oddawalismy ruch na zewnatrz,
         * zanim pokazalismy wlasny kanal. Kolejnosc jest zmieniona w DOM,
         * nie klasa `flex-col-reverse`, zeby czytnik ekranu i klawisz Tab
         * szly tak samo jak oko.
         */}
        <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-5">
          <div
            id="zapytanie"
            className="border border-[#E2D5CA] rounded-[20px] bg-white p-6 scroll-mt-4"
          >
            {przyjmujeZapytania ? (
              <ZwijanyPanelZapytania
                otwarty={Boolean(
                  domyslneZapytanie?.dataWydarzenia ||
                    domyslneZapytanie?.liczbaOsob ||
                    domyslneZapytanie?.wiadomosc,
                )}
              >
                <p className="m-0 mb-5 text-[15px] leading-[1.6] text-[#6A5C70]">
                  Wyślij bezpłatne zapytanie bezpośrednio do {firma.nazwa}. Zero prowizji.
                </p>
                {/*
                 * Formularz stoi tutaj, a nie za odnośnikiem do /f/slug/zapytanie.
                 * Przekierowanie w środku ścieżki konwersyjnej to przeładowanie
                 * i kolejna okazja do porzucenia. Osobna strona zostaje: trafiają
                 * na nią linki z zewnątrz i wyniki wyszukiwania.
                 */}
                <FormularzZapytania
                  firma={{ slug: firma.slug, nazwa: firma.nazwa }}
                  zalogowany={zalogowany}
                  kompaktowy
                  adresPowrotu={`/f/${firma.slug}#zapytanie`}
                  domyslneWartosci={domyslneZapytanie}
                  czyUslugodawca={!rodzajLokalu}
                  wolneTerminy={wolneTerminy}
                />
              </ZwijanyPanelZapytania>
            ) : (
              <div className="flex flex-col gap-3">
                <h2 className="m-0 font-fraunces font-medium text-[22px]">Zapytaj o termin</h2>
                <p className="m-0 text-[15px] leading-[1.6] text-[#6A5C70]">
                  Ten wpis nie ma publicznego adresu e-mail, więc rezerwacje przyjmuje bezpośrednio
                  telefonicznie. Możesz też zebrać oferty od innych obiektów z okolicy.
                </p>
                {firma.kontakt?.maTelefon ? (
                  <PokazKontakt
                    slug={firma.slug}
                    dana="telefon"
                    nazwaFirmy={firma.nazwa}
                    wyrozniony
                  />
                ) : null}
                <Link
                  href={`/dodaj-zlecenie?miejscowosc=${encodeURIComponent(firma.miejscowosc.nazwa)}`}
                  className="block text-center text-[15px] font-semibold text-[#241C2B] bg-[#FBF7F4] border border-[#E2D5CA] rounded-[12px] px-5 py-3 hover:bg-[#F2E9E2] transition-colors"
                >
                  Wystaw zlecenie dla okolicy
                </Link>
              </div>
            )}
            {/*
             * Przejście na stronę lokalu stoi POD formularzem, nie nad nim.
             *
             * To jest świadomy kompromis, nie przeoczenie. Formularz jest
             * naszym kanałem i to on buduje historię kontaktu, więc dostaje
             * pierwsze miejsce. Odnośnik wychodzący dostaje drugie, ale
             * widoczne: do grudnia 2026 siedział na samym dole bocznego
             * panelu, pod adresem i telefonem, i nikt tam nie docierał.
             */}
            {firma.kontakt?.www ? (
              <a
                href={wyjscie(firma.slug, "strona")}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-3 block text-center text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] rounded-[12px] px-5 py-3 hover:bg-[#241C2B] hover:text-white transition-colors"
              >
                {rodzajLokalu ? "Strona obiektu" : "Strona firmy"}
              </a>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <PrzyciskKrotkiejListy
                slug={firma.slug}
                nazwa={firma.nazwa}
                cena={firma.cenaOd === null ? null : `od ${zlote(firma.cenaOd)}`}
                zdjecie={firma.glowneZdjecie}
                lokalizacja={firma.miejscowosc.nazwa}
              />
              <UdostepnijPrzycisk tytul={firma.nazwa} />
            </div>
          </div>

          {firma.kontakt ? (
            <PanelKontaktu
              kontakt={firma.kontakt}
              slug={firma.slug}
              nazwaFirmy={firma.nazwa}
              czyLokal={Boolean(rodzajLokalu)}
            />
          ) : null}
        </aside>
      </div>
      <PasekAkcjiLokalu
        slug={firma.slug}
        nazwa={firma.nazwa}
        cena={firma.cenaOd === null ? null : `od ${zlote(firma.cenaOd)}`}
        zdjecie={firma.glowneZdjecie}
        lokalizacja={firma.miejscowosc.nazwa}
      />
    </div>
  );
}

/** Adres strony bez protokołu i ukośnika na końcu, do pokazania jako tekst. */
function stronaDoPokazania(adres: string): string {
  return adres
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

/** Domena strony, do porównania ze źródłem danych. */
function domenaStrony(adres: string): string | null {
  try {
    return new URL(adres).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Najważniejsze dane w jednym miejscu, obok opisu.
 *
 * Wcześniej adres, telefon i strona stały w środku opisu jako zwykły tekst:
 * numeru nie dało się kliknąć, żeby zadzwonić, a adres strony wyświetlał się
 * z „https://”. Panel pokazuje tylko to, co jest. Pustych wierszy nie ma.
 */
function PanelKontaktu({
  kontakt,
  slug,
  nazwaFirmy,
  czyLokal,
}: {
  kontakt: KontaktFirmy;
  slug: string;
  nazwaFirmy: string;
  czyLokal: boolean;
}) {
  const zeStronyLokalu =
    kontakt.www !== null && kontakt.zrodlo !== null && domenaStrony(kontakt.www) === kontakt.zrodlo;

  return (
    <section className="border border-[#E2D5CA] rounded-[20px] bg-white p-6">
      <h2 className="m-0 mb-4 font-fraunces font-medium text-[22px]">Kontakt</h2>
      <dl className="m-0 flex flex-col gap-3.5">
        {kontakt.adres ? (
          <div>
            <dt className="text-[13px] font-bold uppercase tracking-wider text-[#6A5C70]">Adres</dt>
            <dd className="m-0 mt-0.5 text-[15px] text-[#241C2B]">
              <a
                href={wyjscie(slug, "mapa")}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-[#241C2B] underline decoration-[#E2D5CA] underline-offset-4 hover:decoration-[#241C2B]"
              >
                {kontakt.adres}
              </a>
            </dd>
          </div>
        ) : null}
        {kontakt.maTelefon ? (
          <div>
            <dt className="text-[13px] font-bold uppercase tracking-wider text-[#6A5C70]">
              Telefon
            </dt>
            <dd className="m-0 mt-1.5">
              <PokazKontakt slug={slug} dana="telefon" nazwaFirmy={nazwaFirmy} />
            </dd>
          </div>
        ) : null}
        {kontakt.maEmail ? (
          <div>
            <dt className="text-[13px] font-bold uppercase tracking-wider text-[#6A5C70]">
              E-mail
            </dt>
            <dd className="m-0 mt-1.5">
              <PokazKontakt slug={slug} dana="email" nazwaFirmy={nazwaFirmy} />
            </dd>
          </div>
        ) : null}
        {kontakt.www ? (
          <div>
            <dt className="text-[13px] font-bold uppercase tracking-wider text-[#6A5C70]">
              Strona
            </dt>
            <dd className="m-0 mt-0.5 text-[15px] break-all">
              <a
                href={wyjscie(slug, "strona")}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
              >
                {stronaDoPokazania(kontakt.www)}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
      {kontakt.zrodlo ? (
        <p className="m-0 mt-5 pt-4 border-t border-[#EFE5DD] text-[13px] leading-[1.5] text-[#6A5C70]">
          {zeStronyLokalu
            ? czyLokal
              ? "Informacje ze strony internetowej lokalu."
              : "Informacje ze strony internetowej firmy."
            : `Informacje na podstawie ogłoszenia w serwisie ${kontakt.zrodlo}.`}
        </p>
      ) : null}
    </section>
  );
}
