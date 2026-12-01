/**
 * Szkice maili do firm z pozyskań.
 *
 * Maile wysyła człowiek z konta kontakt@goscinnie.pl, nie serwis. Panel
 * pokazuje gotowy tekst do skopiowania i przycisk otwierający pocztę.
 *
 * TREŚĆ PIERWSZEGO MAILA JEST PROŚBĄ O ZGODĘ, NIE OFERTĄ. Prawo komunikacji
 * elektronicznej (art. 398) wymaga uprzedniej zgody na informację handlową
 * mailem, także wobec firm. Dlatego mail:
 *   1. mówi, skąd mamy dane (link do ich ogłoszenia),
 *   2. mówi, że bez zgody nic nie zostanie opublikowane,
 *   3. daje jeden link do zgody albo odmowy,
 *   4. obiecuje, że po odmowie albo braku odpowiedzi nie napiszemy ponownie.
 *
 * Nie obiecuje ruchu ani klientów, z tego samego powodu co `CZYM_JESTESMY`
 * w lib/serwis.ts: obietnica, której nie dotrzymamy, wraca jako pretensja.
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

/** Pierwszy mail: prośba o zgodę na publikację przygotowanego wpisu. */
export function szkicProsbyOZgode(dane: DaneDoSzkicu, adresPodgladu: string): Szkic {
  const czego = dane.imprezaNazwa
    ? `ogłoszenie „${dane.imprezaNazwa}”`
    : `ofertę ${dane.nazwaFirmy}`;

  const temat = dane.imprezaNazwa
    ? `${dane.nazwaFirmy}: przygotowaliśmy wpis o „${dane.imprezaNazwa}” w ${NAZWA}`
    : `${dane.nazwaFirmy}: przygotowaliśmy wpis w ${NAZWA}`;

  const tresc = [
    "Dzień dobry,",
    "",
    `piszę z ${NAZWA} (goscinnie.pl), katalogu lokali i usługodawców na imprezy okolicznościowe. ` +
      `Trafiliśmy na Państwa ${czego} (${domenaZrodla(dane.zrodloUrl)}) ` +
      "i na jego podstawie przygotowaliśmy Państwa wpis w naszym katalogu, żeby osoby szukające " +
      "miejsca na imprezę mogły łatwiej Państwa znaleźć.",
    "",
    "Wpis nie jest publiczny. Bez Państwa zgody nie opublikujemy ani zdjęć, ani opisu. " +
      "Pod tym linkiem można go obejrzeć i jednym kliknięciem zgodzić się na publikację albo odmówić:",
    adresPodgladu,
    "",
    "Wpis jest bezpłatny. Jeśli coś w nim trzeba poprawić, wystarczy napisać to w polu " +
      "na stronie podglądu albo odpisać na tę wiadomość.",
    "",
    "Jeśli nie są Państwo zainteresowani, wystarczy kliknąć „Nie, dziękuję” albo zostawić " +
      "tę wiadomość bez odpowiedzi. Nie napiszemy ponownie.",
    "",
    "Pozdrawiam",
    NAZWA,
    KONTAKT_EMAIL,
  ].join("\n");

  return { temat, tresc };
}

/** Drugi mail, po publikacji: gdzie jest wpis. Wysyłany tylko po zgodzie. */
export function szkicPoPublikacji(
  dane: DaneDoSzkicu,
  adresProfilu: string,
  adresImprezy: string | null,
): Szkic {
  const tresc = [
    "Dzień dobry,",
    "",
    `dziękujemy za zgodę. Państwa wpis jest już widoczny w ${NAZWA}:`,
    adresProfilu,
    ...(adresImprezy ? ["", "Zapowiedź imprezy:", adresImprezy] : []),
    "",
    "Jeśli chcą Państwo samodzielnie edytować profil, prosimy założyć konto firmy " +
      "w goscinnie.pl i odpisać na tę wiadomość z adresem tego konta. Przekażemy profil.",
    "",
    "Pozdrawiam",
    NAZWA,
    KONTAKT_EMAIL,
  ].join("\n");

  return { temat: `${dane.nazwaFirmy}: wpis w ${NAZWA} jest opublikowany`, tresc };
}

/** Odnośnik `mailto:` z gotowym tematem i treścią. Nadawcę wybiera poczta. */
export function odnosnikMailto(adresat: string | null, szkic: Szkic): string {
  const parametry = `subject=${encodeURIComponent(szkic.temat)}&body=${encodeURIComponent(szkic.tresc)}`;
  return `mailto:${adresat ? encodeURIComponent(adresat) : ""}?${parametry}`;
}
