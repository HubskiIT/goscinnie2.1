/**
 * Walidacja sal obiektu.
 *
 * Ten sam podział co w `lib/validators/szczegoly.ts`: tutaj sprawdzamy,
 * czy odpowiedź jest sensowna, a nie czy odpowiedzi wystarczy. Sala może
 * mieć samą nazwę i tyle, bo firma wpisuje je po kolei i wraca później.
 *
 * Jedno pole jest wymagane i to jest wyjątek z powodem: nazwa. Sala bez
 * nazwy nie da się odróżnić od drugiej sali bez nazwy, a profil pokazuje
 * je jako listę.
 */
import { z } from "zod";

/** Górna granica pojemności jednej sali. Stadion to nie sala weselna. */
export const MAKS_MIEJSC = 100_000;
/** Górna granica metrażu w metrach kwadratowych. */
export const MAKS_METRAZ = 50_000;
/** Na ile części da się podzielić salę. Więcej to już osobne sale. */
export const MAKS_CZESCI = 12;

/**
 * Liczba całkowita albo nic.
 *
 * `preprocess`, nie `union` z pustym napisem: przy unii Zod zasłania
 * komunikaty gałęzi własnym „Invalid input”. To samo rozwiązanie co
 * w walidatorze szczegółów.
 */
function liczbaOpcjonalna(nazwa: string, min: number, maks: number) {
  return z.preprocess(
    (wartosc) => {
      if (typeof wartosc !== "string") return wartosc;
      const przyciete = wartosc.trim();
      return przyciete === "" ? undefined : Number(przyciete);
    },
    z
      .number({ message: `${nazwa}: wpisz liczbę.` })
      .int(`${nazwa}: wpisz liczbę całkowitą.`)
      .min(min, `${nazwa}: najmniej ${min}.`)
      .max(maks, `${nazwa}: najwyżej ${maks}.`)
      .optional(),
  );
}

/**
 * Pole wyboru z formularza.
 *
 * Niezaznaczone pole nie przychodzi w `FormData` wcale, więc brak klucza
 * znaczy „nie”, a nie „nie odpowiedziano”. Tak działa HTML i nie da się
 * tego obejść bez trzeciej wartości w interfejsie; przy salach trzy stany
 * wprowadza się przez „nie wiem”, którego tu świadomie nie ma: firma, która
 * wypełnia własną salę, wie, czy ma rzutnik.
 */
const ptaszek = z.preprocess((wartosc) => wartosc === "on" || wartosc === "true", z.boolean());

export const daneNowejSali = z.object({
  nazwa: z
    .string()
    .trim()
    .min(1, "Nazwa sali: wpisz, jak ją nazywacie.")
    .max(120, "Nazwa sali: najwyżej 120 znaków."),
  metraz: liczbaOpcjonalna("Metraż", 1, MAKS_METRAZ),
  miejscPrzyStolach: liczbaOpcjonalna("Miejsc przy stołach", 1, MAKS_MIEJSC),
  miejscNaStojaco: liczbaOpcjonalna("Miejsc na stojąco", 1, MAKS_MIEJSC),
  miejscTeatralnie: liczbaOpcjonalna("Ustawienie teatralne", 1, MAKS_MIEJSC),
  miejscSzkolnie: liczbaOpcjonalna("Ustawienie szkolne", 1, MAKS_MIEJSC),
  miejscPodkowa: liczbaOpcjonalna("Ustawienie w podkowie", 1, MAKS_MIEJSC),
  dzieliSieNa: liczbaOpcjonalna("Podział sali", 2, MAKS_CZESCI),
  wysokoscCm: liczbaOpcjonalna("Wysokość w centymetrach", 150, 3000),
  swiatloDzienne: ptaszek,
  klimatyzacja: ptaszek,
  parkiet: ptaszek,
  scena: ptaszek,
  osobneWejscie: ptaszek,
  rzutnik: ptaszek,
  ekran: ptaszek,
  naglosnienie: ptaszek,
  mikrofonBezprzewodowy: ptaszek,
  flipchart: ptaszek,
  wifi: ptaszek,
  zaciemnienie: ptaszek,
  oswietlenieSceniczne: ptaszek,
});

export type DaneNowejSali = z.infer<typeof daneNowejSali>;

export const daneArchiwizacjiSali = z.object({
  id: z.string().uuid("Nieznana sala."),
});
