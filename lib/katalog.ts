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
import { pobierzCecheUslugodawcy } from "@/lib/filtry-uslugodawcow";
import type { Widz } from "@/lib/permissions";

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

export function lokalZFirmy(firma: FirmaWKatalogu): Lokal {
  const vd = firma.szczegolyLokalu ?? null;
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
    udogodnienia: firma.udogodnienia,
    szczegolyZnane: firma.szczegolyZnane,
    sale: firma.sale,
    okazje: firma.okazje,
    okazjeZnane: firma.okazjeZnane,
    zdjecie: firma.glowneZdjecie,
    najblizszaImpreza: firma.najblizszaImpreza,
  };
}

function wyliczZasiegUslugodawcy(firma: FirmaWKatalogu): number | null {
  const zBazy = firma.szczegolyUslugodawcy?.zasiegKm ?? null;
  if (zBazy !== null) return zBazy;

  const dopasowanie = /dojazd(?:\s+do)?\s+(\d{2,3})\s*km/i.exec(firma.opis);
  if (dopasowanie?.[1]) {
    const km = Number.parseInt(dopasowanie[1], 10);
    if (!Number.isNaN(km) && km > 0 && km <= 1000) return km;
  }
  return null;
}

function wyliczCechyUslugodawcy(firma: FirmaWKatalogu): string[] {
  const sd = firma.szczegolyUslugodawcy ?? null;
  const tekst = `${firma.nazwa} ${firma.opis} ${(sd?.wCenie ?? []).join(" ")}`;
  const cechy = new Set<string>();

  if (sd?.dojazd === "w-cenie" || sd?.dojazd === "w-cenie-do-limitu") {
    cechy.add("dojazd-w-cenie");
  } else if (/dojazd[^.]{0,30}w cenie/i.test(tekst)) {
    cechy.add("dojazd-w-cenie");
  }

  if (sd?.fakturaVat === true) {
    cechy.add("faktura-vat");
  } else if (
    (sd === null || sd.fakturaVat === null) &&
    /\b(faktura\s*vat|faktur[ay]\s*vat)\b/i.test(tekst)
  ) {
    cechy.add("faktura-vat");
  }

  if (sd?.zastepstwo === true) {
    cechy.add("zastepstwo");
  } else if ((sd === null || sd.zastepstwo === null) && /zast[ęe]pstw/i.test(tekst)) {
    cechy.add("zastepstwo");
  }

  if (/\bdron\b|uav/i.test(tekst)) cechy.add("dron");

  if (sd?.materialPoTygodniach !== null && sd?.materialPoTygodniach !== undefined) {
    if (sd.materialPoTygodniach <= 4) cechy.add("szybki-material");
  } else if (/\bdo\s*(?:2|3|4)\s*tygod|\bdo\s*(?:14|21|30)\s*dni/i.test(tekst)) {
    cechy.add("szybki-material");
  }

  if (/drugi\s*(?:fotograf|operator)|w\s*duecie/i.test(tekst)) cechy.add("drugi-operator");
  if (/nag[łl]o[śs]nieni|o[śs]wietleni/i.test(tekst)) cechy.add("wlasne-naglosnienie");
  if (/angielsk|dwuj[ęe]zyczn|mi[ęe]dzynarodow/i.test(tekst)) cechy.add("jezyk-obcy");
  if (/ci[ęe][żz]ki\s*dym|napis\s*love|fontann/i.test(tekst)) cechy.add("dodatki-efekty");
  if (/wege|wega[ńn]|bez\s*gluten|bez\s*laktoz|diety/i.test(tekst)) cechy.add("diety-specjalne");
  if (/kelner|zastaw|obs[łl]uga\s*kelnerska/i.test(tekst)) cechy.add("obsluga-kelnerska");
  if (/bezalkohol|koktajl\w*\s*0%|0\s*%/i.test(tekst)) cechy.add("opcja-bezalkoholowa");
  if (/monta[żz].*demonta[żz]|demonta[żz]/i.test(tekst)) cechy.add("montaz-demontaz");
  if (/360|fotolustro/i.test(tekst)) cechy.add("fotobudka-360");
  if (/nielimitowan\w*\s*wydruk|bez\s*limitu\s*zdj/i.test(tekst)) {
    cechy.add("nielimitowane-wydruki");
  }
  if (/ubezpieczeni\w*\s*oc/i.test(tekst)) cechy.add("ubezpieczenie-oc");
  if (/\bbus[yów]?|autokar|rozwo[żz]eni\w*\s*go[śs]ci/i.test(tekst)) {
    cechy.add("busy-dla-gosci");
  }

  return [...cechy];
}

function wyliczOkazjeUslugodawcy(firma: FirmaWKatalogu): string[] {
  const tekst = firma.opis.toLowerCase();
  const okazje: string[] = [];
  if (/wesel|ślub/.test(tekst)) okazje.push("wesele");
  if (/komuni/.test(tekst)) okazje.push("komunia");
  if (/chrzcin|chrzest|chrzt/.test(tekst)) okazje.push("chrzciny");
  if (/osiemnast|18-tk|18\s*urodzin/.test(tekst)) okazje.push("osiemnastka");
  if (/urodzin/.test(tekst)) okazje.push("urodziny");
  if (/firmow|konferenc|integrac|event/.test(tekst)) okazje.push("spotkanie-firmowe");
  if (/wigili/.test(tekst)) okazje.push("wigilia-firmowa");
  if (/styp|konsolac/.test(tekst)) okazje.push("stypa");
  return okazje;
}

export function uslugodawcaZFirmy(firma: FirmaWKatalogu): Uslugodawca {
  const sd = firma.szczegolyUslugodawcy ?? null;
  const cechy = wyliczCechyUslugodawcy(firma);
  const etykietyCech = cechy
    .map((slug) => pobierzCecheUslugodawcy(slug)?.nazwa)
    .filter((nazwa): nazwa is string => nazwa !== undefined);
  const wCenie = sd?.wCenie ?? [];
  const godzinyBadge =
    sd?.godzinWPakiecie !== null && sd?.godzinWPakiecie !== undefined
      ? [`Pakiet ${sd.godzinWPakiecie} h`]
      : [];

  return {
    slug: firma.slug,
    nazwa: firma.nazwa,
    status: "active",
    przykladowe: false,
    kategoriaGlowna: firma.kategoria,
    miejscowosc: miejscowosc(firma),
    zasiegDojazduKm: wyliczZasiegUslugodawcy(firma),
    cenaOdGrosze: firma.cenaOd,
    jednostkaCeny: "",
    opis: firma.opis,
    udogodnienia: [...new Set([...wCenie, ...godzinyBadge, ...etykietyCech])].slice(0, 4),
    cechy,
    wCenie,
    okazje: wyliczOkazjeUslugodawcy(firma),
    zdjecie: firma.glowneZdjecie,
  };
}

export async function lokaleZBazy(widz: Widz): Promise<Lokal[]> {
  return (await pobierzFirmyKatalogu(widz, SLUGI_LOKALI)).map(lokalZFirmy);
}

export async function uslugodawcyZBazy(widz: Widz): Promise<Uslugodawca[]> {
  return (await pobierzFirmyKatalogu(widz, SLUGI_USLUG)).map(uslugodawcaZFirmy);
}
