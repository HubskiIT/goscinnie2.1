"use client";

import { useState } from "react";
import { ACCEPT_ZDJEC, MAKS_BAJTOW, MAKS_MEGABAJTOW } from "@/lib/zdjecia/granice";

interface PolePlakatuProps {
  id: string;
  klasaEtykiety: string;
  klasaPola: string;
}

/**
 * Pole na plakat imprezy.
 *
 * Rozmiar sprawdzamy już w przeglądarce, bo za duży plik serwer odrzuca,
 * zanim formularz w ogóle do nas dotrze, i człowiek zobaczyłby ogólny błąd
 * zamiast informacji, co poprawić.
 */
export function PolePlakatu({ id, klasaEtykiety, klasaPola }: PolePlakatuProps) {
  const [zaDuzy, setZaDuzy] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={klasaEtykiety}>
        Plakat (opcjonalnie)
      </label>
      <input
        id={id}
        name="plakat"
        type="file"
        accept={ACCEPT_ZDJEC}
        aria-describedby={`${id}-podpowiedz`}
        onChange={(e) => {
          const pole = e.currentTarget;
          const przekroczony = (pole.files?.[0]?.size ?? 0) > MAKS_BAJTOW;
          setZaDuzy(przekroczony);
          if (przekroczony) pole.value = "";
        }}
        className={klasaPola}
      />
      <p
        id={`${id}-podpowiedz`}
        role={zaDuzy ? "alert" : undefined}
        className={`m-0 text-[13px] ${zaDuzy ? "font-semibold text-[#7A3B1E]" : "text-[#6A5C70]"}`}
      >
        {zaDuzy
          ? `Ten plik waży za dużo. Wybierz plakat do ${MAKS_MEGABAJTOW} MB.`
          : `JPEG, PNG, WebP albo HEIC, do ${MAKS_MEGABAJTOW} MB. Pokażemy go w całości, także pionowy.`}
      </p>
    </div>
  );
}
