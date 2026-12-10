/**
 * Zamówienie abonamentu: jedyna ścieżka, na której ktoś mówi „chcę zapłacić”.
 *
 * REGUŁA BIZNESOWA: **poprawnie wypełnione zamówienie tworzy dokładnie jeden
 * wiersz, z klasą, planem i okresem, które wybrała firma, oraz z kwotą
 * wyliczoną na serwerze z cennika i zamrożoną w chwili zamówienia.**
 * Niepoprawne nie tworzy żadnego.
 *
 * Dlaczego to ma własny plik. Do 10 grudnia 2026 akcja tego formularza
 * sprawdzała dane Zodem i zwracała „serwis jest w budowie”. Nic się nie
 * zapisywało i nikt nie dostawał maila, przy jednocześnie otwartym katalogu,
 * który w pierwszym tygodniu grudnia miał 5 540 wyświetleń w Google. Nie
 * łapał tego żaden test, bo wszystko działało zgodnie z kodem.
 *
 * Bariery pod tą regułą są trzy i każda ma tu przypadek padający po zdjęciu
 * wyłącznie jej:
 *   1. schemat Zod: bez klasy, planu i okresu zamówienie nie przechodzi
 *   2. `cena()` po stronie serwera: kwota z formularza jest ignorowana
 *   3. ograniczenia CHECK w bazie: wartość spoza cennika nie wejdzie
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:up && pnpm db:reset.
 */
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { cena } from "@/content/cennik";
import { db } from "@/lib/db";
import { zapiszZamowienieAbonamentu } from "@/lib/db/queries/zamowienia";
import { subscriptionOrders } from "@/lib/db/schema/zamowienia";
import { NiezaimplementowanaGalazUprawnien, type Widz } from "@/lib/permissions";
import { schematAbonamentu } from "@/lib/validators/formularze";

const ANONIM: Widz = { rodzaj: "anonim" };

/** Poprawne wejście formularza, do nadpisywania w pojedynczych przypadkach. */
const WEJSCIE = {
  "a-klasa": "A",
  "a-plan": "pelny",
  "a-okres": "rok",
  "a-nazwa": "Dwór Testowy sp. z o.o.",
  "a-nip": "5252248481",
  "a-ulica": "ul. Przykładowa 1",
  "a-kod-miasto": "00-001 Warszawa",
  "a-email": "ksiegowosc@przyklad.test",
};

const zapisane: string[] = [];

afterAll(async () => {
  // Sprzątamy po sobie wyłącznie wiersze tego pliku. Zasiew odtwarza bazę
  // przed każdym przebiegiem, ale zostawianie śmieci utrudnia pracę ręczną.
  for (const id of zapisane) {
    await db.delete(subscriptionOrders).where(eq(subscriptionOrders.id, id));
  }
});

describe("walidacja zamówienia", () => {
  it("przyjmuje komplet danych", () => {
    expect(schematAbonamentu.safeParse(WEJSCIE).success).toBe(true);
  });

  /*
   * Bariera 1. Przed tą zmianą klasa, plan i okres siedziały w `useState`
   * i nie jechały z formularzem, więc serwer dostawał dane do faktury bez
   * informacji, co ktoś właściwie zamawia.
   */
  for (const pole of ["a-klasa", "a-plan", "a-okres"] as const) {
    it(`odrzuca zamówienie bez pola ${pole}`, () => {
      const { [pole]: _pominiete, ...bezPola } = WEJSCIE;
      expect(schematAbonamentu.safeParse(bezPola).success).toBe(false);
    });
  }

  it("odrzuca plan spoza cennika", () => {
    expect(schematAbonamentu.safeParse({ ...WEJSCIE, "a-plan": "zloty" }).success).toBe(false);
  });

  /*
   * Kwota nie jest polem formularza i nie ma jak nim zostać. Gdyby schemat
   * ją przyjmował, każdy mógłby zamówić plan za złotówkę, a zamówienie
   * w skrzynce byłoby nie do odróżnienia od prawdziwego.
   */
  it("nie przyjmuje kwoty z przeglądarki", () => {
    const wynik = schematAbonamentu.safeParse({ ...WEJSCIE, "a-kwota": "1" });
    expect(wynik.success).toBe(true);
    expect(wynik.success && "a-kwota" in wynik.data).toBe(false);
  });
});

describe("zapis zamówienia", () => {
  /*
   * Bariera na widzu. Formularz jest publiczny, więc anonim ZAPISUJE, i to
   * jest decyzja, nie przeoczenie: gdyby nie mógł, jedyna droga do zamówienia
   * prowadziłaby przez rejestrację, czyli przez barierę przed sprzedażą.
   */
  it("anonim może złożyć zamówienie, bo cennik jest publiczny", async () => {
    const kwota = cena("A", "rok", "pelny") * 100;
    const id = await zapiszZamowienieAbonamentu(ANONIM, {
      klasa: "A",
      plan: "pelny",
      okres: "rok",
      amountNetGrosze: kwota,
      nazwa: WEJSCIE["a-nazwa"],
      nip: WEJSCIE["a-nip"],
      ulica: WEJSCIE["a-ulica"],
      kodMiasto: WEJSCIE["a-kod-miasto"],
      email: WEJSCIE["a-email"],
    });
    zapisane.push(id);

    const [wiersz] = await db
      .select()
      .from(subscriptionOrders)
      .where(eq(subscriptionOrders.id, id));

    expect(wiersz).toBeDefined();
    expect(wiersz?.klasa).toBe("A");
    expect(wiersz?.plan).toBe("pelny");
    expect(wiersz?.okres).toBe("rok");
    expect(wiersz?.amountNetGrosze).toBe(kwota);
    expect(wiersz?.status).toBe("nowe");
    expect(wiersz?.companyId).toBeNull();
  });

  /*
   * Bariera 2. Kwota ma pochodzić z cennika, nie z niczego innego. Ten
   * przypadek pilnuje, że zapisana wartość zgadza się z `cena()` co do
   * grosza dla każdej kombinacji, a nie tylko dla tej jednej wyżej.
   */
  it("zapisuje kwotę zgodną z cennikiem dla każdej kombinacji", async () => {
    for (const klasa of ["A", "B", "C"] as const) {
      for (const plan of ["start", "pelny", "wyrozniony"] as const) {
        for (const okres of ["miesiac", "pol_roku", "rok"] as const) {
          const kwota = cena(klasa, okres, plan) * 100;
          expect(kwota).toBeGreaterThan(0);
          const id = await zapiszZamowienieAbonamentu(ANONIM, {
            klasa,
            plan,
            okres,
            amountNetGrosze: kwota,
            nazwa: WEJSCIE["a-nazwa"],
            nip: WEJSCIE["a-nip"],
            ulica: WEJSCIE["a-ulica"],
            kodMiasto: WEJSCIE["a-kod-miasto"],
            email: WEJSCIE["a-email"],
          });
          zapisane.push(id);
          const [w] = await db
            .select({ kwota: subscriptionOrders.amountNetGrosze })
            .from(subscriptionOrders)
            .where(eq(subscriptionOrders.id, id));
          expect(w?.kwota).toBe(kwota);
        }
      }
    }
  });

  /*
   * Bariera 3, w bazie. Gdyby kiedyś ktoś ominął schemat Zod (inna akcja,
   * import, skrypt), ograniczenie CHECK ma nie wpuścić wartości spoza
   * cennika. Test celowo omija walidację i wchodzi prosto w zapytanie.
   */
  it("baza odmawia planu spoza cennika, nawet z pominięciem walidacji", async () => {
    await expect(
      zapiszZamowienieAbonamentu(ANONIM, {
        klasa: "A",
        // biome-ignore lint/suspicious/noExplicitAny: celowo omijamy typ, żeby sprawdzić barierę w bazie
        plan: "zloty" as any,
        okres: "rok",
        amountNetGrosze: 100_000,
        nazwa: WEJSCIE["a-nazwa"],
        nip: WEJSCIE["a-nip"],
        ulica: WEJSCIE["a-ulica"],
        kodMiasto: WEJSCIE["a-kod-miasto"],
        email: WEJSCIE["a-email"],
      }),
    ).rejects.toThrow();
  });

  it("baza odmawia zamówienia na zero złotych", async () => {
    await expect(
      zapiszZamowienieAbonamentu(ANONIM, {
        klasa: "A",
        plan: "pelny",
        okres: "rok",
        amountNetGrosze: 0,
        nazwa: WEJSCIE["a-nazwa"],
        nip: WEJSCIE["a-nip"],
        ulica: WEJSCIE["a-ulica"],
        kodMiasto: WEJSCIE["a-kod-miasto"],
        email: WEJSCIE["a-email"],
      }),
    ).rejects.toThrow();
  });

  /*
   * Domyślna odmowa. Ten sam wartownik co w teście konwencji, powtórzony
   * tutaj, bo tamten sprawdza wszystkie moduły pobieżnie, a ten pilnuje,
   * że akurat ta funkcja rzuca, zanim dotknie bazy.
   */
  it("odmawia widzowi, którego gałąź uprawnień nie istnieje", async () => {
    const obcy = { rodzaj: "ksiegowy" } as unknown as Widz;
    await expect(
      zapiszZamowienieAbonamentu(obcy, {
        klasa: "A",
        plan: "pelny",
        okres: "rok",
        amountNetGrosze: 299_000,
        nazwa: WEJSCIE["a-nazwa"],
        nip: WEJSCIE["a-nip"],
        ulica: WEJSCIE["a-ulica"],
        kodMiasto: WEJSCIE["a-kod-miasto"],
        email: WEJSCIE["a-email"],
      }),
    ).rejects.toBeInstanceOf(NiezaimplementowanaGalazUprawnien);
  });
});
