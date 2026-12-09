import { cechySali, nazwaCechySali } from "@/content/wyposazenie-sal";
import type { Sala } from "@/lib/db/queries/sale";

/**
 * Sekcja „Sale i przestrzenie” na profilu lokalu.
 *
 * TO JEST ODPOWIEDŹ NA NAJWIĘKSZY BRAK PROFILU. Na profilu hotelu zdanie
 * „sala Concertum ma 490 m², mieści 450 osób i dzieli się na trzy części”
 * leżało w opisie, czyli w miejscu, po którym nie da się szukać ani
 * porównywać. Tutaj te same fakty są kartą na salę.
 *
 * Przy jednej sali sekcja wygląda jak zwykła tabelka i tak ma być: sala
 * weselna ma jedną przestrzeń i nie musi o tym wiedzieć. Dopiero przy
 * hotelu widać, po co to powstało.
 *
 * Pole bez odpowiedzi się nie pokazuje, tak samo jak w `szczegolyNaProfil`:
 * profil mówi, co wiadomo, a nie wylicza, czego firma nie uzupełniła.
 */
export function SaleLokalu({ sale }: { sale: readonly Sala[] }) {
  if (sale.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="m-0 mb-1.5 font-fraunces font-medium text-[24px]">
        {sale.length === 1 ? "Sala" : "Sale i przestrzenie"}
      </h2>
      <p className="m-0 mb-4 text-[15px] leading-[1.6] text-[#6A5C70]">
        {sale.length === 1
          ? "To jest przestrzeń, którą wynajmujesz."
          : `W obiekcie są ${sale.length} przestrzenie do wynajęcia. Pojemność zależy od ustawienia sali.`}
      </p>

      <ul className="m-0 p-0 list-none flex flex-col gap-3">
        {sale.map((sala) => (
          <li
            key={sala.nazwa}
            className="border border-[#E2D5CA] rounded-[16px] bg-white p-5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="m-0 font-fraunces font-medium text-[19px]">{sala.nazwa}</h3>
              {sala.metraz === null ? null : (
                <span className="text-[14px] text-[#6A5C70]">{sala.metraz} m²</span>
              )}
            </div>

            <Pojemnosci sala={sala} />
            <Cechy sala={sala} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Pojemność w rozbiciu na ustawienia.
 *
 * Osobno każde, bo to nie jest ta sama liczba podana inaczej: sala mieszcząca
 * 120 osób przy stołach mieści 200 w ustawieniu teatralnym, a organizator
 * konferencji pyta wyłącznie o to drugie.
 */
function Pojemnosci({ sala }: { sala: Sala }) {
  const pozycje: Array<[string, number | null]> = [
    ["przy stołach", sala.miejscPrzyStolach],
    ["na stojąco", sala.miejscNaStojaco],
    ["teatralnie", sala.miejscTeatralnie],
    ["szkolnie", sala.miejscSzkolnie],
    ["w podkowie", sala.miejscPodkowa],
  ];
  const widoczne = pozycje.filter((p): p is [string, number] => p[1] !== null);
  if (widoczne.length === 0) return null;

  return (
    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
      {widoczne.map(([etykieta, ile]) => (
        <div key={etykieta}>
          <dt className="m-0 text-[13px] text-[#6A5C70]">{etykieta}</dt>
          <dd className="m-0 text-[16px] font-semibold text-[#241C2B]">{ile} osób</dd>
        </div>
      ))}
    </dl>
  );
}

/** Cechy i wyposażenie sali jako plakietki. Pokazujemy wyłącznie to, co ma. */
function Cechy({ sala }: { sala: Sala }) {
  /*
   * Lista bierze się ze słownika content/wyposazenie-sal.ts, czyli z tego
   * samego miejsca co filtry. Plakietka „rzutnik” na profilu i pigułka
   * „Rzutnik” w pasku muszą znaczyć dokładnie to samo, inaczej wynik
   * wyszukiwania kłóci się z profilem, na który prowadzi.
   *
   * Dwie pozycje dopisane osobno, bo nie są cechami logicznymi: liczba
   * części przy podziale i wysokość sufitu.
   */
  const cechy = [
    sala.dzieliSieNa !== null ? `dzieli się na ${sala.dzieliSieNa} części` : null,
    ...cechySali(sala)
      .filter((slug) => slug !== "dzielona")
      .map((slug) => nazwaCechySali(slug).toLowerCase()),
    sala.wysokoscCm !== null
      ? `sufit ${(sala.wysokoscCm / 100).toFixed(1).replace(".", ",")} m`
      : null,
  ].filter((c): c is string => c !== null);

  if (cechy.length === 0) return null;

  return (
    <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
      {cechy.map((cecha) => (
        <li
          key={cecha}
          className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[8px] px-3 py-1.5"
        >
          {cecha}
        </li>
      ))}
    </ul>
  );
}
