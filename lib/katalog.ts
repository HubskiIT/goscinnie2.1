/**
 * Firmy z bazy w kształcie, który znają ekrany katalogu.
 *
 * Ekrany list powstały na przykładowych ogłoszeniach z `content/ogloszenia.ts`.
 * Zamiast przepisywać je pod drugi typ, firmy z bazy zamieniamy tutaj na ten
 * sam kształt. Cechy lokali wyliczamy z `venue_details`, a tam, gdzie właściciel
 * jeszcze nie uzupełnił ankiety (wpisy z pozyskań), wspomagamy się pewnymi
 * faktami z rodzaju obiektu i opisu.
 *
 * Tylko po stronie serwera: sięga do bazy.
 */
import { pobierzKategorie } from "@/content/kategorie";
import type { Lokal, Uslugodawca } from "@/content/ogloszenia";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { type FirmaWKatalogu, pobierzFirmyKatalogu } from "@/lib/db/queries/katalog";
import type { Widz } from "@/lib/permissions";
import { pobierzCecheLokalu } from "@/lib/wyszukiwanie";

const SLUGI_LOKALI = pobierzRodzajeLokali().map((r) => r.slug);
const SLUGI_USLUG = pobierzKategorie().map((k) => k.slug);

export { czyRodzajLokalu } from "@/content/rodzaje-lokali";

function miejscowosc(firma: FirmaWKatalogu): Lokal["miejscowosc"] {
  return {
    slug: firma.miejscowosc.slug,
    nazwa: firma.miejscowosc.nazwa,
    gmina: firma.miejscowosc.gmina ?? "",
    powiat: firma.miejscowosc.powiat,
    wojewodztwo: firma.miejscowosc.wojewodztwo,
    odlegloscOdCentrumKm: null,
  };
}

function wyliczCechyLokalu(firma: FirmaWKatalogu): string[] {
  const vd = firma.szczegolyLokalu ?? null;
  const opis = `${firma.nazwa} ${firma.opis}`;
  const cechy = new Set<string>();

  if (vd?.nocleg === "na-miejscu") {
    cechy.add("nocleg");
  } else if (
    (vd === null || vd.nocleg === null) &&
    (firma.kategoria === "hotel" ||
      firma.kategoria === "agroturystyka" ||
      /\b(nocleg|poko[ij]|apartament|miejsc[a]? noclegow)/i.test(opis))
  ) {
    cechy.add("nocleg");
  }

  if (vd?.teren === "ogrod" || vd?.teren === "taras" || vd?.teren === "plener") {
    cechy.add("ogrod");
  } else if (
    (vd === null || vd.teren === null) &&
    (firma.kategoria === "ogrod-plener" ||
      /\b(ogr[oó]d|taras|plener|altan|park\b|ziele[nń])/i.test(opis))
  ) {
    cechy.add("ogrod");
  }

  if (vd?.wylacznosc === true) {
    cechy.add("wylacznosc");
  } else if ((vd === null || vd.wylacznosc === null) && /wy[łl][aą]czno[śs][ćc]/i.test(opis)) {
    cechy.add("wylacznosc");
  }

  if (vd?.parking === "bezplatny" || vd?.parking === "platny") {
    cechy.add("parking");
  } else if (
    (vd === null || vd.parking === null) &&
    /\b(parking|miejsc[a]? postojow)/i.test(opis)
  ) {
    cechy.add("parking");
  }

  if (vd?.alkohol === "tak-bez-oplaty" || vd?.alkohol === "tak-z-korkowym") {
    cechy.add("wlasny-alkohol");
  } else if (
    (vd === null || vd.alkohol === null) &&
    /\b(w[łl]asny alkohol|bez korkowego)/i.test(opis)
  ) {
    cechy.add("wlasny-alkohol");
  }

  if (vd?.kuchnia === "obcy-catering") {
    cechy.add("wlasny-catering");
  } else if ((vd === null || vd.kuchnia === null) && /\b(w[łl]asny catering)/i.test(opis)) {
    cechy.add("wlasny-catering");
  }

  if (vd?.klimatyzacja === true) {
    cechy.add("klimatyzacja");
  } else if (
    (vd === null || vd.klimatyzacja === null) &&
    /\b(klimatyzacj|klimatyzowan)/i.test(opis)
  ) {
    cechy.add("klimatyzacja");
  }

  if (vd?.dlaDzieci === "kacik" || vd?.dlaDzieci === "plac-zabaw") {
    cechy.add("dla-dzieci");
  } else if (
    (vd === null || vd.dlaDzieci === null) &&
    /\b(plac zabaw|k[aą]cik dla dzieci|strefa dla dzieci)/i.test(opis)
  ) {
    cechy.add("dla-dzieci");
  }

  if (
    firma.kategoria === "sala-konferencyjna" ||
    /\b(konferencj|szkoleni|biznesow|projektor|rzutnik)/i.test(opis)
  ) {
    cechy.add("konferencje");
  }

  return [...cechy];
}

export function lokalZFirmy(firma: FirmaWKatalogu): Lokal {
  const vd = firma.szczegolyLokalu ?? null;
  const cechy = wyliczCechyLokalu(firma);
  const etykietyCech = cechy
    .map((slug) => pobierzCecheLokalu(slug)?.nazwa)
    .filter((nazwa): nazwa is string => nazwa !== undefined)
    .slice(0, 4);

  const pojemnoscMax = firma.pojemnoscMax ?? vd?.miejscPrzyStolach ?? vd?.miejscNaStojaco ?? null;
  const pojemnoscMin = firma.pojemnoscMin ?? vd?.minimumGosci ?? null;

  return {
    slug: firma.slug,
    nazwa: firma.nazwa,
    rodzaj: firma.kategoria,
    status: "active",
    przykladowe: false,
    miejscowosc: miejscowosc(firma),
    cenaOdGrosze: firma.cenaOd,
    jednostkaCeny: "",
    pojemnoscMin,
    pojemnoscMax,
    opis: firma.opis,
    udogodnienia: etykietyCech,
    cechy,
    okazje: [],
    zdjecie: firma.glowneZdjecie,
    najblizszaImpreza: firma.najblizszaImpreza,
  };
}

export function uslugodawcaZFirmy(firma: FirmaWKatalogu): Uslugodawca {
  return {
    slug: firma.slug,
    nazwa: firma.nazwa,
    status: "active",
    przykladowe: false,
    kategoriaGlowna: firma.kategoria,
    miejscowosc: miejscowosc(firma),
    zasiegDojazduKm: null,
    cenaOdGrosze: firma.cenaOd,
    jednostkaCeny: "",
    opis: firma.opis,
    udogodnienia: [],
    zdjecie: firma.glowneZdjecie,
  };
}

export async function lokaleZBazy(widz: Widz): Promise<Lokal[]> {
  return (await pobierzFirmyKatalogu(widz, SLUGI_LOKALI)).map(lokalZFirmy);
}

export async function uslugodawcyZBazy(widz: Widz): Promise<Uslugodawca[]> {
  return (await pobierzFirmyKatalogu(widz, SLUGI_USLUG)).map(uslugodawcaZFirmy);
}
