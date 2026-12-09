/**
 * Reguły automatycznej moderacji zleceń wystawianych przez klientów.
 *
 * Czyste, kompletne zlecenie trafia od razu na giełdę i powiadamia firmy
 * w okolicy bez wielogodzinnego czekania w kolejce. Do ręcznego sprawdzenia
 * przez moderatora zatrzymujemy wyłącznie wpisy zawierające dane kontaktowe
 * (które obeszłyby ochronę kontaktu w publicznej zajawce), odnośniki lub
 * wzorce spamu.
 */

export type OcenaAutoModeracji =
  | { autoAkceptacja: true; powodKolejki: null }
  | { autoAkceptacja: false; powodKolejki: string };

const WZORZEC_LINKU = /\b(?:https?:\/\/|www\.)\S+/i;
const WZORZEC_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const WZORZEC_TELEFONU = /(?:\+?\d[\s().-]*){7,}/;
const WZORZEC_POWTORZEN = /(.)\1{6,}/u;
const SLOWA_FLAGOWANE = [
  "kasyno",
  "kryptowalut",
  "bitcoin",
  "chwilówk",
  "pozyczk",
  "pożyczk",
  "viagra",
  "forex",
  "telegram",
  "whatsapp",
] as const;

const MAKS_OSOB_BEZ_SPRAWDZENIA = 600;

function czyNadmiernyKrzyk(tekst: string): boolean {
  const litery = [...tekst].filter((znak) => /\p{L}/u.test(znak));
  if (litery.length < 25) return false;
  const wielkie = litery.filter(
    (znak) => znak === znak.toUpperCase() && znak !== znak.toLowerCase(),
  );
  return wielkie.length / litery.length > 0.65;
}

export function ocenZlecenieDoAutoAkceptacji(dane: {
  opis: string;
  innaOkazja: string | null;
  liczbaOsob: number;
}): OcenaAutoModeracji {
  const lacznyTekst = `${dane.innaOkazja ?? ""}\n${dane.opis}`;
  const malyTekst = lacznyTekst.toLowerCase();

  if (WZORZEC_LINKU.test(lacznyTekst)) {
    return { autoAkceptacja: false, powodKolejki: "link-w-tresci" };
  }
  if (WZORZEC_EMAIL.test(lacznyTekst)) {
    return { autoAkceptacja: false, powodKolejki: "email-w-tresci" };
  }
  if (WZORZEC_TELEFONU.test(lacznyTekst)) {
    return { autoAkceptacja: false, powodKolejki: "telefon-w-tresci" };
  }
  if (WZORZEC_POWTORZEN.test(lacznyTekst)) {
    return { autoAkceptacja: false, powodKolejki: "powtarzane-znaki" };
  }
  if (czyNadmiernyKrzyk(lacznyTekst)) {
    return { autoAkceptacja: false, powodKolejki: "wielkie-litery" };
  }
  if (SLOWA_FLAGOWANE.some((slowo) => malyTekst.includes(slowo))) {
    return { autoAkceptacja: false, powodKolejki: "slowo-flagowane" };
  }
  if (dane.liczbaOsob > MAKS_OSOB_BEZ_SPRAWDZENIA) {
    return { autoAkceptacja: false, powodKolejki: "duza-liczba-osob" };
  }

  return { autoAkceptacja: true, powodKolejki: null };
}
