"use client";

import { Check, Headphones, Landmark, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { BladPola, idBledu, maBlad } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { KrokSzczegolow, type WartosciSzczegolow } from "@/components/KrokSzczegolow";
import { ListaWymaganHasla } from "@/components/ListaWymaganHasla";
import { PoleMiejscowosci } from "@/components/PoleMiejscowosci";
import { PytaniaPomocnicze, type PytaniePomocnicze } from "@/components/PytaniaPomocnicze";
import { WysylkaZdjec } from "@/components/WysylkaZdjec";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { KATEGORIE_USLUGODAWCOW, pobierzKategorie } from "@/content/kategorie";
import { pobierzRodzajeLokali, RODZAJE_LOKALI } from "@/content/rodzaje-lokali";
import {
  wyslijDoZatwierdzenia,
  zapiszKrokDaneKontaktowe,
  zapiszKrokKategoria,
  zapiszKrokLokalizacja,
  zapiszKrokOpis,
  zapiszKrokSzczegolowLokalu,
  zapiszKrokSzczegolowUslugodawcy,
} from "@/lib/akcje/profil";
import { zarejestrujFirme } from "@/lib/akcje/rejestracja";
import type { ZdjecieDoPokazania } from "@/lib/akcje/zdjecia";
import { normalizujCene } from "@/lib/cena";
import { STAN_POCZATKOWY, type StanFormularza } from "@/lib/formularze";
import { MINIMALNA_DLUGOSC_HASLA } from "@/lib/haslo";
import type { Krok, SzkicKreatora } from "@/lib/kreator-krok";
import { krokPoczatkowy } from "@/lib/kreator-krok";
import { odczytajPojemnosc, pojemnoscDoPola, pojemnoscNieczytelna } from "@/lib/pojemnosc";

/** Nazwa ukrytego pola z identyfikatorem miejscowości. Musi zgadzać się z Zodem. */
const POLE_CITY_ID = "cityId";

const NAZWY_KROKOW = [
  "Konto",
  "Rodzaj ogłoszenia",
  "Budowa profilu",
  "Dane firmy",
  "Szczegóły wpisu",
  "Publikacja",
] as const;

const KROKOW = NAZWY_KROKOW.length;

/**
 * Kroki w kolejności, w jakiej je pokazujemy.
 *
 * Numer kroku nie był dotąd numerem pozycji na pasku: piąty był
 * zarezerwowany na wybór planu, którego nie ma, dopóki PayU jest wyłączone,
 * więc tablica przeskakiwała z czwórki na szóstkę. Piątkę zajmują teraz
 * szczegóły wpisu i wszystkie sześć kroków istnieje naprawdę. Wybór planu,
 * gdy wróci razem z płatnościami, dostanie własny numer na końcu.
 */
const KROKI: Krok[] = [1, 2, 3, 4, 5, 6];

const PYTANIA_LOKAL: readonly PytaniePomocnicze[] = [
  {
    klucz: "atuty",
    etykieta: "Wyróżniki obiektu",
    opcje: [
      "Ogród / taras",
      "Noclegi na miejscu",
      "Klimatyzacja",
      "Brak korkowego",
      "Parking dla gości",
    ],
  },
  {
    klucz: "okazje",
    etykieta: "Najlepsze na",
    opcje: ["Wesela", "Komunie i chrzciny", "Imprezy firmowe", "Osiemnastki i jubileusze"],
  },
];

const PYTANIA_USLUGA: readonly PytaniePomocnicze[] = [
  {
    klucz: "zakres",
    etykieta: "Co wyróżnia ofertę",
    opcje: [
      "Dojazd w cenie",
      "Własny sprzęt",
      "Faktura VAT",
      "Elastyczne godziny",
      "Konsultacja przed imprezą",
    ],
  },
];

/**
 * Kreator rejestracji firmy z prawdziwymi akcjami backendu.
 *
 * Krok 1 wywołuje zarejestrujFirme i przekierowuje na /weryfikacja.
 * Po weryfikacji użytkownik wraca tutaj z ?krok=2.
 * Kroki 2-5 zapisują dane przez akcje z lib/akcje/profil.ts.
 * Krok 6 wywołuje utworzPlatnosc i przekierowuje do PayU.
 */
export function RejestracjaFirmyScreen({
  szkic = null,
  zdjecia = [],
  zalogowany = false,
  nowa = false,
  wartosciSzczegolow = {},
  wCenie = [],
}: {
  szkic?: SzkicKreatora | null;
  /** Zdjęcia odczytane na serwerze, żeby galeria nie migała pustką. */
  zdjecia?: readonly ZdjecieDoPokazania[];
  /** Czy krok pierwszy, czyli zakładanie konta, jest już za nami. */
  zalogowany?: boolean;
  /** Czy zakładamy kolejną firmę zamiast wracać do już opublikowanej. */
  nowa?: boolean;
  /**
   * Zapisane odpowiedzi kroku piątego, przełożone na napisy przez
   * `wartosciSzczegolowDoFormularza`. Czytane na serwerze razem ze
   * szkicem, żeby pola stały wypełnione od pierwszego rysowania.
   */
  wartosciSzczegolow?: WartosciSzczegolow;
  /** Pozycje „co jest w cenie”, w kolejności. Puste przy lokalu. */
  wCenie?: readonly string[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Krok wznowienia wynika ze stanu szkicu; `?krok=` wolno spełnić tylko w tył.
  const startStep = krokPoczatkowy(searchParams.get("krok"), szkic, zalogowany);

  const [step, setStep] = useState<Krok>(startStep);
  const [isPending, startTransition] = useTransition();

  // Krok 1: Rejestracja konta
  const [stanRejestracji, akcjaRejestracji, czekaRejestracja] = useActionState(
    zarejestrujFirme,
    STAN_POCZATKOWY,
  );

  /*
   * Wynik ostatniego zapisu w krokach 2-6.
   *
   * Wcześniej była tu stała `STAN_POCZATKOWY`, więc błędy z tych kroków nie
   * miały jak dotrzeć na ekran: akcja odmawiała zapisu, kreator nie przechodził
   * dalej i nie mówił dlaczego. Przycisk po prostu przestawał działać.
   */
  const [stanKroku, setStanKroku] = useState<StanFormularza>(STAN_POCZATKOWY);

  // Step 1: Account
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");

  // Step 2: Type & Category
  const [accountType, setAccountType] = useState<"lokal" | "usluga">(
    szkic?.kategoria && KATEGORIE_USLUGODAWCOW.some((k) => k.slug === szkic.kategoria)
      ? "usluga"
      : "lokal",
  );
  const [category, setCategory] = useState<string>(
    szkic?.kategoria ?? RODZAJE_LOKALI[0]?.slug ?? "",
  );

  // Step 3: Profile Content
  const [displayName, setDisplayName] = useState(szkic?.nazwa ?? "");
  /*
   * Nazwa wybranej miejscowości. Pole pilnuje swojego tekstu samo, ale
   * podsumowanie w ostatnim kroku musi ją pokazać, więc dostajemy ją wywołaniem
   * zwrotnym. Wartość początkowa pochodzi ze szkicu, żeby wznowienie kreatora
   * nie pokazywało „lokalizacja do uzupełnienia” dla zapisanej miejscowości.
   */
  const [town, setTown] = useState(szkic?.miejscowosc ?? "");
  // Cena w bazie jest w groszach, w polu wpisuje się złotówki.
  const [priceFrom, setPriceFrom] = useState(
    szkic?.cenaOd == null ? "" : String(szkic.cenaOd / 100),
  );
  const [capacity, setCapacity] = useState(
    pojemnoscDoPola(szkic?.pojemnoscMin ?? null, szkic?.pojemnoscMax ?? null),
  );
  const [description, setDescription] = useState(szkic?.opis ?? "");
  /*
   * Zdjęcia w stanie kreatora, nie w komponencie wysyłki: podgląd karty
   * w katalogu pokazuje zdjęcie główne i ma się zmieniać razem z galerią.
   */
  const [zdjeciaFirmy, setZdjeciaFirmy] = useState<readonly ZdjecieDoPokazania[]>(zdjecia);
  const glowneZdjecie = zdjeciaFirmy[0]?.adres ?? null;

  /**
   * Atrybuty wiążące pole z komunikatem pod nim.
   *
   * Czytnik ekranu bez `aria-describedby` ogłasza samą nazwę pola, więc
   * człowiek słyszy „Cena od, nieprawidłowe" i nie dowiaduje się, co jest
   * nie tak. Panel zbiorczy nad formularzem tego nie zastąpi: ogłasza się
   * raz, przy wysłaniu, a do pola wraca się później.
   */
  const opisBledu = (pole: string) =>
    maBlad(stanKroku, pole)
      ? { "aria-invalid": true as const, "aria-describedby": idBledu(pole) }
      : {};

  // Step 4: Company verification
  const [nip, setNip] = useState("");
  const [phone, setPhone] = useState("");

  const wybor =
    accountType === "lokal"
      ? pobierzRodzajeLokali().map((r) => ({ slug: r.slug, nazwa: r.nazwa }))
      : pobierzKategorie().map((k) => ({ slug: k.slug, nazwa: k.nazwa }));

  /** Rodzaj firmy wynikający z bieżącego wyboru w kreatorze (działa również przed pierwszym przeładowaniem szkicu). */
  const rodzajFirmy: "venue" | "service" = accountType === "lokal" ? "venue" : "service";

  // W podsumowaniu pokazujemy nazwę kategorii, nie jej slug: „Sala weselna",
  // a nie „sala-weselna".
  const nazwaKategorii = wybor.find((pozycja) => pozycja.slug === category)?.nazwa ?? category;

  const handleSubmitKrok2 = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const formData = new FormData();
      // Slug ze słownika, nie UUID: tabela `categories` ma unikalny `slug`,
      // a przeglądarka nie ma skąd znać identyfikatorów.
      formData.append("kategoria", category);
      formData.append("rodzaj", accountType);
      if (nowa) formData.append("nowa", "1");

      const wynik = await zapiszKrokKategoria(STAN_POCZATKOWY, formData);
      setStanKroku(wynik);
      if (wynik.status === "zapisano") {
        setStep(3);
        router.refresh();
      }
    });
  };

  /**
   * Krok 3 zapisuje dwiema akcjami: opis i lokalizację.
   *
   * Dalej przechodzimy **tylko wtedy, gdy udały się obie**. Wcześniej
   * lokalizacja nie była zapisywana wcale, więc firma zostawała z `city_id`
   * wskazującym przypadkowy wiersz i punktem na zerowym południku, czyli nie
   * pojawiała się w żadnym wyszukiwaniu po okolicy.
   */
  const handleSubmitKrok3 = async (e: React.FormEvent) => {
    e.preventDefault();
    const dane = new FormData(e.currentTarget as HTMLFormElement);

    /*
     * Pojemność sprawdzamy tutaj, bo serwer nie ma jak tego zrobić: jedzie do
     * niego wynik odczytania pola, czyli dwie liczby albo dwa `null`, a nie
     * wpisany tekst. Pole z treścią, z której nie wyszła żadna liczba, dałoby
     * na serwerze to samo co pole puste, czyli „nie podano pojemności".
     *
     * Cena odwrotnie: jedzie tam, co człowiek wpisał, więc rozstrzyga Zod.
     */
    if (pojemnoscNieczytelna(capacity)) {
      setStanKroku({
        status: "bledy",
        bledy: {
          pojemnoscMax: [
            "Nie umiem odczytać pojemności. Wpisz jedną liczbę, na przykład 140, " +
              "albo przedział, na przykład 40-140.",
          ],
        },
        wartosci: {},
      });
      return;
    }

    startTransition(async () => {
      const opisForm = new FormData();
      opisForm.append("nazwa", displayName);
      opisForm.append("opis", description);
      // Sam zapis uprzątnięty („180 zł" to „180"), treść nietknięta. Wycinanie
      // wszystkiego poza cyframi zamieniało „sto osiemdziesiąt" w pusty napis,
      // czyli w „nie podano ceny". Patrz lib/cena.ts.
      opisForm.append("cenaOd", normalizujCene(priceFrom));
      // „40-140” to przedział, „140” to samo maksimum. Patrz lib/pojemnosc.ts.
      const pojemnosc = odczytajPojemnosc(capacity);
      opisForm.append("pojemnoscMin", pojemnosc.min === null ? "" : String(pojemnosc.min));
      opisForm.append("pojemnoscMax", pojemnosc.max === null ? "" : String(pojemnosc.max));

      const wynikOpisu = await zapiszKrokOpis(STAN_POCZATKOWY, opisForm);
      if (wynikOpisu.status !== "zapisano") {
        setStanKroku(wynikOpisu);
        return;
      }

      const lokalizacjaForm = new FormData();
      lokalizacjaForm.append(POLE_CITY_ID, String(dane.get(POLE_CITY_ID) ?? ""));
      lokalizacjaForm.append("innaFirma", String(dane.get("innaFirma") ?? ""));

      const wynikLokalizacji = await zapiszKrokLokalizacja(STAN_POCZATKOWY, lokalizacjaForm);
      setStanKroku(wynikLokalizacji);
      if (wynikLokalizacji.status === "zapisano") setStep(4);
    });
  };

  const handleSubmitKrok4 = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const formData = new FormData();
      formData.append("nip", nip);
      formData.append("telefon", phone);

      const wynik = await zapiszKrokDaneKontaktowe(STAN_POCZATKOWY, formData);
      setStanKroku(wynik);
      if (wynik.status === "zapisano") setStep(5);
    });
  };

  /**
   * Krok 5: szczegóły zależne od rodzaju firmy.
   *
   * Formularz czytamy prosto z DOM-u przez `FormData(e.currentTarget)`,
   * a nie z osobnych stanów jak w krokach wyżej. Pól jest tu dwadzieścia
   * i lista „co w cenie” o zmiennej długości; trzymanie tego w stanach
   * komponentu dołożyłoby dwadzieścia `useState` bez żadnego zysku, bo
   * żadne z tych pól niczym nie steruje.
   */
  const handleSubmitKrok5 = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const wynik =
        rodzajFirmy === "venue"
          ? await zapiszKrokSzczegolowLokalu(STAN_POCZATKOWY, formData)
          : await zapiszKrokSzczegolowUslugodawcy(STAN_POCZATKOWY, formData);

      setStanKroku(wynik);
      if (wynik.status === "zapisano") {
        setStep(6);
        router.refresh();
      }
    });
  };

  const handleSubmitKrok6 = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      /*
       * Akcja sama rozstrzyga, co dalej: z PayU przekierowuje do wyboru planu,
       * bez PayU publikuje z darmowym okresem próbnym. Wraca tutaj wyłącznie
       * wtedy, gdy czegoś brakuje, bo przekierowanie kończy jej działanie.
       */
      const wynik = await wyslijDoZatwierdzenia(STAN_POCZATKOWY, new FormData());
      setStanKroku(wynik);
    });
  };

  // Krok 1 idzie przez useActionState, kolejne przez startTransition.
  const stan = step === 1 ? stanRejestracji : stanKroku;
  const czeka = step === 1 ? czekaRejestracja : isPending;

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <main className="grow px-6 sm:px-12 md:px-[130px] pt-10 pb-16">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link
            href="/dla-firm"
            className="text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
          >
            Dla firm
          </Link>{" "}
          &nbsp;›&nbsp; Rejestracja profilu i kreator
        </p>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="m-0 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
              Dodaj swoją firmę do katalogu Gościnnie
            </h1>
            <p className="m-0 mt-1 text-[16px] text-[#6A5C70]">
              {szkic?.opublikowany
                ? "Zmiany zapisują się po każdym kroku. Profil pozostaje widoczny w katalogu."
                : "Dodanie firmy i prowadzenie profilu jest bezpłatne."}
            </p>
          </div>

          <div className="flex items-center gap-2 text-[14px] font-bold text-[#6A5C70] bg-[#F2E9E2] px-4 py-2 rounded-full border border-[#E2D5CA]">
            Krok {KROKI.indexOf(step) + 1} z {KROKOW}: {NAZWY_KROKOW[KROKI.indexOf(step)]}
          </div>
        </div>

        <div className="grid grid-cols-6 gap-2.5 mb-10">
          {NAZWY_KROKOW.map((nazwa, numer) => {
            const nrKroku = (numer + 1) as Krok;
            const aktywny = KROKI.indexOf(step) >= numer;
            const klikalny =
              nrKroku < step &&
              !(zalogowany && nrKroku === 1) &&
              (nrKroku !== 5 || szkic?.rodzaj != null);
            return (
              <button
                key={nazwa}
                type="button"
                disabled={!klikalny}
                onClick={() => klikalny && setStep(nrKroku)}
                title={`${nrKroku}. ${nazwa}`}
                className={`h-2 rounded-full transition-colors border-0 p-0 ${
                  aktywny ? "bg-[#241C2B]" : "bg-[#E2D5CA]"
                } ${klikalny ? "cursor-pointer hover:bg-[#55485A]" : "cursor-default"}`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 border border-[#E2D5CA] rounded-[20px] bg-white p-7 sm:p-9 shadow-xs">
            {/* KROK 1: Rejestracja konta */}
            {step === 1 && (
              <form action={akcjaRejestracji}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">1. Konto</h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  Adres e-mail i hasło do panelu. Wyślemy kod weryfikacyjny na podany adres.
                </p>

                <div className="mb-6 rounded-[14px] border border-[#E2D5CA] bg-[#F2E9E2] p-5">
                  <p className="m-0 text-[15px] font-semibold text-[#241C2B]">
                    Zakładasz jedno konto dla swojej firmy
                  </p>
                  <p className="m-0 mt-1.5 text-[14px] leading-[1.6] text-[#3E3344]">
                    Działa tak samo dla lokalu stacjonarnego i dla usługodawcy dojeżdżającego do
                    klienta: sali, dworu, restauracji, ale też fotografa, zespołu, cateringu, DJ-a
                    czy florysty.
                  </p>
                </div>

                <div className="space-y-4 text-[14px]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="email" className="block text-[#6A5C70] font-medium mb-1.5">
                        Adres e-mail konta
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                      />
                    </div>
                    <div>
                      <label htmlFor="haslo" className="block text-[#6A5C70] font-medium mb-1.5">
                        Hasło do panelu
                      </label>
                      <input
                        id="haslo"
                        name="haslo"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={MINIMALNA_DLUGOSC_HASLA}
                        autoComplete="new-password"
                        aria-invalid={maBlad(stan, "haslo")}
                        aria-describedby="wymagania-hasla"
                        className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                      />
                      <BladPola stan={stan} pole="haslo" />
                    </div>
                    <div>
                      <label htmlFor="haslo2" className="block text-[#6A5C70] font-medium mb-1.5">
                        Powtórz hasło
                      </label>
                      <input
                        id="haslo2"
                        name="haslo2"
                        type="password"
                        value={password2}
                        onChange={(e) => setPassword2(e.target.value)}
                        required
                        minLength={MINIMALNA_DLUGOSC_HASLA}
                        autoComplete="new-password"
                        aria-invalid={maBlad(stan, "haslo2")}
                        aria-describedby={maBlad(stan, "haslo2") ? idBledu("haslo2") : undefined}
                        className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                      />
                      <BladPola stan={stan} pole="haslo2" />
                    </div>
                  </div>
                  <ListaWymaganHasla id="wymagania-hasla" />
                </div>

                <div className="mt-8 pt-6 border-t border-[#EFE5DD] flex flex-wrap items-center justify-between gap-4">
                  <Link
                    href="/logowanie"
                    className="text-[14px] font-semibold text-[#8A5405] underline hover:text-[#241C2B]"
                  >
                    Masz już konto? Zaloguj się
                  </Link>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-3.5 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {czeka ? "Wysyłam..." : "Dalej →"}
                  </button>
                </div>

                <div className="pt-4">
                  <KomunikatFormularza stan={stan} />
                </div>
              </form>
            )}

            {/* KROK 2: Rodzaj i kategoria */}
            {step === 2 && (
              <form onSubmit={handleSubmitKrok2}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">2. Rodzaj ogłoszenia</h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  Wybierz kategorię, która najlepiej opisuje Twoją działalność.
                </p>

                <div className="space-y-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#241C2B] mb-2">Typ działalności</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountType("lokal");
                          setCategory(RODZAJE_LOKALI[0]?.slug ?? "");
                        }}
                        className={`p-4 border-2 rounded-[12px] text-left transition-colors ${
                          accountType === "lokal"
                            ? "border-[#241C2B] bg-[#F2E9E2]"
                            : "border-[#D9CCC2] bg-white"
                        }`}
                      >
                        <Landmark className="w-5 h-5 mb-2" />
                        <div className="font-semibold text-[14px]">Lokal stacjonarny</div>
                        <div className="text-[12px] text-[#6A5C70]">Sala, dwór, restauracja</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountType("usluga");
                          setCategory(KATEGORIE_USLUGODAWCOW[0]?.slug ?? "");
                        }}
                        className={`p-4 border-2 rounded-[12px] text-left transition-colors ${
                          accountType === "usluga"
                            ? "border-[#241C2B] bg-[#F2E9E2]"
                            : "border-[#D9CCC2] bg-white"
                        }`}
                      >
                        <Headphones className="w-5 h-5 mb-2" />
                        <div className="font-semibold text-[14px]">Usługodawca</div>
                        <div className="text-[12px] text-[#6A5C70]">Fotograf, zespół, catering</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="category"
                      className="block text-[14px] font-medium text-[#241C2B] mb-2"
                    >
                      Kategoria
                    </label>
                    <select
                      id="category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    >
                      {wybor.map((pozycja) => (
                        <option key={pozycja.slug} value={pozycja.slug}>
                          {pozycja.nazwa}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-4">
                  <KomunikatFormularza stan={stanKroku} />
                </div>

                <div className="mt-8 pt-6 border-t border-[#EFE5DD] flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[14px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
                  >
                    ← Wstecz
                  </button>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-3.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {czeka ? "Zapisuję..." : "Dalej →"}
                  </button>
                </div>
              </form>
            )}

            {/* KROK 3: Budowa profilu */}
            {step === 3 && (
              <form onSubmit={handleSubmitKrok3}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">3. Budowa profilu</h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  Te informacje zobaczą klienci w katalogu i wynikach wyszukiwania.
                </p>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="displayName"
                      className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                    >
                      Nazwa firmy widoczna w katalogu
                    </label>
                    <input
                      id="displayName"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={120}
                      placeholder={
                        accountType === "lokal" ? "Dwór Pod Lipami" : "Studio Światłocień"
                      }
                      {...opisBledu("nazwa")}
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    />
                    <BladPola stan={stanKroku} pole="nazwa" />
                  </div>

                  <div>
                    {/*
                     * Miejscowość wybierana z listy, nie wpisywana z palca.
                     *
                     * Zapis wymaga `cities.id`, bo z wiersza miejscowości bierzemy
                     * współrzędne do wyszukiwania po promieniu. Zwykłe pole tekstowe
                     * nie miało czym go wypełnić, więc lokalizacja nie zapisywała się
                     * w ogóle.
                     */}
                    <PoleMiejscowosci
                      nazwaPola="miejscowosc"
                      nazwaPolaId={POLE_CITY_ID}
                      wartoscPoczatkowa={town}
                      idPoczatkowe={szkic?.cityId ?? ""}
                      onWybor={(miejscowosc) => setTown(miejscowosc.nazwa)}
                      klasaEtykiety="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                      klasaPola="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    />
                    <p className="mt-1 text-[12px] text-[#6A5C70]">
                      Zacznij pisać i wybierz miejscowość z listy. Po niej klienci znajdą Cię w
                      wyszukiwaniu po okolicy.
                    </p>
                    {/* Błąd lokalizacji wraca pod kluczem `cityId`: to pole
                        z identyfikatorem, nie widoczne pole z nazwą. */}
                    <BladPola stan={stanKroku} pole="cityId" />
                  </div>

                  <div
                    className={
                      accountType === "lokal" ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-4"
                    }
                  >
                    <div>
                      <label
                        htmlFor="priceFrom"
                        className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                      >
                        Cena od (zł)
                      </label>
                      <input
                        id="priceFrom"
                        type="text"
                        /*
                         * `type="text"` z `inputMode`, nie `type="number"`:
                         * pole liczbowe zmienia wartość przy kółku myszy nad
                         * nim i w części przeglądarek milcząco odrzuca wpis
                         * z przecinkiem, a ludzie piszą „180,50".
                         */
                        inputMode="decimal"
                        value={priceFrom}
                        onChange={(e) => setPriceFrom(e.target.value)}
                        placeholder={accountType === "lokal" ? "180" : "2500"}
                        {...opisBledu("cenaOd")}
                        className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                      />
                      <p className="mt-1 text-[12px] text-[#6A5C70]">Sama kwota, bez „zł”.</p>
                      <BladPola stan={stanKroku} pole="cenaOd" />
                    </div>
                    {accountType === "lokal" ? (
                      <div>
                        <label
                          htmlFor="capacity"
                          className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                        >
                          Pojemność (osób)
                        </label>
                        <input
                          id="capacity"
                          type="text"
                          inputMode="numeric"
                          value={capacity}
                          onChange={(e) => setCapacity(e.target.value)}
                          placeholder="140 albo 40-140"
                          {...opisBledu("pojemnoscMax")}
                          className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                        />
                        <p className="mt-1 text-[12px] text-[#6A5C70]">
                          Jedna liczba to maksimum, przedział to „od-do”.
                        </p>
                        {/* Dwa pola serwera, jedno pole na ekranie: przedział
                            wpisuje się jednym polem, więc komunikat o minimum
                            też musi tu trafić. */}
                        <BladPola stan={stanKroku} pole="pojemnoscMax" />
                        <BladPola stan={stanKroku} pole="pojemnoscMin" />
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-3">
                    <PytaniaPomocnicze
                      tytul="Pytania pomocnicze do opisu (opcjonalnie)"
                      opis="Kliknij wybrane cechy, aby szybko dopisać je do opisu profilu."
                      pytania={accountType === "lokal" ? PYTANIA_LOKAL : PYTANIA_USLUGA}
                      onDopisz={(linia) =>
                        setDescription((prev) =>
                          prev.trim() ? `${prev.trim()}\n• ${linia}` : `• ${linia}`,
                        )
                      }
                    />
                    <label
                      htmlFor="description"
                      className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                    >
                      Opis działalności
                    </label>
                    <textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                      minLength={20}
                      maxLength={2000}
                      rows={6}
                      placeholder="Opisz swoją ofertę, unikalne cechy obiektu, doświadczenie..."
                      {...opisBledu("opis")}
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    />
                    <p className="mt-1 text-[12px] text-[#6A5C70]">
                      Co najmniej 20 znaków, maksymalnie 2000. Masz {description.trim().length}.
                    </p>
                    <BladPola stan={stanKroku} pole="opis" />
                  </div>

                  {/*
                   * Zdjęcia zapisują się same, od razu po wybraniu pliku, a nie
                   * przyciskiem „Dalej". Dlatego stoją na końcu kroku, za polami,
                   * które przycisk zapisuje: żeby nie wyglądało, że jedno pole
                   * z tej samej sekcji działa inaczej niż pozostałe.
                   */}
                  <WysylkaZdjec zdjecia={zdjeciaFirmy} onZmiana={setZdjeciaFirmy} />
                </div>

                <div className="pt-4">
                  <KomunikatFormularza stan={stanKroku} />
                  {/* Jedyna informacja w tym kroku: taki profil już czeka w katalogu. */}
                  {stanKroku.status === "informacja" ? (
                    <label className="mt-3 flex items-center gap-2.5 text-[14px] text-[#3E3344]">
                      <input type="checkbox" name="innaFirma" value="1" className="w-4 h-4" />
                      To inna firma, zakładam nowy profil
                    </label>
                  ) : null}
                </div>

                <div className="mt-8 pt-6 border-t border-[#EFE5DD] flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[14px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
                  >
                    ← Wstecz
                  </button>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-3.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {czeka ? "Zapisuję..." : "Dalej →"}
                  </button>
                </div>
              </form>
            )}

            {/* KROK 4: Dane firmy */}
            {step === 4 && (
              <form onSubmit={handleSubmitKrok4}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">4. Dane firmy</h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  Weryfikacja firmy. NIP i telefon nie pojawiają się na profilu. Służą do
                  sprawdzenia, że firma istnieje, i do kontaktu z Tobą w sprawie konta.
                </p>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="nip"
                      className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                    >
                      NIP
                    </label>
                    <input
                      id="nip"
                      type="text"
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      required
                      inputMode="numeric"
                      autoComplete="off"
                      pattern="[0-9\s\-]{10,14}"
                      placeholder="123-456-78-90"
                      {...opisBledu("nip")}
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    />
                    <p className="mt-1 text-[12px] text-[#6A5C70]">
                      Dziesięć cyfr. Kreski i odstępy możesz wpisać, usuniemy je sami.
                    </p>
                    <BladPola stan={stanKroku} pole="nip" />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className="block text-[14px] font-medium text-[#241C2B] mb-1.5"
                    >
                      Telefon kontaktowy
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      inputMode="tel"
                      autoComplete="tel"
                      pattern="[\+]?[0-9\s\-]{9,15}"
                      placeholder="+48 123 456 789"
                      {...opisBledu("telefon")}
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] outline-none focus:border-[#241C2B]"
                    />
                    <p className="mt-1 text-[12px] text-[#6A5C70]">
                      Dziewięć cyfr. Numer kierunkowy +48 jest niepotrzebny, ale nie przeszkadza.
                    </p>
                    <BladPola stan={stanKroku} pole="telefon" />
                  </div>
                </div>

                <div className="pt-4">
                  <KomunikatFormularza stan={stanKroku} />
                </div>

                <div className="mt-8 pt-6 border-t border-[#EFE5DD] flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-[14px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
                  >
                    ← Wstecz
                  </button>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-3.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {czeka ? "Zapisuję..." : "Dalej →"}
                  </button>
                </div>
              </form>
            )}

            {step === 5 && (
              <form onSubmit={handleSubmitKrok5}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">
                  5. {rodzajFirmy === "venue" ? "O lokalu" : "O usłudze"}
                </h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  {rodzajFirmy === "venue"
                    ? "Odpowiedzi, o które klienci dopytują telefonicznie. Każda z nich to jedna rozmowa mniej."
                    : "To, o co klienci pytają zaraz po cenie. Każda odpowiedź to jedna rozmowa mniej."}
                </p>

                <KrokSzczegolow
                  rodzaj={rodzajFirmy}
                  stan={stanKroku}
                  wartosci={wartosciSzczegolow}
                  wCenie={wCenie}
                  braki={
                    Object.keys(wartosciSzczegolow).length > 0 || wCenie.length > 0
                      ? (szkic?.brakiSzczegolow ?? [])
                      : []
                  }
                />

                <div className="flex justify-between mt-8">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="text-[15px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer"
                  >
                    ← Wstecz
                  </button>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 transition-colors border-0 rounded-[12px] px-7 py-3.5 cursor-pointer"
                  >
                    {czeka ? "Zapisuję..." : "Dalej →"}
                  </button>
                </div>
              </form>
            )}

            {/* KROK 6: Publikacja */}
            {step === 6 && (
              <form onSubmit={handleSubmitKrok6}>
                <h2 className="font-fraunces text-[24px] font-medium mb-2">6. Publikacja</h2>
                <p className="text-[14px] text-[#6A5C70] mb-6">
                  Potwierdź dane i opublikuj profil w katalogu.
                </p>

                <div className="space-y-4 mb-6">
                  <div className="p-4 border border-[#E2D5CA] rounded-[12px] bg-[#FAF6F2]">
                    <div className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-[#5E7360] mt-0.5" />
                      <div className="flex-1">
                        <p className="m-0 font-semibold text-[15px]">{displayName}</p>
                        <p className="m-0 text-[13px] text-[#6A5C70] mt-0.5">
                          {nazwaKategorii} • {town || "lokalizacja do uzupełnienia"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 border border-[#E2D5CA] rounded-[12px] bg-[#FAF6F2]">
                    <div className="flex items-start gap-3">
                      <Sparkles className="w-5 h-5 text-[#5E7360] mt-0.5" />
                      <div className="flex-1">
                        <p className="m-0 font-semibold text-[15px]">
                          {szkic?.opublikowany ? "Profil jest opublikowany" : "Bez opłat"}
                        </p>
                        <p className="m-0 text-[13px] text-[#6A5C70] mt-0.5">
                          {szkic?.opublikowany
                            ? "Zapisane zmiany od razu widać w katalogu."
                            : "Na starcie Gościnnie nie pobiera od firm żadnych opłat."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 border border-[#E2D5CA] rounded-[14px] bg-[#F2E9E2]">
                  <p className="m-0 text-[13px] text-[#241C2B] leading-[1.6]">
                    {szkic?.opublikowany
                      ? "Poprawki możesz wprowadzać w każdej chwili z panelu firmy."
                      : "Po kliknięciu „Opublikuj profil” firma pojawi się w katalogu. Poprawki wprowadzisz w każdej chwili z panelu firmy."}
                  </p>
                </div>

                <div className="pt-4">
                  <KomunikatFormularza stan={stanKroku} />
                </div>

                <div className="mt-8 pt-6 border-t border-[#EFE5DD] flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="text-[14px] font-semibold text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
                  >
                    ← Wstecz
                  </button>
                  <button
                    type="submit"
                    disabled={czeka}
                    className="text-[15px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] transition-colors border-0 rounded-[12px] px-8 py-3.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {czeka
                      ? "Zapisuję..."
                      : szkic?.opublikowany
                        ? "Zapisz zmiany"
                        : "Opublikuj profil"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Podgląd na żywo */}
          <aside className="lg:col-span-4 sticky top-6">
            <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-6 shadow-xs">
              <div className="text-[12px] font-bold text-[#6A5C70] uppercase tracking-wider mb-2">
                Podgląd karty w katalogu
              </div>

              <div className="border border-[#E2D5CA] rounded-[16px] overflow-hidden bg-[#FAF6F2]">
                <div className="relative h-32">
                  <ZdjecieFirmy
                    adres={glowneZdjecie}
                    nazwaFirmy={displayName || "Twój obiekt"}
                    className="w-full h-32"
                  />
                  <span className="absolute bottom-3 left-3 text-[11px] font-semibold bg-white/90 px-2 py-0.5 rounded">
                    {/* Bez zdjęcia podgląd mówi, czego brakuje, a nie „zdjęcie
                        główne" nad pustym prostokątem. To był napis obiecujący
                        coś, czego w karcie nie będzie. */}
                    {glowneZdjecie ? "Zdjęcie główne" : "Tu stanie Twoje zdjęcie"}
                  </span>
                </div>
                <div className="p-4 bg-white">
                  <div className="font-fraunces font-medium text-[18px] text-[#241C2B] mb-0.5">
                    {displayName || "Nazwa Twojego obiektu"}
                  </div>
                  <div className="text-[12px] text-[#6A5C70] mb-2">{town || "Miejscowość"}</div>
                  <div className="flex justify-between items-baseline border-t border-[#EFE5DD] pt-2 text-[13px]">
                    <span className="text-[#6A5C70]">Cena od:</span>
                    <strong className="text-[#241C2B]">
                      {/^\d+([.,]\d+)?$/.test(priceFrom.trim())
                        ? `${priceFrom.trim()} zł`
                        : priceFrom || "-"}
                    </strong>
                  </div>
                  {accountType === "lokal" ? (
                    <div className="text-[12px] text-[#5E7360] mt-1 font-medium">
                      {capacity ? `${capacity} osób` : "Pojemność"}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 text-[12px] text-[#6A5C70] leading-[1.5]">
                <Lock aria-hidden="true" size={13} className="inline mr-1" /> NIP i telefon nie są
                pokazywane na profilu. Klienci widzą to, co jest w podglądzie powyżej.
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
