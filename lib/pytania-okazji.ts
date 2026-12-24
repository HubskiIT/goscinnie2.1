import type { PytaniePomocnicze } from "@/components/PytaniaPomocnicze";

const PYTANIA_DOMYSLNE: readonly PytaniePomocnicze[] = [
  {
    klucz: "kogo",
    etykieta: "Kogo szukasz",
    opcje: [
      "Lokal / sala",
      "DJ / zespół",
      "Fotograf / wideo",
      "Catering",
      "Dekoracje",
      "Kompleksowo",
    ],
  },
  {
    klucz: "nocleg",
    etykieta: "Nocleg dla gości",
    opcje: ["Niepotrzebny", "Dla części gości", "Dla wszystkich"],
  },
  {
    klucz: "styl",
    etykieta: "Charakter przyjęcia",
    opcje: ["Klasyczne", "Boho / rustykalne", "Kameralne / rodzinne", "Firmowe / formalne"],
  },
  {
    klucz: "alkohol",
    etykieta: "Alkohol i tort",
    opcje: ["Po stronie lokalu", "Własny alkohol", "Własny tort"],
  },
];

const PYTANIA_WESELE: readonly PytaniePomocnicze[] = [
  {
    klucz: "kogo",
    etykieta: "Kogo szukasz na wesele",
    opcje: ["Sala weselna", "DJ / zespół", "Fotograf / film", "Dekoracje i kwiaty", "Kompleksowo"],
  },
  {
    klucz: "poprawiny",
    etykieta: "Zakres uroczystości",
    opcje: ["Jednodniowe", "Z poprawinami", "Ślub w plenerze na miejscu"],
  },
  {
    klucz: "nocleg",
    etykieta: "Nocleg dla gości",
    opcje: ["Niepotrzebny", "Dla pary młodej i części gości", "Dla większości gości"],
  },
  {
    klucz: "alkohol",
    etykieta: "Alkohol, tort i stół wiejski",
    opcje: ["Po stronie sali", "Własny alkohol bez korkowego", "Własny tort / słodki stół"],
  },
];

const PYTANIA_RODZINNE_DZIECI: readonly PytaniePomocnicze[] = [
  {
    klucz: "forma",
    etykieta: "Forma spotkania",
    opcje: ["Sala na wyłączność", "Wydzielona salka", "Ogród / taras", "Catering do domu"],
  },
  {
    klucz: "pora",
    etykieta: "Pora i czas trwania",
    opcje: ["Obiad i deser (ok. 4–5 godz.)", "Przyjęcie do wieczora", "Z muzyką do tańca"],
  },
  {
    klucz: "dzieci",
    etykieta: "Udogodnienia dla dzieci",
    opcje: ["Kącik lub plac zabaw", "Menu dziecięce", "Animator", "Krzesełka do karmienia"],
  },
  {
    klucz: "tort",
    etykieta: "Tort i napoje",
    opcje: ["Tort z lokalu", "Własny tort i ciasta", "Napoje w pakiecie bez limitu"],
  },
];

const PYTANIA_STYPA: readonly PytaniePomocnicze[] = [
  {
    klucz: "sala",
    etykieta: "Warunki na miejscu",
    opcje: ["Kameralna sala na wyłączność", "Wejście bez schodów", "Parking przy lokalu"],
  },
  {
    klucz: "menu",
    etykieta: "Zakres poczęstunku",
    opcje: ["Zupa + drugie danie + kawa i ciasto", "Dodatkowa zimna płyta", "Dania postne / wege"],
  },
  {
    klucz: "czas",
    etykieta: "Przewidywany czas spotkania",
    opcje: ["Około 2–3 godziny", "Około 4 godziny", "Elastycznie po ceremonii"],
  },
];

const PYTANIA_FIRMOWE: readonly PytaniePomocnicze[] = [
  {
    klucz: "forma",
    etykieta: "Charakter wydarzenia",
    opcje: [
      "Kolacja zasiadana",
      "Bufet / bankiet stojący",
      "Szkolenie + lunch",
      "Integracja z muzyką",
    ],
  },
  {
    klucz: "zaplecze",
    etykieta: "Wymagania techniczne i sala",
    opcje: ["Sala na wyłączność", "Projektor / ekran i nagłośnienie", "Parking dla uczestników"],
  },
  {
    klucz: "rozliczenie",
    etykieta: "Menu i rozliczenie",
    opcje: ["Faktura VAT", "Opcje wegetariańskie / wegańskie", "Pakiet napojów / open bar"],
  },
];

const PYTANIA_IMPREZOWE: readonly PytaniePomocnicze[] = [
  {
    klucz: "przestrzen",
    etykieta: "Rodzaj miejsca",
    opcje: ["Sala z parkietem na wyłączność", "Klub / loft", "Strefa VIP / stoliki", "Z ogrodem"],
  },
  {
    klucz: "muzyka",
    etykieta: "Oprawa muzyczna",
    opcje: ["DJ na miejscu", "Własny DJ / playlista", "Muzyka na żywo"],
  },
  {
    klucz: "jedzenie",
    etykieta: "Jedzenie i alkohol",
    opcje: [
      "Ciepłe dania + przekąski",
      "Zimna płyta / finger food",
      "Własny alkohol",
      "Bar na miejscu",
    ],
  },
];

/**
 * Zwraca zestaw pytań pomocniczych dopasowany do wybranej okazji,
 * żeby klient mógł w kilka sekund wyklikać konkretny opis bez pisania od zera.
 */
export function pobierzPytaniaDlaOkazji(slugOkazji: string): readonly PytaniePomocnicze[] {
  switch (slugOkazji) {
    case "wesele":
      return PYTANIA_WESELE;
    case "komunia":
    case "chrzciny":
      return PYTANIA_RODZINNE_DZIECI;
    case "stypa":
      return PYTANIA_STYPA;
    case "spotkanie-firmowe":
    case "wigilia-firmowa":
      return PYTANIA_FIRMOWE;
    case "osiemnastka":
    case "urodziny":
    case "rocznica":
    case "andrzejki":
    case "sylwester":
    case "karnawal":
    case "walentynki":
      return PYTANIA_IMPREZOWE;
    default:
      return PYTANIA_DOMYSLNE;
  }
}
