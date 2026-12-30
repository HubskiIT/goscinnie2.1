/**
 * Stałe opisujące sam serwis. Jedno miejsce, bo te teksty pojawiają się
 * na każdej stronie i w metadanych, a rozjechane brzmią jak dwa różne serwisy.
 */

export const NAZWA = "Gościnnie";

/**
 * Zdanie, które ma odpowiedzieć komuś, kto trafił tu z linku w SMS-ie
 * i nie wie, czyja to strona.
 *
 * Celowo NIE obiecuje ruchu ani zapytań od klientów. Dziś nie mamy ani jednego
 * zlecenia od prawdziwego klienta, a zdanie obiecujące ruch, którego nie ma,
 * wraca jako pretensja przy pierwszej rozmowie. Słabsza obietnica, ale taka,
 * której dotrzymamy.
 *
 * Drugie zdanie tłumaczy przy okazji, dlaczego profil bywa pusty: katalog
 * dopiero powstaje, a nie jest zaniedbany. Do grudnia 2026 mówiło o okolicy
 * Wrocławia i zniechęcało lokale z innych miast, które już w nim były.
 */
export const CZYM_JESTESMY =
  "Katalog lokali i usługodawców na wesela, komunie, chrzciny i imprezy firmowe. " +
  "Obejmuje całą Polskę i wciąż go budujemy.";

/**
 * Wersja na wąski ekran, jedna linia.
 *
 * Na telefonie pełne zdanie zajmuje trzy linie i spycha nazwę firmy poniżej
 * zagięcia. Właściciel sali, który otworzył link z SMS-a, widziałby wtedy
 * najpierw reklamę obcego serwisu, a dopiero po przewinięciu własny szyld.
 * To jest dokładne odwrócenie tego, po co ta strona istnieje.
 *
 * Krótsza wersja nie obiecuje więcej niż pełna, tylko mówi mniej.
 */
export const CZYM_JESTESMY_KROTKO = "Katalog lokali i usługodawców na każdą okazję";

/**
 * Adres kontaktowy w stopce.
 *
 * JEDNA STAŁA, JEDNA LINIA DO PODMIANY. Tak ma zostać.
 *
 * Ten adres ma **naprawdę odbierać pocztę**. Adres firmowy, który milczy,
 * szkodzi bardziej niż brak adresu: wygląda poważnie, więc odbiorca uznaje,
 * że firma go ignoruje, a nie że dopiero zaczyna.
 *
 * Stan na 12 października 2026: domena `goscinnie.pl` kupiona w OVH, adres
 * wybrany przez właściciela. **Skrzynka musi zostać założona w panelu OVH** —
 * dopóki jej nie ma, poczta na ten adres odbija się nadawcy. Lista pozostałych
 * rzeczy do zmiany przy podpięciu domeny: docs/decyzje/008.
 */
export const KONTAKT_EMAIL = "kontakt@goscinnie.pl";

/**
 * Płatności. Na starcie serwis jest w całości darmowy dla firm.
 *
 * Przy `false`:
 * 1. Cennik, wybór planu i ekrany płatności nie są nigdzie podlinkowane,
 *    a ich adresy kończą się stroną 404 albo powrotem do panelu.
 * 2. Publikacja profilu daje dostęp do `DARMOWY_DOSTEP_DO`, bez pytania o plan.
 *
 * Weryfikacja zostaje włączona niezależnie od tego przełącznika: potwierdzenie
 * adresu e-mail kodem i NIP z telefonem w kreatorze.
 *
 * Przełącznik jest stałą w kodzie, a nie zmienną środowiskową, celowo.
 * Włączenie płatności zmienia to, co firmy widzą i za co płacą, więc ma przejść
 * przez commit i przegląd, a nie przez kliknięcie w panelu hostingu.
 */
export const PLATNOSCI_WLACZONE = false;

/**
 * Do kiedy sięga darmowy dostęp nadawany przy publikacji, gdy płatności są
 * wyłączone.
 *
 * To nie jest obietnica dla firm ani data zakończenia darmowego okresu. To
 * górna granica zapisana w abonamencie, bo kolumna `expires_at` nie przyjmuje
 * pustej wartości. Przed włączeniem płatności trzeba świadomie zdecydować, do
 * kiedy firmy z darmowego okresu zachowują dostęp, i ustawić to migracją
 * danych dla wszystkich abonamentów z tego okresu naraz.
 */
export const DARMOWY_DOSTEP_DO = new Date("2027-12-31T23:59:59+01:00");

/**
 * Najkrótszy odstęp między zaproszeniami do przejęcia profilu, w dniach.
 *
 * Trzy tygodnie, bo tyle trwa cykl odpowiedzi w tej branży: właściciel sali
 * czyta pocztę między weselami, a nie codziennie. Krótszy odstęp nie daje
 * szansy na odpowiedź i zamienia przypomnienie w ponaglanie.
 */
export const ODSTEP_ZAPROSZEN_DNI = 21;

/**
 * Ile razy w sumie piszemy do jednej firmy w sprawie przejęcia profilu.
 *
 * Trzy: pierwszy list i dwa przypomnienia. Po trzecim milczenie jest
 * odpowiedzią i dalsze pisanie jest już nagabywaniem, nie informowaniem.
 *
 * Górna granica stoi w kodzie, a nie w głowie wysyłającego, bo wysyłka idzie
 * ręcznie z panelu. Człowiek liczący do trzech przy dwustu sześćdziesięciu
 * wierszach pomyli się przy pierwszej przerwie na kawę.
 */
export const MAKS_ZAPROSZEN_NA_FIRME = 3;

/** Z ilu ostatnich dni liczymy ruch pokazywany w panelu zaproszeń i w mailu. */
export const OKRES_STATYSTYK_DNI = 30;

/**
 * Od ilu odsłonięć kontaktu chwalimy się wynikiem w zaproszeniu.
 *
 * Poniżej progu mail o liczbach milczy: „w tym miesiącu 2 osoby” zniechęca
 * bardziej niż brak zdania. Panel pokazuje prawdziwą liczbę zawsze.
 */
export const PROG_DOBREGO_WYNIKU = 5;
