export interface CechaUslugodawcy {
  slug: string;
  nazwa: string;
  /** Puste oznacza cechę uniwersalną dla każdej kategorii. */
  kategorie: readonly string[];
}

export const CECHY_USLUGODAWCOW: readonly CechaUslugodawcy[] = [
  // Uniwersalne (ważne w każdej kategorii)
  { slug: "dojazd-w-cenie", nazwa: "Dojazd w cenie", kategorie: [] },
  { slug: "faktura-vat", nazwa: "Faktura VAT", kategorie: [] },
  { slug: "zastepstwo", nazwa: "Zastępstwo w umowie", kategorie: [] },

  // Foto i wideo
  { slug: "dron", nazwa: "Ujęcia z drona", kategorie: ["fotograf", "film"] },
  { slug: "szybki-material", nazwa: "Materiał do 4 tyg.", kategorie: ["fotograf", "film"] },
  { slug: "drugi-operator", nazwa: "Duet / drugi operator", kategorie: ["fotograf", "film"] },

  // Muzyka i prowadzenie
  {
    slug: "wlasne-naglosnienie",
    nazwa: "Własne nagłośnienie i światło",
    kategorie: ["dj", "zespol-muzyczny", "wodzirej"],
  },
  {
    slug: "jezyk-obcy",
    nazwa: "Prowadzenie po angielsku",
    kategorie: ["dj", "zespol-muzyczny", "wodzirej"],
  },
  {
    slug: "dodatki-efekty",
    nazwa: "Ciężki dym / efekty",
    kategorie: ["dj", "zespol-muzyczny", "wodzirej", "dekoracje"],
  },

  // Jedzenie, tort i bar
  {
    slug: "diety-specjalne",
    nazwa: "Diety wege / bez glutenu",
    kategorie: ["catering", "tort"],
  },
  {
    slug: "obsluga-kelnerska",
    nazwa: "Obsługa kelnerska i zastawa",
    kategorie: ["catering"],
  },
  {
    slug: "opcja-bezalkoholowa",
    nazwa: "Wariant 0% / bez alkoholu",
    kategorie: ["barman", "catering"],
  },

  // Dekoracje, atrakcje, transport
  {
    slug: "montaz-demontaz",
    nazwa: "Montaż i demontaż w cenie",
    kategorie: ["dekoracje", "florysta"],
  },
  {
    slug: "fotobudka-360",
    nazwa: "Fotobudka 360 / fotolustro",
    kategorie: ["fotobudka"],
  },
  {
    slug: "nielimitowane-wydruki",
    nazwa: "Nielimitowane wydruki",
    kategorie: ["fotobudka"],
  },
  {
    slug: "ubezpieczenie-oc",
    nazwa: "Ubezpieczenie OC animatora",
    kategorie: ["animator"],
  },
  {
    slug: "busy-dla-gosci",
    nazwa: "Busy dla gości",
    kategorie: ["transport"],
  },
] as const;

export const BUDZETY_USLUGODAWCOW = [1000, 2500, 4000, 6000] as const;

export function cechyDlaKategorii(kategoria?: string): readonly CechaUslugodawcy[] {
  return CECHY_USLUGODAWCOW.filter(
    (c) => c.kategorie.length === 0 || (kategoria !== undefined && c.kategorie.includes(kategoria)),
  );
}

export function pobierzCecheUslugodawcy(slug: string): CechaUslugodawcy | undefined {
  return CECHY_USLUGODAWCOW.find((c) => c.slug === slug);
}
