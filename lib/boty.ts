/**
 * Rozpoznanie robota po nagłówku User-Agent.
 *
 * PO CO TO ISTNIEJE. Licznik przejść (`przejscia`) ma być podstawą zdania
 * „w grudniu z Państwa profilu otwarto kontakt 7 razy”. Zdanie oparte na
 * ruchu crawlerów jest nieprawdziwe i pierwszy lokal, który zajrzy do
 * własnych statystyk, nigdy nam tego nie zapomni. Od 10 do 15 grudnia 2026
 * licznik zebrał 1799 przejść, a 12 grudnia „kliknięto” kontakt do 244 firm
 * z 268. Ludzie się tak nie zachowują, roboty indeksujące dokładnie tak.
 *
 * TO JEST SITO, NIE MUR, i tak ma być traktowane. Łapie roboty, które się
 * przedstawiają, czyli całą masę, która realnie zaśmieca licznik: Googlebota,
 * bingbota, Ahrefsa, Semrusha, roboty modeli językowych i skanery. Nie łapie
 * i nie ma łapać przeglądarki sterowanej skryptem, która podaje się za
 * człowieka. Przed taką bronimy się tym, czego ona i tak nie obchodzi:
 * licznik nie ma żadnej wartości pieniężnej, więc nikomu nie opłaca się
 * go podbijać.
 *
 * Razem z tym sitem działają dwie inne bariery, każda osobno sprawdzalna:
 * `Disallow: /wyjscie/` w `app/robots.ts` i `rel="nofollow"` przy odnośnikach
 * kontaktowych na profilu. Pierwsza mówi robotowi, żeby tam nie wchodził,
 * druga nie pokazuje mu drogi, trzecia nie liczy go, gdy mimo wszystko wejdzie.
 */

/**
 * Fragmenty nazw, po których poznajemy robota. Pisane małymi literami,
 * porównywane do `User-Agent` zamienionego na małe litery.
 *
 * Lista celowo nie zawiera samego słowa „mozilla”, bo podaje się nim
 * praktycznie każdy, roboty i przeglądarki tak samo.
 */
const NAZWY_ROBOTOW: readonly string[] = [
  "bot",
  "crawler",
  "crawling",
  "spider",
  "slurp",
  "archiver",
  "facebookexternalhit",
  "feedfetcher",
  "headlesschrome",
  "ia_archiver",
  "mediapartners",
  "preview",
  "python-requests",
  "scrapy",
  "wget",
  "curl",
  "go-http-client",
  "java/",
  "okhttp",
  "libwww-perl",
  "phantomjs",
  "monitoring",
  "uptime",
  "pingdom",
  "lighthouse",
  "pagespeed",
  "chrome-privacy-preserving-prefetch-proxy",
];

/**
 * Czy to żądanie od robota, a nie od człowieka.
 *
 * Pusty albo brakujący `User-Agent` też liczymy jako robota. Przeglądarki
 * zawsze się przedstawiają, a narzędzia skryptowe często nie, więc kierunek
 * pomyłki jest tu właściwy: wolimy nie policzyć przejścia niż policzyć
 * nieistniejącego człowieka.
 */
export function czyRobot(userAgent: string | null | undefined): boolean {
  const ua = userAgent?.trim().toLowerCase() ?? "";
  if (ua === "") return true;
  return NAZWY_ROBOTOW.some((nazwa) => ua.includes(nazwa));
}

/**
 * Czy przeglądarka pobiera stronę z góry, bez udziału człowieka.
 *
 * Next podaje `Next-Router-Prefetch`, przeglądarki `Purpose: prefetch`
 * albo `Sec-Purpose: prefetch`. Takie żądanie nie jest kliknięciem i nie
 * ma prawa podbić licznika, choć przychodzi z prawdziwej przeglądarki.
 */
export function czyPobranieZGory(naglowki: Headers): boolean {
  if (naglowki.get("next-router-prefetch") !== null) return true;
  const cel = `${naglowki.get("purpose") ?? ""} ${naglowki.get("sec-purpose") ?? ""}`.toLowerCase();
  return cel.includes("prefetch") || cel.includes("prerender");
}
