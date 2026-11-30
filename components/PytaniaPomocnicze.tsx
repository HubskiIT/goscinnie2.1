"use client";

import { useState } from "react";

export type PytaniePomocnicze = {
  klucz: string;
  etykieta: string;
  opcje: readonly string[];
};

interface PytaniaPomocniczeProps {
  tytul?: string;
  opis?: string;
  pytania: readonly PytaniePomocnicze[];
  onDopisz: (linia: string) => void;
}

/**
 * Opcjonalne pytania pomocnicze z klikalnymi odpowiedziami.
 *
 * Kliknięcie opcji dopisuje czytelny konkret do pola opisu, dzięki czemu
 * zleceniobiorcy lub klienci dostają lepiej sklasyfikowane ogłoszenie bez
 * konieczności wypełniania obowiązkowych pól.
 */
export function PytaniaPomocnicze({
  tytul = "Pytania pomocnicze (opcjonalnie — kliknij, aby dopisać do opisu)",
  opis,
  pytania,
  onDopisz,
}: PytaniaPomocniczeProps) {
  const [wybrane, setWybrane] = useState<Record<string, string[]>>({});

  function kliknijOpcje(pytanie: PytaniePomocnicze, opcja: string) {
    const obecne = wybrane[pytanie.klucz] ?? [];
    const juzJest = obecne.includes(opcja);
    const nowe = juzJest ? obecne.filter((o) => o !== opcja) : [...obecne, opcja];

    setWybrane((prev) => ({ ...prev, [pytanie.klucz]: nowe }));

    if (!juzJest) {
      onDopisz(`${pytanie.etykieta}: ${opcja}`);
    }
  }

  return (
    <div className="rounded-[14px] border border-[#E2D5CA] bg-[#FAF6F2] p-4 flex flex-col gap-3">
      <div>
        <div className="text-[13px] font-bold text-[#3E3344]">{tytul}</div>
        {opis && <p className="m-0 mt-0.5 text-[12px] text-[#6A5C70]">{opis}</p>}
      </div>

      <div className="flex flex-col gap-2.5">
        {pytania.map((p) => {
          const zaznaczone = wybrane[p.klucz] ?? [];
          return (
            <div key={p.klucz}>
              <div className="text-[12px] font-semibold text-[#6A5C70] mb-1.5">{p.etykieta}</div>
              <div className="flex flex-wrap gap-1.5">
                {p.opcje.map((opcja) => {
                  const aktywna = zaznaczone.includes(opcja);
                  return (
                    <button
                      key={opcja}
                      type="button"
                      onClick={() => kliknijOpcje(p, opcja)}
                      className={`text-[12px] rounded-full px-3 py-1 border cursor-pointer transition-colors ${
                        aktywna
                          ? "bg-[#241C2B] text-white border-[#241C2B] font-semibold"
                          : "bg-white text-[#3E3344] border-[#D9CCC2] hover:border-[#241C2B]"
                      }`}
                    >
                      {aktywna ? `✓ ${opcja}` : `+ ${opcja}`}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
