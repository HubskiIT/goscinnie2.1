/**
 * Walidacja pozyskań. Zod na granicy, zgodnie z zasadą 4.
 *
 * Jeden schemat obsługuje dwa wejścia: formularz w panelu moderacji
 * i plik importu (scripts/import-pozyskan.ts). Oba dają ten sam kształt,
 * więc nie ma dwóch reguł, które mogłyby się rozjechać.
 *
 * Granice pól są te same co w kreatorze i przy imprezie, bo po zgodzie
 * wpis przechodzi przez `utworzOgloszenieModeratora` i
 * `utworzImprezeModeratora`. Pozyskanie, które przeszło tutaj, a nie
 * przeszłoby tam, utknęłoby w panelu ze zgodą, której nie da się użyć.
 */
import { z } from "zod";
import { czyOkazjaImprezyOtwartej, OKAZJA_INNA } from "@/content/okazje";
import { czyRodzajLokalu } from "@/content/rodzaje-lokali";
import { kwotaZlotowkiOpcjonalna } from "@/lib/validators/kwoty";
import { DOJAZDY, listaWCenie, MAKS_ZASIEG_KM } from "@/lib/validators/szczegoly";
import { MAKS_ZDJEC } from "@/lib/zdjecia/granice";

const godzina = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Godzina w formacie 20:00.");

/** Pusty napis z formularza znaczy „nie podano”. */
function opcjonalny<T extends z.ZodType>(schemat: T) {
  return z.preprocess(
    (w) => (w === undefined || (typeof w === "string" && w.trim() === "") ? null : w),
    schemat.nullable(),
  );
}

function zlotowkiLubPuste(nazwa: string) {
  return z.preprocess((w) => (w === null ? undefined : w), kwotaZlotowkiOpcjonalna(nazwa));
}

function liczbaCalkowitaOpcjonalna(nazwa: string, min: number, maks: number) {
  return z
    .preprocess(
      (w) =>
        w === null || w === undefined || (typeof w === "string" && w.trim() === "") ? undefined : w,
      z.coerce
        .number({ message: `${nazwa}: podaj liczbę.` })
        .int(`${nazwa}: podaj liczbę całkowitą.`)
        .min(min, `${nazwa}: ta wartość jest za mała.`)
        .max(maks, `${nazwa}: ta wartość wygląda na pomyłkę.`)
        .optional(),
    )
    .transform((w) => (w === undefined ? null : w));
}

function flagaOpcjonalna(nazwa: string) {
  return z.preprocess((w) => {
    if (w === undefined || w === null || (typeof w === "string" && w.trim() === "")) return null;
    if (w === "tak" || w === true) return true;
    if (w === "nie" || w === false) return false;
    return w;
  }, z.boolean({ message: `${nazwa}: wybierz tak albo nie.` }).nullable());
}

const adresHttp = z
  .string()
  .trim()
  .max(2000, "Adres jest za długi.")
  .regex(/^https?:\/\/[^\s]+$/i, "Podaj pełny adres zaczynający się od https://.");

/**
 * Zdjęcia przychodzą z formularza jako tekst, jeden adres w linii,
 * a z importu jako tablica. Obie postacie sprowadzamy do tablicy.
 */
const listaZdjec = z.preprocess(
  (w) => {
    if (Array.isArray(w)) return w;
    if (typeof w !== "string") return [];
    return w
      .split(/\r?\n/)
      .map((linia) => linia.trim())
      .filter((linia) => linia !== "");
  },
  z
    .array(adresHttp.regex(/^https:\/\//i, "Zdjęcia tylko z adresów https://."))
    .max(MAKS_ZDJEC, `Najwyżej ${MAKS_ZDJEC} zdjęć.`),
);

export const daneNowegoPozyskania = z
  .object({
    zrodloUrl: adresHttp,
    nazwaFirmy: z
      .string()
      .trim()
      .min(2, "Nazwa musi mieć co najmniej 2 znaki.")
      .max(120, "Nazwa jest za długa."),
    kategoria: z
      .string()
      .trim()
      .min(1, "Wybierz kategorię.")
      .max(64)
      .regex(/^[a-z0-9-]+$/, "Nieprawidłowa kategoria."),
    cityId: z.uuid({ message: "Wybierz miejscowość z listy podpowiedzi." }),
    adres: opcjonalny(z.string().trim().max(200, "Adres jest za długi.")),
    email: opcjonalny(z.string().trim().toLowerCase().email("Podaj poprawny adres e-mail.")),
    telefon: opcjonalny(z.string().trim().max(30, "Numer jest za długi.")),
    www: opcjonalny(adresHttp),
    opisFirmy: z
      .string()
      .trim()
      .min(20, "Opis firmy musi mieć co najmniej 20 znaków.")
      .max(2000, "Opis firmy jest za długi."),
    cenaOd: zlotowkiLubPuste("Cena od"),
    zasiegKm: liczbaCalkowitaOpcjonalna("Zasięg dojazdu", 1, MAKS_ZASIEG_KM),
    dojazd: z
      .preprocess(
        (w) =>
          w === null || w === undefined || (typeof w === "string" && w.trim() === "")
            ? undefined
            : w,
        z.enum(DOJAZDY, { message: "Dojazd: wybierz jedną z możliwości." }).optional(),
      )
      .transform((w) => (w === undefined ? null : w)),
    stawkaZaKm: zlotowkiLubPuste("Stawka za kilometr"),
    godzinWPakiecie: liczbaCalkowitaOpcjonalna("Godziny w cenie", 1, 24 * 7),
    cenaNadgodziny: zlotowkiLubPuste("Cena nadgodziny"),
    materialPoTygodniach: liczbaCalkowitaOpcjonalna("Czas dostarczenia materiału", 1, 104),
    fakturaVat: flagaOpcjonalna("Faktura VAT"),
    wCenie: z.preprocess((w) => (w === undefined || w === null ? [] : w), listaWCenie),

    okazja: opcjonalny(
      z
        .string()
        .trim()
        .max(64)
        .regex(/^[a-z0-9-]+$/, "Nieprawidłowa okazja."),
    ),
    imprezaNazwa: opcjonalny(
      z.string().trim().min(3, "Nazwa imprezy jest za krótka.").max(120, "Nazwa jest za długa."),
    ),
    imprezaData: opcjonalny(
      z
        .string()
        .trim()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Data w formacie rok-miesiąc-dzień.")
        .refine((w) => {
          const dzisiaj = new Date();
          dzisiaj.setHours(0, 0, 0, 0);
          return new Date(w) >= dzisiaj;
        }, "Impreza z przeszłości nie jest zapowiedzią."),
    ),
    imprezaGodzinaOd: opcjonalny(godzina),
    /** Pusty koniec przy imprezie po północy, jak w `daneNowejImprezy`. */
    imprezaGodzinaDo: opcjonalny(godzina),
    imprezaCena: z
      .preprocess(
        (w) =>
          w === undefined || w === null || (typeof w === "string" && w.trim() === "")
            ? undefined
            : w,
        z.coerce
          .number({ message: "Cena biletu musi być liczbą." })
          .min(0, "Cena nie może być ujemna.")
          .max(100_000, "Ta kwota wygląda na pomyłkę.")
          .optional(),
      )
      .transform((w) => (w === undefined ? null : Math.round(w * 100))),
    imprezaOpis: opcjonalny(
      z
        .string()
        .trim()
        .min(20, "Opis imprezy musi mieć co najmniej 20 znaków.")
        .max(2000, "Opis imprezy jest za długi."),
    ),

    /** Zdjęcia lokalu albo prac usługodawcy. Bez plakatów. */
    zdjecia: listaZdjec,
    /** Plakaty i zdjęcia imprezy. Widać je tylko przy imprezie. */
    imprezaZdjecia: listaZdjec,
  })
  /*
   * Impreza jest cała albo wcale. To samo ograniczenie stoi w bazie
   * (pozyskania_impreza_kompletna); tutaj daje komunikat przy polu.
   */
  .refine(
    (d) => {
      const pola = [d.imprezaNazwa, d.imprezaData, d.okazja, d.imprezaGodzinaOd, d.imprezaOpis];
      const podane = pola.filter((p) => p !== null).length;
      return podane === 0 || podane === pola.length;
    },
    {
      message:
        "Impreza wymaga nazwy, okazji, daty, godziny rozpoczęcia i opisu. Albo zostaw wszystkie puste.",
      path: ["imprezaNazwa"],
    },
  )
  /*
   * Publikacja pomija imprezę usługodawcy, więc bez tej reguły wpis
   * wchodziłby do katalogu bez imprezy i bez słowa wyjaśnienia.
   */
  .refine((d) => d.imprezaNazwa === null || czyRodzajLokalu(d.kategoria), {
    message: "Imprezę może mieć tylko lokal. Usługodawcę dodaj bez imprezy.",
    path: ["imprezaNazwa"],
  })
  .refine((d) => d.imprezaNazwa !== null || d.imprezaZdjecia.length === 0, {
    message: "Plakat wymaga imprezy. Uzupełnij imprezę albo usuń adresy.",
    path: ["imprezaZdjecia"],
  })
  // Pozyskanie nie ma pola na własną nazwę okazji, a „inna” jej wymaga.
  .refine((d) => d.okazja !== OKAZJA_INNA.slug, {
    message: "Wybierz konkretną okazję. „Inna” nie jest tu obsługiwana.",
    path: ["okazja"],
  })
  .refine((d) => d.okazja === null || czyOkazjaImprezyOtwartej(d.okazja), {
    message:
      "Do imprez otwartych pasują wyłącznie okazje biletowane (np. sylwester, karnawał, walentynki, andrzejki).",
    path: ["okazja"],
  })
  .refine(
    (d) =>
      d.imprezaGodzinaDo === null ||
      d.imprezaGodzinaOd === null ||
      d.imprezaGodzinaDo > d.imprezaGodzinaOd,
    {
      message: "Koniec ma być po początku. Przy imprezie po północy zostaw to pole puste.",
      path: ["imprezaGodzinaDo"],
    },
  )
  .refine((d) => d.stawkaZaKm === null || d.dojazd === "platny", {
    message: "Stawkę za kilometr podaje się tylko przy dojeździe płatnym.",
    path: ["stawkaZaKm"],
  });

export type DaneNowegoPozyskania = z.infer<typeof daneNowegoPozyskania>;

/** Zmiana stanu pozyskania z panelu moderacji. */
export const daneAkcjiPozyskania = z.object({
  pozyskanieId: z.uuid({ message: "Nieprawidłowe pozyskanie." }),
  akcja: z.enum(["opublikuj", "wstrzymaj", "przywroc"], {
    message: "Nieznana akcja.",
  }),
});

export type DaneAkcjiPozyskania = z.infer<typeof daneAkcjiPozyskania>;
