"use client";

import Link from "next/link";
import { useActionState } from "react";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { dataDluga, zlote } from "@/content/format";
import { rozpatrzZgloszenieImprezy } from "@/lib/akcje/zgloszenia-imprez";
import type { LokalDoWyboru, ZgloszenieDlaModeratora } from "@/lib/db/queries/zgloszenia-imprez";
import { STAN_POCZATKOWY } from "@/lib/formularze";

type Zgloszenie = Omit<ZgloszenieDlaModeratora, "plakatSciezka"> & { plakat: string | null };

interface ZgloszeniaImprezScreenProps {
  zgloszenia: readonly Zgloszenie[];
  lokale: readonly LokalDoWyboru[];
}

/** Lokal o tej samej nazwie w tej samej miejscowości, żeby nie szukać go na liście. */
function pasujacyLokal(zgloszenie: Zgloszenie, lokale: readonly LokalDoWyboru[]): string {
  const nazwa = zgloszenie.nazwaLokalu.toLowerCase();
  return (
    lokale.find((l) => l.cityId === zgloszenie.cityId && l.nazwa.toLowerCase() === nazwa)?.id ?? ""
  );
}

export function ZgloszeniaImprezScreen({ zgloszenia, lokale }: ZgloszeniaImprezScreenProps) {
  const [stan, akcja, czeka] = useActionState(rozpatrzZgloszenieImprezy, STAN_POCZATKOWY);

  return (
    <div className="bg-[#FBF7F4] min-h-screen text-[#241C2B]">
      <section className="max-w-[1100px] mx-auto px-5 py-10">
        <h1 className="m-0 mb-2 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
          Zgłoszenia imprez
        </h1>
        <p className="m-0 mb-6 text-[16px] leading-[1.6] text-[#3E3344] max-w-[68ch]">
          Imprezy przysłane formularzem bez konta. Wybierz lokal z katalogu i opublikuj. Zgłaszający
          dostanie mail z linkiem. Jeśli lokalu nie ma na liście, najpierw dodaj go w{" "}
          <Link href="/moderacja/pozyskania" className="underline">
            pozyskaniach
          </Link>
          .
        </p>

        <KomunikatFormularza stan={stan} />

        {zgloszenia.length === 0 ? (
          <p className="m-0 mt-6 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] text-[#6A5C70]">
            Nie ma nowych zgłoszeń.
          </p>
        ) : (
          <ul className="m-0 mt-6 p-0 list-none flex flex-col gap-5">
            {zgloszenia.map((z) => (
              <li
                key={z.id}
                className="border border-[#E2D5CA] rounded-[18px] bg-white p-6 flex flex-col sm:flex-row gap-6"
              >
                {z.plakat ? (
                  // biome-ignore lint/performance/noImgElement: powód w nagłówku components/ZdjecieFirmy.tsx
                  <img
                    src={z.plakat}
                    alt={`Plakat: ${z.nazwa}`}
                    className="w-[160px] h-auto self-start rounded-[12px]"
                  />
                ) : null}
                <div className="grow min-w-0">
                  <h2 className="m-0 mb-1 font-fraunces font-medium text-[22px]">{z.nazwa}</h2>
                  <p className="m-0 mb-3 text-[14px] text-[#6A5C70]">
                    {z.nazwaLokalu}, {z.miejscowosc} · {dataDluga(z.data)} od{" "}
                    {z.godzinaOd.slice(0, 5)} ·{" "}
                    {z.cenaBiletu === null ? "wstęp wolny" : zlote(z.cenaBiletu)}
                  </p>
                  <p className="m-0 mb-3 text-[15px] leading-[1.6] whitespace-pre-line">{z.opis}</p>
                  {z.menu ? (
                    <details className="mb-3 text-[14px]">
                      <summary className="cursor-pointer font-semibold">Menu</summary>
                      <p className="m-0 mt-2 whitespace-pre-line">{z.menu}</p>
                    </details>
                  ) : null}
                  <p className="m-0 mb-4 text-[14px]">
                    Zgłasza:{" "}
                    <a href={`mailto:${z.email}`} className="text-[#8A5405] underline">
                      {z.email}
                    </a>
                    {z.telefon ? `, tel. ${z.telefon}` : ""}
                  </p>

                  <div className="flex flex-wrap items-end gap-3">
                    <form action={akcja} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="akcja" value="opublikuj" />
                      <input type="hidden" name="zgloszenieId" value={z.id} />
                      <label className="text-[13px] font-semibold text-[#3E3344]">
                        Lokal w katalogu
                        <select
                          name="companyId"
                          required
                          defaultValue={pasujacyLokal(z, lokale)}
                          className="block mt-1.5 w-[300px] max-w-full border border-[#D9CCC2] rounded-[10px] bg-white px-3 py-2.5 text-[14px]"
                        >
                          <option value="">Wybierz lokal</option>
                          {lokale.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.nazwa}, {l.miejscowosc}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="submit"
                        disabled={czeka}
                        className="text-[14px] font-bold bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 border-0 rounded-[10px] px-5 py-2.5 cursor-pointer"
                      >
                        Opublikuj
                      </button>
                    </form>
                    <form action={akcja}>
                      <input type="hidden" name="akcja" value="odrzuc" />
                      <input type="hidden" name="zgloszenieId" value={z.id} />
                      <button
                        type="submit"
                        disabled={czeka}
                        className="text-[14px] font-semibold bg-white border border-[#D9CCC2] disabled:opacity-60 rounded-[10px] px-5 py-2.5 cursor-pointer"
                      >
                        Odrzuć
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
