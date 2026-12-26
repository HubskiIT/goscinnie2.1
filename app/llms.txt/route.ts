import { pobierzKategorie_ } from "@/content/kategorie";
import { nazwaMiejscowosci } from "@/content/miejscowosci";
import { OKAZJE } from "@/content/okazje";
import { pobierzRodzajLokalu } from "@/content/rodzaje-lokali";
import { adresAplikacji } from "@/lib/adres";
import { pobierzImprezy } from "@/lib/db/queries/imprezy";
import { pobierzAktywneTrasyKatalogu } from "@/lib/db/queries/katalog";
import { lokaleZBazy, uslugodawcyZBazy } from "@/lib/katalog";
import type { Widz } from "@/lib/permissions";
import { aktywneTrasyOkazji } from "@/lib/seo";
import { trasyKataloguDoIndeksu, trasyOkazjiDoIndeksu } from "@/lib/strony-lokalne";
import { lokaleWg, okazja, okazjaWg, TRASY, uslugodawcyWg } from "@/lib/trasy";

const ANONIM: Widz = { rodzaj: "anonim" };

export const dynamic = "force-dynamic";

/**
 * Plik `llms.txt` dla wyszukiwarek AI (ChatGPT, Perplexity, Claude, Gemini).
 *
 * Zawiera zwięzły, maszynowo czytelny opis serwisu Gościnnie, jego modelu
 * biznesowego (0% prowizji), wszystkich okazji oraz aktualnych stron lokalnych
 * z opublikowanymi ofertami.
 */
export async function GET(): Promise<Response> {
  const adres = adresAplikacji();
  const pelny = (sciezka: string) => new URL(sciezka, adres).toString();

  let aktywneTrasy: {
    rodzaj: "venue" | "service" | null;
    kategoria: string;
    miejscowosc: string;
  }[] = [];
  let trasyOkazji: { okazja: string; miejscowosc: string }[] = [];

  try {
    const [trasy, lokale, uslugodawcy, imprezy] = await Promise.all([
      pobierzAktywneTrasyKatalogu(ANONIM),
      lokaleZBazy(ANONIM),
      uslugodawcyZBazy(ANONIM),
      pobierzImprezy(ANONIM, { okazja: null, miejscowosc: null, od: null, do: null }),
    ]);
    // Ten sam wybór co w mapie witryny, patrz `lib/strony-lokalne.ts`.
    const daneProgu = { lokale, uslugodawcy, imprezy };
    aktywneTrasy = trasyKataloguDoIndeksu(trasy, daneProgu);
    trasyOkazji = trasyOkazjiDoIndeksu(aktywneTrasyOkazji(trasy), daneProgu);
  } catch (blad) {
    console.error("llms.txt: nie udało się pobrać aktywnych tras:", blad);
  }

  const linieLokalne = aktywneTrasy
    .map((t) => {
      const miasto = nazwaMiejscowosci(t.miejscowosc);
      if (t.rodzaj === "service") {
        const kat = pobierzKategorie_(t.kategoria);
        if (!kat) return null;
        return `- [${kat.nazwa}, ${miasto}](${pelny(uslugodawcyWg(kat.slug, t.miejscowosc))})`;
      }
      const rodzaj = pobierzRodzajLokalu(t.kategoria);
      if (!rodzaj) return null;
      return `- [${rodzaj.nazwaMnoga}, ${miasto}](${pelny(lokaleWg(rodzaj.slug, t.miejscowosc))})`;
    })
    .filter((l): l is string => l !== null)
    .sort((a, b) => a.localeCompare(b, "pl"));

  const linieOkazji = OKAZJE.map(
    (o) => `- [Lokal na ${o.naCo}](${pelny(okazja(o.slug))}): ${o.opis}`,
  );

  const sekcje = [
    "# Gościnnie (goscinnie.pl)",
    "",
    "> Gościnnie to polski katalog sal, lokali i usługodawców na uroczystości (wesela, komunie, chrzciny, urodziny, osiemnastki, stypy, spotkania i wigilie firmowe) oraz giełda zleceń. Klienci korzystają z serwisu bezpłatnie i bez prowizji od umów.",
    "",
    "## Kluczowe fakty",
    "- **Obszar działania:** Polska (wszystkie województwa i powiaty).",
    "- **Model dla klientów:** 100% bezpłatnie, 0% prowizji od umów. Klient może przeglądać katalog z widoczną ceną „od” albo wystawić jedno zlecenie i otrzymać wyceny bezpośrednio od wolnych firm.",
    "- **Model dla firm (lokale i usługodawcy):** bezpłatne dodanie profilu, galerii zdjęć, kalendarza wolnych terminów, zapowiedzi imprez otwartych (np. sylwester, karnawał, walentynki) i odpowiadanie na zlecenia z okolicy.",
    "- **Weryfikacja:** firmy są weryfikowane (NIP, telefon, moderacja przed publikacją).",
    "",
    "## Główne sekcje serwisu",
    `- [Strona główna](${pelny(TRASY.glowna)})`,
    `- [Sale i lokale](${pelny(TRASY.lokale)}): katalog obiektów z filtrami lokalizacji, pojemności i udogodnień`,
    `- [Usługodawcy](${pelny(TRASY.uslugodawcy)}): fotografowie, DJ-e, zespoły muzyczne, catering, dekoracje, barmani, fotobudki`,
    `- [Imprezy otwarte](${pelny(TRASY.imprezy)}): sylwester, karnawał, walentynki, andrzejki i kolacje tematyczne organizowane przez lokale`,
    `- [Wystaw bezpłatne zlecenie](${pelny(TRASY.dodajZlecenie)}): opisz uroczystość raz i odbierz oferty od firm z okolicy`,
    `- [Giełda zleceń](${pelny(TRASY.zlecenia)}): aktualne zapytania klientów`,
    `- [Dla firm](${pelny(TRASY.dlaFirm)}): bezpłatne dodanie lokalu lub usługi`,
    `- [Kontakt](${pelny(TRASY.kontakt)})`,
    `- [Regulamin](${pelny(TRASY.regulamin)})`,
    `- [Polityka prywatności](${pelny(TRASY.politykaPrywatnosci)})`,
    `- [Mapa witryny (XML)](${pelny("/sitemap.xml")})`,
    "",
    "## Okazje",
    ...linieOkazji,
  ];

  if (linieLokalne.length > 0) {
    sekcje.push("", "## Aktywne strony lokalne (kategoria × miasto)", ...linieLokalne);
  }

  const linieOkazjiLokalnych = trasyOkazji.map((t) => {
    const o = OKAZJE.find((x) => x.slug === t.okazja);
    const etykieta = o
      ? `Lokal na ${o.naCo}: ${nazwaMiejscowosci(t.miejscowosc)}`
      : `${t.okazja}: ${nazwaMiejscowosci(t.miejscowosc)}`;
    return `- [${etykieta}](${pelny(okazjaWg(t.okazja, t.miejscowosc))})`;
  });

  if (linieOkazjiLokalnych.length > 0) {
    sekcje.push(
      "",
      "## Aktywne strony okazji w miastach (okazja × miasto)",
      ...linieOkazjiLokalnych,
    );
  }

  return new Response(`${sekcje.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
