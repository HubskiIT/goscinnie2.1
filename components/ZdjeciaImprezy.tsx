"use client";

/**
 * Zdjęcia jednej imprezy w panelu lokalu.
 *
 * Bez własnych zdjęć zapowiedź pokazuje zdjęcia lokalu, więc to dodatek,
 * a nie warunek publikacji.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { dodajZdjecieFirmy, usunZdjecieFirmy } from "@/lib/akcje/zdjecia";
import { STAN_POCZATKOWY, type StanFormularza } from "@/lib/formularze";
import { ACCEPT_ZDJEC, MAKS_BAJTOW, MAKS_MEGABAJTOW } from "@/lib/zdjecia/granice";

interface Props {
  impreza: string;
  zdjecia: readonly { id: string; adres: string }[];
}

export function ZdjeciaImprezy({ impreza, zdjecia }: Props) {
  const router = useRouter();
  const [blad, setBlad] = useState<string | null>(null);
  const [czeka, startTransition] = useTransition();

  const zapisz = (akcja: () => Promise<StanFormularza>) => {
    setBlad(null);
    startTransition(async () => {
      const wynik = await akcja();
      if (wynik.status === "bledy") setBlad(Object.values(wynik.bledy).flat().join(" "));
      else router.refresh();
    });
  };

  const dodaj = (plik: File) => {
    if (plik.size > MAKS_BAJTOW) {
      setBlad(`Zdjęcie waży za dużo. Przyjmujemy pliki do ${MAKS_MEGABAJTOW} MB.`);
      return;
    }
    const dane = new FormData();
    dane.set("zdjecie", plik);
    dane.set("impreza", impreza);
    dane.set("kluczWysylki", crypto.randomUUID());
    zapisz(() => dodajZdjecieFirmy(STAN_POCZATKOWY, dane));
  };

  const usun = (zdjecieId: string) => {
    const dane = new FormData();
    dane.set("zdjecieId", zdjecieId);
    dane.set("zImprezy", "1");
    zapisz(() => usunZdjecieFirmy(STAN_POCZATKOWY, dane));
  };

  return (
    <div className="flex flex-col gap-2">
      {zdjecia.length === 0 ? (
        <p className="m-0 text-[13px] text-[#6A5C70]">
          Brak własnych zdjęć, zapowiedź pokazuje zdjęcia lokalu.
        </p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-wrap gap-3">
          {zdjecia.map((z) => (
            <li key={z.id} className="flex flex-col items-center gap-1">
              {/* biome-ignore lint/performance/noImgElement: zdjęcie jest już przeskalowane przy zapisie */}
              <img src={z.adres} alt="" className="w-24 h-24 rounded-[10px] object-cover" />
              <button
                type="button"
                disabled={czeka}
                onClick={() => usun(z.id)}
                className="text-[12px] font-semibold text-[#7A3B1E] underline bg-transparent border-0 p-0 cursor-pointer"
              >
                Usuń
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="text-[14px] font-semibold text-[#3E3344] flex flex-col gap-1">
        {czeka ? "Zapisuję..." : "Dodaj zdjęcie lub plakat"}
        <input
          type="file"
          accept={ACCEPT_ZDJEC}
          disabled={czeka}
          onChange={(e) => {
            const plik = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (plik) dodaj(plik);
          }}
          className="text-[13px] font-normal"
        />
      </label>
      {blad ? (
        <p role="alert" className="m-0 text-[13px] text-[#7A3B1E]">
          {blad}
        </p>
      ) : null}
    </div>
  );
}
