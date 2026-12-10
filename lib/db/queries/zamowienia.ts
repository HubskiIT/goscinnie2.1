/**
 * Zamówienia abonamentu: zapis tego, co przyszło z formularza na /cennik.
 *
 * Cały SQL dotyczący zamówień mieszka tutaj, zgodnie z zasadą 3 z CLAUDE.md.
 *
 * KAŻDA FUNKCJA PRZYJMUJE WIDZA JAKO PIERWSZY ARGUMENT i odmawia, zanim
 * dotknie pozostałych. Konwencji pilnuje tests/konwencja-zapytan.test.ts.
 *
 * DLACZEGO ŻADEN ZNANY WIDZ NIE JEST TU ODRZUCANY, i dlaczego to nie jest
 * brak kontroli uprawnień. Formularz cennika jest publiczny z założenia:
 * firma, która pierwszy raz trafia na stronę, ma móc powiedzieć „chcę
 * kupić”, zanim założy konto. Gdyby anonim nie mógł tu pisać, jedyna droga
 * do zamówienia abonamentu prowadziłaby przez rejestrację, czyli przez
 * barierę postawioną przed sprzedażą, a nie za nią.
 *
 * To jest decyzja, nie przeoczenie, i dlatego widz przechodzi przez bramę
 * `upewnijSieZeGalazUprawnienIstnieje`: gałąź dopisana kiedyś do typu `Widz`
 * wywali się tutaj i ktoś będzie musiał świadomie rozstrzygnąć, czy ten nowy
 * rodzaj widza ma prawo zamawiać. Domyślna odmowa od pierwszej linii, także
 * w funkcji, która nikomu znanemu nie odmawia.
 *
 * CZEGO TU NIE MA: odczytu. Panel z listą zamówień jest osobnym zadaniem
 * i przyjdzie z własnym zapytaniem, które odmówi każdemu poza moderatorem.
 * Dopisanie go teraz dałoby eksport, którego nic nie woła, i regułę
 * uprawnień bez testu, bo nie byłoby ekranu, na którym dałoby się ją złamać.
 */
import type { Okres, Plan } from "@/content/cennik";
import type { KlasaCenowa } from "@/content/kategorie";
import { db } from "@/lib/db";
import { subscriptionOrders } from "@/lib/db/schema/zamowienia";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";

/**
 * Zamówienie do zapisania.
 *
 * `amountNetGrosze` przychodzi z wyliczenia po stronie wołającego, a nie
 * z formularza, i to jest celowe: kwota wysłana przez przeglądarkę jest
 * kwotą, którą przeglądarka mogła zmienić. Źródłem prawdy jest `cena()`
 * z `content/cennik.ts`, liczona na serwerze z klasy, planu i okresu.
 */
export type NoweZamowienie = {
  klasa: KlasaCenowa;
  plan: Plan;
  okres: Okres;
  amountNetGrosze: number;
  nazwa: string;
  nip: string;
  ulica: string;
  kodMiasto: string;
  email: string;
  /** Firma, gdy zamawiała zalogowana. Zwykle `null`. */
  companyId?: string | null;
};

/**
 * Zapisuje zamówienie abonamentu i zwraca jego identyfikator.
 *
 * Identyfikator wraca, bo trafia do maila: list z numerem zamówienia da się
 * przypisać do wiersza w bazie, a list bez numeru trzeba dopasowywać po
 * nazwie firmy i godzinie.
 *
 * Bez `onConflictDoNothing` i bez odsiewania powtórzeń: dwa identyczne
 * zamówienia od tej samej firmy w odstępie minuty to zwykle jedna firma,
 * która kliknęła dwa razy, ale czasem dwa różne obiekty tego samego
 * właściciela. Rozstrzyganie tego w bazie znaczyłoby gubienie drugiego
 * przypadku po cichu, a to jest zgubiony lead. Dubel w skrzynce kosztuje
 * sekundę przy obsłudze i jest widoczny; zgubiony lead nie jest.
 */
export async function zapiszZamowienieAbonamentu(
  widz: Widz,
  dane: NoweZamowienie,
): Promise<string> {
  // Domyślna odmowa w pierwszej linii, przed czymkolwiek innym.
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszZamowienieAbonamentu");

  const [wiersz] = await db
    .insert(subscriptionOrders)
    .values({
      klasa: dane.klasa,
      plan: dane.plan,
      okres: dane.okres,
      amountNetGrosze: dane.amountNetGrosze,
      nazwa: dane.nazwa,
      nip: dane.nip,
      ulica: dane.ulica,
      kodMiasto: dane.kodMiasto,
      email: dane.email,
      companyId: dane.companyId ?? null,
    })
    .returning({ id: subscriptionOrders.id });

  if (!wiersz) throw new Error("Zamówienie abonamentu nie zostało zapisane.");
  return wiersz.id;
}
