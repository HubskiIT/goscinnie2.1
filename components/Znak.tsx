/**
 * Znak marki Gościnnie: otwarte drzwi ze światłem i progiem.
 *
 * DLACZEGO TAKI KSZTAŁT
 *
 * Znak ma czytać się w 16 px na zakładce przeglądarki, więc ma trzy elementy
 * i ani jednego więcej: ciemne pole, miodowy łuk wejścia, jasny próg. Każdy
 * detal poniżej tego progu znika w faviconie i zostaje po nim plama.
 *
 * Ten sam rysunek leży w `app/icon.svg`, `app/icon.png`, `app/favicon.ico`
 * i `app/apple-icon.png`. Zmieniając proporcje tutaj, przerysuj tamte pliki,
 * bo inaczej znak na stronie rozjedzie się ze znakiem na zakładce.
 *
 * `icon.png` w 256 px istnieje dla Google: wyszukiwarka nie czyta SVG,
 * a ikonę w wynikach bierze z pliku rastrowego i chce wyraźnie więcej
 * niż 48 px, czyli więcej, niż daje największa klatka w `favicon.ico`.
 *
 * Kolory wyłącznie z `docs/tokeny.md`: night, honey i paper.
 */
interface ZnakProps {
  /** Bok znaku w pikselach. Domyślnie tyle, ile wysokość nazwy w nagłówku. */
  rozmiar?: number;
  /**
   * Wersja na ciemne tło: bez kafelka `night`, bo na stopce w kolorze `night`
   * kafelek znika i zostaje sam łuk zawieszony w powietrzu.
   */
  naCiemnym?: boolean;
  className?: string;
}

export function Znak({ rozmiar = 34, naCiemnym = false, className }: ZnakProps) {
  return (
    <svg
      width={rozmiar}
      height={rozmiar}
      viewBox="0 0 64 64"
      className={className}
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {naCiemnym ? null : <rect width="64" height="64" rx="15" fill="#241C2B" />}
      <path d="M19 44V31.5a13 13 0 0 1 26 0V44z" fill="#F0A62E" />
      <rect x="13" y="44" width="38" height="6" rx="3" fill="#FBF7F4" />
    </svg>
  );
}
