import { nazwaMiejscowosci, pobierzMiejscowosc } from "@/content/miejscowosci";
import type { Lokal } from "@/content/ogloszenia";

export interface MiastoOkazji {
  slug: string;
  /** Nazwa do pokazania. Przy powtórzonej nazwie z dopiskiem powiatu. */
  nazwa: string;
  liczba: number;
}

/**
 * Miasta na stronie okazji, od tych z największą liczbą pasujących lokali.
 *
 * Każdy slug występuje raz. Dwie różne wsie o tej samej nazwie (w Polsce
 * jest kilkanaście Konar) dostają dopisek powiatu, bo inaczej na stronie
 * stały dwa identyczne linki „Komunia Konary” prowadzące w różne miejsca.
 */
export function miastaOkazji(slugi: readonly string[], lokale: readonly Lokal[]): MiastoOkazji[] {
  const liczby = new Map<string, number>();
  for (const lokal of lokale) {
    const slug = lokal.miejscowosc.slug;
    liczby.set(slug, (liczby.get(slug) ?? 0) + 1);
  }

  const unikalne = [...new Set(slugi)];
  const nazwy = new Map(unikalne.map((slug) => [slug, nazwaMiejscowosci(slug)]));
  const ilePodNazwa = new Map<string, number>();
  for (const nazwa of nazwy.values()) ilePodNazwa.set(nazwa, (ilePodNazwa.get(nazwa) ?? 0) + 1);

  return unikalne
    .map((slug) => {
      const nazwa = nazwy.get(slug) ?? slug;
      const powiat = pobierzMiejscowosc(slug)?.powiat;
      const powtorzona = (ilePodNazwa.get(nazwa) ?? 0) > 1;
      return {
        slug,
        nazwa: powtorzona && powiat ? `${nazwa} (powiat ${powiat})` : nazwa,
        liczba: liczby.get(slug) ?? 0,
      };
    })
    .sort((a, b) => b.liczba - a.liczba || a.nazwa.localeCompare(b.nazwa, "pl"));
}
