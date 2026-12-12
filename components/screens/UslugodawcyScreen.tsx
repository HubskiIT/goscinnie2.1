"use client";

import { Bookmark, Check, ChevronDown, LayoutGrid, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { LejekKonwersji } from "@/components/LejekKonwersji";
import { PasekKategoriiUslugodawcow } from "@/components/PasekKategoriiUslugodawcow";
import { WybierakDaty } from "@/components/WybierakDaty";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { odmiana, zlote } from "@/content/format";
import { pobierzKategorie, pobierzKategorie_ } from "@/content/kategorie";
import type { Uslugodawca } from "@/content/ogloszenia";
import { pobierzOkazje, pobierzOkazje_ } from "@/content/okazje";
import { MAKS_KROTKA_LISTA, useKrotkaLista } from "@/hooks/use-krotka-lista";
import {
  BUDZETY_USLUGODAWCOW,
  cechyDlaKategorii,
  pobierzCecheUslugodawcy,
} from "@/lib/filtry-uslugodawcow";
import { rejestrujWyszukiwanie } from "@/lib/rejestruj-wyszukiwanie";
import { TRASY, uslugodawcyKategoria } from "@/lib/trasy";

const SZYBKIE_KATEGORIE = ["catering", "fotograf", "zespol-muzyczny", "dj", "dekoracje"] as const;

interface UslugodawcyScreenProps {
  /**
   * Firmy z bazy i przykładowe ogłoszenia, złożone przez stronę na serwerze.
   * Komponent jest kliencki i do bazy nie sięga.
   */
  uslugodawcy: readonly Uslugodawca[];
  /** Slug kategorii z adresu /uslugodawcy/[kategoria] albo ?kategoria=. */
  kategoria?: string;
  /** Miejscowość ze strony lokalnej /uslugodawcy/[kategoria]/[miejscowosc]. */
  miasto?: {
    slug: string;
    nazwa: string;
    pasujaceSlugi: readonly string[];
  };
}

function pasujeDoOkazji(u: Uslugodawca, slugOkazji: string): boolean {
  if (u.okazje?.includes(slugOkazji)) return true;
  const okazja = pobierzOkazje_(slugOkazji);
  if (!okazja) return true;
  return okazja.kategorieUslugodawcow.includes(u.kategoriaGlowna);
}

export function UslugodawcyScreen({
  uslugodawcy,
  kategoria: slugKategorii,
  miasto,
}: UslugodawcyScreenProps) {
  const [searchInput, setSearchInput] = useState("");
  const [locationInput, setLocationInput] = useState(miasto?.nazwa ?? "");
  const [wybranaOkazja, setWybranaOkazja] = useState("");
  const [budzetDoZl, setBudzetDoZl] = useState("");
  const [wybranyTermin, setWybranyTermin] = useState("");
  const [wybraneCechy, setWybraneCechy] = useState<readonly string[]>([]);
  const [kategorieOtwarte, setKategorieOtwarte] = useState(false);

  const { czyNaLiscie, pelna: listaPelna, przelacz: przelaczKrotkaListe } = useKrotkaLista();

  const kategorie = pobierzKategorie();
  const okazje = pobierzOkazje();
  const aktywnaKategoria = slugKategorii ? pobierzKategorie_(slugKategorii) : undefined;
  const aktywnaPozaSzybkimi =
    aktywnaKategoria !== undefined &&
    !(SZYBKIE_KATEGORIE as readonly string[]).includes(aktywnaKategoria.slug);

  const dostepneCechy = useMemo(() => cechyDlaKategorii(slugKategorii), [slugKategorii]);

  const czyAktywneMiastoStrony =
    miasto !== undefined && locationInput.trim().toLowerCase() === miasto.nazwa.toLowerCase();

  const kolejnosciMiasta = useMemo(() => {
    const mapa = new Map<string, number>();
    if (!miasto) return mapa;
    for (const [idx, slug] of miasto.pasujaceSlugi.entries()) {
      mapa.set(slug, idx);
    }
    return mapa;
  }, [miasto]);

  const bazowoPrzefiltrowani = useMemo(() => {
    const fraza = searchInput.trim().toLowerCase();
    const miejscowosc = locationInput.trim().toLowerCase();
    const limitGrosze = budzetDoZl ? Number.parseInt(budzetDoZl, 10) * 100 : null;

    const wyniki = uslugodawcy.filter((u) => {
      if (slugKategorii !== undefined && u.kategoriaGlowna !== slugKategorii) return false;
      if (wybranaOkazja && !pasujeDoOkazji(u, wybranaOkazja)) return false;
      if (limitGrosze !== null && (u.cenaOdGrosze === null || u.cenaOdGrosze > limitGrosze)) {
        return false;
      }

      if (miejscowosc) {
        if (czyAktywneMiastoStrony) {
          if (!kolejnosciMiasta.has(u.slug)) return false;
        } else {
          const tekstMiejsca =
            `${u.miejscowosc.nazwa} ${u.miejscowosc.powiat} ${u.miejscowosc.wojewodztwo}`.toLowerCase();
          const calaPolska = /ca[łl][aeą]\s*polsk|ca[łl]y\s*kraj/i.test(u.opis);
          if (!tekstMiejsca.includes(miejscowosc) && !calaPolska) return false;
        }
      }

      if (!fraza) return true;
      const nazwaKategorii =
        kategorie.find((k) => k.slug === u.kategoriaGlowna)?.nazwa.toLowerCase() ?? "";
      return (
        u.nazwa.toLowerCase().includes(fraza) ||
        nazwaKategorii.includes(fraza) ||
        u.udogodnienia.some((t) => t.toLowerCase().includes(fraza)) ||
        u.opis.toLowerCase().includes(fraza)
      );
    });

    if (czyAktywneMiastoStrony) {
      return [...wyniki].sort(
        (a, b) =>
          (kolejnosciMiasta.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
          (kolejnosciMiasta.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
      );
    }

    return wyniki;
  }, [
    uslugodawcy,
    slugKategorii,
    wybranaOkazja,
    budzetDoZl,
    locationInput,
    searchInput,
    kategorie,
    czyAktywneMiastoStrony,
    kolejnosciMiasta,
  ]);

  const licznikiCech = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const cecha of dostepneCechy) {
      const wymagane = wybraneCechy.includes(cecha.slug)
        ? wybraneCechy
        : [...wybraneCechy, cecha.slug];
      mapa[cecha.slug] = bazowoPrzefiltrowani.filter((u) =>
        wymagane.every((c) => u.cechy?.includes(c)),
      ).length;
    }
    return mapa;
  }, [dostepneCechy, wybraneCechy, bazowoPrzefiltrowani]);

  const filteredProviders = useMemo(() => {
    const poCechach =
      wybraneCechy.length === 0
        ? bazowoPrzefiltrowani
        : bazowoPrzefiltrowani.filter((u) => wybraneCechy.every((c) => u.cechy?.includes(c)));

    return poCechach.map((u) => ({
      slug: u.slug,
      name: u.nazwa,
      category: kategorie.find((k) => k.slug === u.kategoriaGlowna)?.nazwa ?? "",
      city: u.miejscowosc.nazwa,
      powiat: u.miejscowosc.powiat,
      base:
        u.zasiegDojazduKm === null
          ? `Baza: ${u.miejscowosc.nazwa}, powiat ${u.miejscowosc.powiat}`
          : `Baza: ${u.miejscowosc.nazwa} · dojeżdża do ${u.zasiegDojazduKm} km`,
      description: u.opis,
      tags: u.udogodnienia,
      price: u.cenaOdGrosze === null ? "Cena niepodana" : `od ${zlote(u.cenaOdGrosze)}`,
      unit: u.jednostkaCeny,
      przykladowe: u.przykladowe,
      zdjecie: u.zdjecie ?? null,
    }));
  }, [bazowoPrzefiltrowani, wybraneCechy, kategorie]);

  const przelaczCeche = (slugCechy: string) => {
    setWybraneCechy((obecne) =>
      obecne.includes(slugCechy) ? obecne.filter((c) => c !== slugCechy) : [...obecne, slugCechy],
    );
  };

  const wyczyscWszystkieFiltry = () => {
    setSearchInput("");
    setLocationInput("");
    setWybranaOkazja("");
    setBudzetDoZl("");
    setWybranyTermin("");
    setWybraneCechy([]);
  };

  const ostatnieZapytanie = useRef("");
  useEffect(() => {
    const fraza = searchInput.trim().toLowerCase();
    const miejscowosc = locationInput.trim().toLowerCase();
    const okazja = wybranaOkazja.trim().toLowerCase();
    const kategoria = (slugKategorii ?? "").trim().toLowerCase();

    const maPopytDoZapisu = fraza.length >= 2 || miejscowosc.length >= 2 || okazja.length > 0;
    if (!maPopytDoZapisu) return;

    const dane = {
      sekcja: "uslugodawcy" as const,
      fraza: fraza.slice(0, 80),
      kategoria,
      okazja,
      miejscowosc: miejscowosc.slice(0, 80),
      maWyniki: filteredProviders.length > 0,
    };
    const klucz = JSON.stringify(dane);
    if (ostatnieZapytanie.current === klucz) return;

    const timer = window.setTimeout(() => {
      ostatnieZapytanie.current = klucz;
      rejestrujWyszukiwanie(dane);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [searchInput, locationInput, wybranaOkazja, slugKategorii, filteredProviders.length]);

  const czyMaAktywneFiltry = Boolean(
    searchInput ||
      locationInput ||
      wybranaOkazja ||
      budzetDoZl ||
      wybranyTermin ||
      wybraneCechy.length > 0,
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen font-figtree">
      {/* Sekcja główna */}
      <section className="shrink-0 px-6 sm:px-10 lg:px-[130px] pt-10 pb-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="m-0 mb-2.5 font-fraunces font-normal text-[36px] sm:text-[46px] md:text-[50px] tracking-tight leading-[1.12]">
              {aktywnaKategoria
                ? czyAktywneMiastoStrony && miasto
                  ? aktywnaKategoria.slug === "inne"
                    ? `Inne usługi: ${miasto.nazwa}`
                    : `${aktywnaKategoria.nazwa}: ${miasto.nazwa}`
                  : aktywnaKategoria.slug === "inne"
                    ? "Inne usługi na uroczystości"
                    : `${aktywnaKategoria.nazwa} na uroczystości`
                : "Usługodawcy na każdą okazję"}
            </h1>
            <p className="m-0 text-[16.5px] leading-[1.6] text-[#3E3344] max-w-[74ch]">
              Wpisz, czego szukasz, dobierz okazję, budżet albo zaznacz termin imprezy. Jednym
              kliknięciem przeniesiesz wybraną datę do wiadomości.
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="font-fraunces text-[32px] font-medium text-[#241C2B]">
              {filteredProviders.length}{" "}
              {odmiana(filteredProviders.length, "wykonawca", "wykonawców", "wykonawców")}
            </div>
          </div>
        </div>

        {/* Wyszukiwarka z okazją, miejscowością, budżetem i wyborem terminu */}
        <div className="border-[1.5px] border-[#D9CCC2] rounded-[16px] bg-white flex flex-col lg:flex-row items-stretch shadow-sm">
          <div className="grow flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]">
            <label htmlFor="uslugi-fraza" className="text-[12px] text-[#6A5C70]">
              Czego szukasz
            </label>
            <input
              id="uslugi-fraza"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="np. dron, faktura VAT, saksofon, 0%..."
              className="w-full text-[15.5px] font-semibold text-[#241C2B] bg-transparent border-0 p-0 min-h-[32px] focus:outline-none placeholder:font-normal placeholder:text-[#6A5C70]"
            />
          </div>

          <div className="w-full lg:w-[170px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]">
            <label htmlFor="uslugi-okazja" className="text-[12px] text-[#6A5C70]">
              Okazja
            </label>
            <select
              id="uslugi-okazja"
              value={wybranaOkazja}
              onChange={(e) => setWybranaOkazja(e.target.value)}
              className="w-full text-[15.5px] font-semibold text-[#241C2B] bg-transparent border-0 p-0 min-h-[32px] focus:outline-none"
            >
              <option value="">Dowolna</option>
              {okazje.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.nazwa}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full lg:w-[175px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]">
            <label htmlFor="uslugi-miejscowosc" className="text-[12px] text-[#6A5C70]">
              Miejscowość / woj.
            </label>
            <input
              id="uslugi-miejscowosc"
              type="text"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="np. Wrocław"
              className="w-full text-[15.5px] font-semibold text-[#241C2B] bg-transparent border-0 p-0 min-h-[32px] focus:outline-none placeholder:font-normal placeholder:text-[#6A5C70]"
            />
          </div>

          <div className="w-full lg:w-[140px] shrink-0 flex flex-col justify-center gap-1 px-4 py-3 border-b lg:border-b-0 lg:border-r border-[#EFE5DD]">
            <label htmlFor="uslugi-budzet" className="text-[12px] text-[#6A5C70]">
              Cena od do
            </label>
            <select
              id="uslugi-budzet"
              value={budzetDoZl}
              onChange={(e) => setBudzetDoZl(e.target.value)}
              className="w-full text-[15.5px] font-semibold text-[#241C2B] bg-transparent border-0 p-0 min-h-[32px] focus:outline-none"
            >
              <option value="">Dowolna</option>
              {BUDZETY_USLUGODAWCOW.map((kwota) => (
                <option key={kwota} value={kwota}>
                  do {kwota} zł
                </option>
              ))}
            </select>
          </div>

          <div className="w-full lg:w-[215px] shrink-0 flex flex-col justify-center gap-0.5 px-3 py-2">
            <span className="text-[12px] text-[#6A5C70] px-1">Interesujący termin</span>
            <WybierakDaty
              wartoscKontrolowana={wybranyTermin}
              onChange={setWybranyTermin}
              placeholder="Wybierz datę..."
              kompaktowyTrigger
            />
          </div>
        </div>

        {/* Rozwijany pasek kategorii + kontekstowe filtry cech */}
        <div className="mt-3.5 border border-[#E2D5CA] rounded-[16px] bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={TRASY.uslugodawcy}
                aria-current={slugKategorii === undefined ? "page" : undefined}
                className={`px-3.5 py-2 rounded-full text-[13.5px] transition-colors border ${
                  slugKategorii === undefined
                    ? "font-semibold text-white bg-[#241C2B] border-[#241C2B]"
                    : "text-[#6A5C70] bg-[#FBF7F4] border-[#E2D5CA] hover:border-[#241C2B] hover:text-[#241C2B]"
                }`}
              >
                Wszystkie
              </Link>

              {SZYBKIE_KATEGORIE.map((slug) => {
                const kat = pobierzKategorie_(slug);
                if (!kat) return null;
                const aktywna = slugKategorii === kat.slug;
                return (
                  <Link
                    key={kat.slug}
                    href={aktywna ? TRASY.uslugodawcy : uslugodawcyKategoria(kat.slug)}
                    aria-current={aktywna ? "page" : undefined}
                    className={`hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-[13.5px] transition-colors border ${
                      aktywna
                        ? "font-semibold text-white bg-[#241C2B] border-[#241C2B]"
                        : "text-[#3E3344] bg-[#FBF7F4] border-[#E2D5CA] hover:border-[#241C2B] hover:text-[#241C2B]"
                    }`}
                  >
                    {kat.nazwa}
                  </Link>
                );
              })}

              {aktywnaPozaSzybkimi && aktywnaKategoria && (
                <Link
                  href={TRASY.uslugodawcy}
                  aria-current="page"
                  title="Kliknij, aby wyczyścić kategorię"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13.5px] font-semibold text-white bg-[#241C2B] border border-[#241C2B] transition-colors"
                >
                  <span>{aktywnaKategoria.nazwa}</span>
                  <X className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => setKategorieOtwarte((otwarte) => !otwarte)}
              aria-expanded={kategorieOtwarte}
              aria-controls="pasek-kategorii-strony"
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[13.5px] font-semibold border transition-colors cursor-pointer ${
                kategorieOtwarte
                  ? "bg-[#241C2B] text-white border-[#241C2B]"
                  : "bg-[#F2E9E2] text-[#241C2B] border-[#E2D5CA] hover:border-[#241C2B]"
              }`}
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              <span>{kategorieOtwarte ? "Zwiń listę" : "Wszystkie kategorie (15)"}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  kategorieOtwarte ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Cechy uniwersalne + kontekstowe dla wybranej kategorii */}
          {(() => {
            const widoczneCechy = dostepneCechy.filter(
              (cecha) => wybraneCechy.includes(cecha.slug) || (licznikiCech[cecha.slug] ?? 0) > 0,
            );
            if (widoczneCechy.length === 0) return null;

            return (
              <div className="px-4 py-2.5 border-t border-[#EFE5DD] bg-[#FBF7F4]/65 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[#6A5C70] mr-1">
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  Filtry:
                </span>

                {widoczneCechy.map((cecha) => {
                  const aktywna = wybraneCechy.includes(cecha.slug);
                  const ile = licznikiCech[cecha.slug] ?? 0;

                  return (
                    <button
                      key={cecha.slug}
                      type="button"
                      onClick={() => przelaczCeche(cecha.slug)}
                      aria-pressed={aktywna}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] border transition-colors cursor-pointer ${
                        aktywna
                          ? "bg-[#241C2B] text-white border-[#241C2B] font-semibold"
                          : "bg-white text-[#3E3344] border-[#E2D5CA] hover:border-[#241C2B]"
                      }`}
                    >
                      {aktywna && (
                        <Check className="w-3.5 h-3.5 text-[#F0A62E]" aria-hidden="true" />
                      )}
                      <span>{cecha.nazwa}</span>
                      <span
                        className={`text-[11px] ${aktywna ? "text-[#D8CFDC]" : "text-[#6A5C70]"}`}
                      >
                        ({ile})
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          <AnimatePresence initial={false}>
            {kategorieOtwarte && (
              <motion.div
                id="pasek-kategorii-strony"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden border-t border-[#E2D5CA] bg-[#FBF7F4]"
              >
                <div className="p-5 sm:p-6">
                  <PasekKategoriiUslugodawcow
                    aktywnaKategoria={slugKategorii}
                    poWyborze={() => setKategorieOtwarte(false)}
                    wariant="inline"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Siatka wyników */}
      <section className="grow px-6 sm:px-10 lg:px-[130px] pt-5 pb-14">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="text-[14px] text-[#6A5C70]">
            {wybraneCechy.length > 0 ? (
              <span>
                Aktywne cechy:{" "}
                {wybraneCechy.map((c) => pobierzCecheUslugodawcy(c)?.nazwa ?? c).join(", ")}
              </span>
            ) : (
              <span>
                Wyszukiwarka przeszukuje nazwy kategorii, miejscowości, opis oferty oraz elementy w
                pakiecie.
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {slugKategorii !== undefined ? (
              <Link
                href={TRASY.uslugodawcy}
                className="text-[13px] text-[#8A5405] hover:text-[#241C2B] font-semibold underline"
              >
                Wyczyść filtr kategorii
              </Link>
            ) : null}
            {czyMaAktywneFiltry ? (
              <button
                type="button"
                onClick={wyczyscWszystkieFiltry}
                className="text-[13px] text-[#8A5405] hover:text-[#241C2B] font-semibold underline bg-transparent border-0 cursor-pointer"
              >
                Wyczyść filtry
              </button>
            ) : null}
          </div>
        </div>

        {filteredProviders.length === 0 ? (
          <div className="m-0 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] leading-[1.7] text-[#6A5C70]">
            <p className="m-0 mb-4">
              {!czyMaAktywneFiltry
                ? "Nie ma jeszcze ani jednego usługodawcy w tej kategorii."
                : "Żaden usługodawca nie pasuje do tego zestawu filtrów."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {czyMaAktywneFiltry && (
                <button
                  type="button"
                  onClick={wyczyscWszystkieFiltry}
                  className="text-[15px] font-semibold text-[#241C2B] bg-white border-[1.5px] border-[#241C2B] hover:bg-[#241C2B] hover:text-white transition-colors rounded-[12px] px-6 py-3 cursor-pointer"
                >
                  Pokaż wszystkich w tej kategorii
                </button>
              )}
              <Link
                href={(() => {
                  const params = new URLSearchParams();
                  if (wybranaOkazja) params.set("okazja", wybranaOkazja);
                  const m = locationInput.trim();
                  if (m) params.set("miejscowosc", m);
                  if (wybranyTermin) params.set("termin", wybranyTermin);
                  const fragmenty = [
                    aktywnaKategoria ? `Szukam usługodawcy (${aktywnaKategoria.nazwa})` : null,
                    searchInput.trim() ? `Wymagania: ${searchInput.trim()}` : null,
                  ].filter(Boolean);
                  if (fragmenty.length > 0) params.set("opis", fragmenty.join(". "));
                  const qs = params.toString();
                  return qs ? `${TRASY.dodajZlecenie}?${qs}` : TRASY.dodajZlecenie;
                })()}
                className="inline-block text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors rounded-[12px] px-6 py-3"
              >
                Wystaw bezpłatne zlecenie
              </Link>
              <Link
                href={TRASY.rejestracjaFirmy}
                className="inline-block text-[15px] font-semibold text-[#241C2B] bg-white border border-[#D9CCC2] hover:border-[#241C2B] transition-colors rounded-[12px] px-5 py-3"
              >
                Dodaj swoją firmę
              </Link>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProviders.map((p) => (
            <article
              key={p.slug}
              className="border border-[#E2D5CA] rounded-[18px] bg-white overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow"
            >
              <ZdjecieFirmy adres={p.zdjecie} nazwaFirmy={p.name} className="h-[168px]" />
              <div className="p-5 sm:p-6 flex flex-col grow">
                <div className="text-[13px] text-[#3F5142] mb-1 font-medium">{p.category}</div>
                <h3 className="m-0 mb-2 font-fraunces font-medium text-[21px]">
                  <Link
                    href={
                      wybranyTermin
                        ? `/f/${p.slug}?termin=${encodeURIComponent(wybranyTermin)}`
                        : `/f/${p.slug}`
                    }
                    className="text-[#241C2B] hover:text-[#8A5405] text-left bg-transparent border-0 cursor-pointer p-0 font-inherit"
                  >
                    {p.name}
                  </Link>
                </h3>
                <p className="m-0 mb-3 text-[14px] leading-[1.6] text-[#6A5C70]">{p.base}</p>
                {p.przykladowe ? (
                  <div className="mb-3">
                    <EtykietaPrzykladu />
                  </div>
                ) : null}
                <p className="m-0 mb-3.5 text-[14px] leading-[1.6] text-[#3E3344] line-clamp-2">
                  {p.description}
                </p>

                {p.tags.length > 0 && (
                  <div className="flex gap-2 flex-wrap mb-4">
                    {p.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[12px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-2.5 py-1.5 font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-3 flex items-end justify-between gap-3 border-t border-[#EFE5DD]">
                  <div>
                    <div className="font-fraunces text-[22px] font-medium text-[#241C2B]">
                      {p.price}
                    </div>
                    <div className="text-[12px] text-[#6A5C70]">{p.unit}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        przelaczKrotkaListe({
                          slug: p.slug,
                          nazwa: p.name,
                          zdjecie: p.zdjecie,
                          lokalizacja: p.city,
                          cena: p.price === "Cena niepodana" ? null : p.price,
                        })
                      }
                      disabled={!czyNaLiscie(p.slug) && listaPelna}
                      aria-label={
                        czyNaLiscie(p.slug)
                          ? `Usuń ${p.name} z krótkiej listy`
                          : `Dodaj ${p.name} do krótkiej listy`
                      }
                      title={
                        czyNaLiscie(p.slug)
                          ? "Na krótkiej liście"
                          : listaPelna
                            ? `Lista pełna (${MAKS_KROTKA_LISTA})`
                            : "Dodaj do krótkiej listy"
                      }
                      className={`w-9 h-9 rounded-[10px] border flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 ${
                        czyNaLiscie(p.slug)
                          ? "bg-[#E7EDE7] border-[#5E7360]/40 text-[#3F5142]"
                          : "bg-[#FBF7F4] border-[#E2D5CA] text-[#6A5C70] hover:border-[#241C2B] hover:text-[#241C2B]"
                      }`}
                    >
                      {czyNaLiscie(p.slug) ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <Link
                      href={
                        wybranyTermin
                          ? `/f/${p.slug}?termin=${encodeURIComponent(wybranyTermin)}#zapytanie`
                          : `/f/${p.slug}#zapytanie`
                      }
                      className="text-[14px] font-semibold text-[#241C2B] border-[1.5px] border-[#241C2B] rounded-[10px] px-4 py-2 hover:bg-[#241C2B] hover:text-white transition-colors cursor-pointer bg-transparent"
                    >
                      {wybranyTermin ? "Zapytaj o ten termin" : "Zapytaj / Profil"}
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <LejekKonwersji />
    </div>
  );
}
