"use client";

/**
 * Powiększanie zdjęć: kliknięte zdjęcie otwiera się na cały ekran.
 *
 * Dwa kawałki, bo zdjęcia jednej galerii bywają rozrzucone po ekranie.
 * Na profilu firmy zdjęcie główne stoi nad opisem, a reszta pod nim, ale
 * w podglądzie to jedna seria: strzałka z głównego prowadzi do drugiego.
 *
 *   <PodgladZdjec zdjecia={…}>   trzyma serię i rysuje okno podglądu
 *   <ZdjecieDoPowiekszenia indeks={n}>   zamienia zdjęcie w przycisk
 *
 * DLACZEGO `<dialog>`, A NIE WŁASNA NAKŁADKA. Przeglądarka sama zamyka go
 * klawiszem Esc, trzyma fokus w środku i oddaje go po zamknięciu na
 * kliknięte zdjęcie. Własna nakładka musiałaby to wszystko odtwarzać,
 * a każdy z tych kawałków da się zepsuć tak, że widzący użytkownik tego
 * nie zauważy, a czytnik ekranu utknie.
 *
 * Bez biblioteki, bo potrzebujemy trzech rzeczy: strzałek, klawiatury
 * i przesunięcia palcem. To kilkadziesiąt linii, a nowa zależność wymaga
 * zgody (zasada 6 w CLAUDE.md).
 */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

/** Przesunięcie palcem krótsze niż tyle pikseli to dotknięcie, nie gest. */
const PROG_PRZESUNIECIA = 50;

type Kontekst = { otworz: (indeks: number) => void };

const KontekstPodgladu = createContext<Kontekst | null>(null);

interface PodgladZdjecProps {
  /** Publiczne adresy zdjęć, w kolejności przeglądania. */
  zdjecia: readonly string[];
  /** Do opisu zdjęć dla czytnika ekranu. */
  nazwa: string;
  children: ReactNode;
}

export function PodgladZdjec({ zdjecia, nazwa, children }: PodgladZdjecProps) {
  const okno = useRef<HTMLDialogElement>(null);
  const [biezace, setBiezace] = useState(0);
  const startDotyku = useRef<number | null>(null);
  const ile = zdjecia.length;

  const otworz = useCallback((indeks: number) => {
    setBiezace(indeks);
    okno.current?.showModal();
  }, []);

  const zamknij = useCallback(() => okno.current?.close(), []);

  const przewin = useCallback(
    (krok: number) => setBiezace((obecne) => (obecne + krok + ile) % ile),
    [ile],
  );

  /*
   * Strona pod spodem nie przewija się, póki podgląd jest otwarty. Inaczej
   * przesunięcie palcem po zdjęciu przewijało także profil, i po zamknięciu
   * człowiek lądował w innym miejscu strony, niż był.
   */
  useEffect(() => {
    const element = okno.current;
    if (!element) return;
    const poOtwarciu = new MutationObserver(() => {
      document.body.style.overflow = element.open ? "hidden" : "";
    });
    poOtwarciu.observe(element, { attributes: true, attributeFilter: ["open"] });
    return () => {
      poOtwarciu.disconnect();
      document.body.style.overflow = "";
    };
  }, []);

  function klawisz(zdarzenie: React.KeyboardEvent<HTMLDialogElement>) {
    if (zdarzenie.key === "ArrowRight") przewin(1);
    if (zdarzenie.key === "ArrowLeft") przewin(-1);
  }

  function koniecDotyku(zdarzenie: React.TouchEvent) {
    const start = startDotyku.current;
    startDotyku.current = null;
    const koniec = zdarzenie.changedTouches[0]?.clientX;
    if (start === null || koniec === undefined) return;
    const roznica = koniec - start;
    if (Math.abs(roznica) < PROG_PRZESUNIECIA) return;
    przewin(roznica < 0 ? 1 : -1);
  }

  const adres = zdjecia[biezace];

  return (
    <KontekstPodgladu.Provider value={{ otworz }}>
      {children}

      <dialog
        ref={okno}
        aria-label={`Zdjęcia: ${nazwa}`}
        onKeyDown={klawisz}
        className="m-0 p-0 w-screen h-dvh max-w-none max-h-none bg-[#241C2B]/95 backdrop:bg-[#241C2B]/80 text-[#FBF7F4]"
      >
        {/*
          Kliknięcie w tło wokół zdjęcia zamyka podgląd. Z klawiatury
          zamyka Esc i przycisk „Zamknij”, więc to tylko skrót dla myszy.
        */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: skrót dla myszy i gest palcem, obie akcje mają przyciski */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: klawiatura zamyka przez Esc i przycisk „Zamknij” */}
        <div
          className="w-full h-full flex items-center justify-center p-4 sm:p-14"
          onClick={(zdarzenie) => {
            if (zdarzenie.target === zdarzenie.currentTarget) zamknij();
          }}
          onTouchStart={(zdarzenie) => {
            startDotyku.current = zdarzenie.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={koniecDotyku}
        >
          {adres ? (
            // biome-ignore lint/performance/noImgElement: powód w nagłówku components/ZdjecieFirmy.tsx
            <img
              src={adres}
              alt={`Zdjęcie ${biezace + 1} z ${ile}: ${nazwa}`}
              className="max-w-full max-h-full object-contain rounded-[12px] select-none"
            />
          ) : null}
        </div>

        <div className="absolute top-4 left-4 text-[14px] font-semibold tabular-nums">
          {biezace + 1} / {ile}
        </div>

        <button
          type="button"
          onClick={zamknij}
          aria-label="Zamknij podgląd"
          className="absolute top-3 right-3 w-11 h-11 rounded-full bg-[#FBF7F4]/15 hover:bg-[#FBF7F4]/25 text-[24px] leading-none cursor-pointer border-0 text-[#FBF7F4]"
        >
          ×
        </button>

        {ile > 1 ? (
          <>
            <button
              type="button"
              onClick={() => przewin(-1)}
              aria-label="Poprzednie zdjęcie"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FBF7F4]/15 hover:bg-[#FBF7F4]/25 text-[22px] leading-none cursor-pointer border-0 text-[#FBF7F4]"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => przewin(1)}
              aria-label="Następne zdjęcie"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FBF7F4]/15 hover:bg-[#FBF7F4]/25 text-[22px] leading-none cursor-pointer border-0 text-[#FBF7F4]"
            >
              ›
            </button>
          </>
        ) : null}
      </dialog>
    </KontekstPodgladu.Provider>
  );
}

interface ZdjecieDoPowiekszeniaProps {
  /** Pozycja tego zdjęcia w serii przekazanej do `PodgladZdjec`. */
  indeks: number;
  /** Etykieta przycisku dla czytnika ekranu. */
  etykieta: string;
  /** Wymiary przycisku. Zwykle te same co zdjęcia w środku. */
  className?: string;
  /** Udział w szerokości rzędu, gdy zdjęcie stoi w galerii obok innych. */
  udzial?: number;
  children: ReactNode;
}

/**
 * Zdjęcie jako przycisk otwierający podgląd.
 *
 * Poza `PodgladZdjec` zostaje zwykłym zdjęciem, bez przycisku. Ekran, który
 * zapomni o opakowaniu, pokaże zdjęcia jak dotąd, zamiast wywrócić stronę.
 */
export function ZdjecieDoPowiekszenia({
  indeks,
  etykieta,
  className = "",
  udzial,
  children,
}: ZdjecieDoPowiekszeniaProps) {
  const kontekst = useContext(KontekstPodgladu);
  if (!kontekst) return <>{children}</>;

  return (
    <button
      type="button"
      onClick={() => kontekst.otworz(indeks)}
      aria-label={etykieta}
      style={udzial === undefined ? undefined : { flexGrow: udzial }}
      className={`block p-0 m-0 border-0 bg-transparent cursor-zoom-in w-full ${className}`}
    >
      {children}
    </button>
  );
}
