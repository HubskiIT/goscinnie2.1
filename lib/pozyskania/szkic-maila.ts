/**
 * Szkic maila do firmy z pozyskań, wysyłanego po publikacji.
 *
 * Mail wysyła człowiek z konta kontakt@goscinnie.pl, nie serwis. Panel
 * pokazuje gotowy tekst do skopiowania i przycisk otwierający pocztę.
 *
 * TREŚĆ JEST POWIADOMIENIEM, NIE OFERTĄ. Mówi, że wpis już jest, skąd mamy
 * dane, daje link do profilu i link, z którego firma przejmuje wpis albo
 * jednym kliknięciem go usuwa. Nie sprzedaje pakietów i nie obiecuje
 * ruchu ani klientów, z tego samego powodu co `CZYM_JESTESMY` w
 * lib/serwis.ts. Prawo komunikacji elektronicznej (art. 398) wymaga zgody
 * na informację handlową mailem, więc oferta płatna nie może tu trafić.
 */
import { KONTAKT_EMAIL, NAZWA } from "@/lib/serwis";

export type DaneDoSzkicu = {
  nazwaFirmy: string;
  imprezaNazwa: string | null;
  zrodloUrl: string;
};

export type Szkic = { temat: string; tresc: string };

/** Sama domena źródła, żeby mail nie wklejał długiego adresu z parametrami. */
export function domenaZrodla(adres: string): string {
  try {
    return new URL(adres).hostname.replace(/^www\./, "");
  } catch {
    return adres;
  }
}

export type LinkiDoSzkicu = {
  profil: string;
  impreza: string | null;
  /** Strona z tokenem: przejęcie profilu albo prośba o usunięcie. */
  zarzadzanie: string;
};

/** Mail po publikacji: wpis już jest w katalogu. */
export function szkicPowiadomienia(dane: DaneDoSzkicu, linki: LinkiDoSzkicu): Szkic {
  const czego = dane.imprezaNazwa ? `„${dane.imprezaNazwa}”` : "Państwa ofertę";

  const temat = dane.imprezaNazwa
    ? `${dane.nazwaFirmy}: „${dane.imprezaNazwa}” jest już w ${NAZWA}`
    : `${dane.nazwaFirmy}: Państwa wpis jest już w ${NAZWA}`;

  const tresc = [
    "Dzień dobry,",
    "",
    `piszę z ${NAZWA} (goscinnie.pl), bezpłatnego katalogu lokali i usługodawców na imprezy okolicznościowe. ` +
      `Na podstawie Państwa ogłoszenia (${domenaZrodla(dane.zrodloUrl)}) dodaliśmy ${czego} do katalogu, ` +
      "żeby osoby szukające miejsca na imprezę mogły łatwiej Państwa znaleźć.",
    "",
    "Profil:",
    linki.profil,
    ...(linki.impreza ? ["", "Zapowiedź imprezy:", linki.impreza] : []),
    "",
    "Wpis jest bezpłatny. Jeśli chcą Państwo sami go edytować, dodać zdjęcia albo poprawić dane, " +
      "wystarczy wejść pod ten adres:",
    linki.zarzadzanie,
    "",
    "Pod tym samym adresem można jednym kliknięciem usunąć wpis. Wtedy znika od razu " +
      "i nie napiszemy do Państwa ponownie.",
    "",
    "Pozdrawiam",
    NAZWA,
    KONTAKT_EMAIL,
  ].join("\n");

  return { temat, tresc };
}

/** Odnośnik `mailto:` z gotowym tematem i treścią. Nadawcę wybiera poczta. */
export function odnosnikMailto(adresat: string | null, szkic: Szkic): string {
  const parametry = `subject=${encodeURIComponent(szkic.temat)}&body=${encodeURIComponent(szkic.tresc)}`;
  return `mailto:${adresat ? encodeURIComponent(adresat) : ""}?${parametry}`;
}
