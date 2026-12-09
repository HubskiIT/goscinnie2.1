import Link from "next/link";
import { EtykietaPrzykladu } from "@/components/EtykietaPrzykladu";
import { ZdjecieFirmy } from "@/components/ZdjecieFirmy";
import { cenaNaKarcie, zajawka } from "@/content/format";
import type { Lokal } from "@/content/ogloszenia";
import { nazwaUdogodnienia } from "@/content/udogodnienia";

/**
 * Karta lokalu w sekcjach wizytówkowych (strona główna, strony okazji).
 * Lista wyników wyszukiwania ma własną, poziomą kartę w LokaleScreen.
 */
export function KartaLokalu({ lokal, className = "" }: { lokal: Lokal; className?: string }) {
  const cena = cenaNaKarcie(lokal);
  return (
    <Link
      href={`/f/${lokal.slug}`}
      className={`text-left border border-[#E2D5CA] rounded-[16px] overflow-hidden bg-white flex flex-col hover:shadow-lg transition-all ${className}`.trim()}
    >
      <ZdjecieFirmy
        adres={lokal.zdjecie ?? null}
        nazwaFirmy={lokal.nazwa}
        className="h-[180px] w-full"
      />
      <div className="p-[22px] flex flex-col gap-2.5 grow">
        <div className="font-fraunces text-[22px]">{lokal.nazwa}</div>
        <div className="text-[14px] text-[#6A5C70]">
          {lokal.miejscowosc.nazwa} &nbsp;·&nbsp; powiat {lokal.miejscowosc.powiat}
        </div>
        {lokal.przykladowe ? (
          <div>
            <EtykietaPrzykladu />
          </div>
        ) : null}
        {lokal.udogodnienia.length > 0 ? (
          <div className="flex gap-2 my-1 flex-wrap">
            {lokal.udogodnienia.map((udogodnienie) => (
              <span
                key={udogodnienie}
                className="text-[13px] text-[#3F5142] bg-[#E7EDE7] rounded-[6px] px-2.5 py-1"
              >
                {nazwaUdogodnienia(udogodnienie)}
              </span>
            ))}
          </div>
        ) : null}
        {lokal.opis ? (
          <p className="m-0 text-[14px] leading-[1.6] text-[#3E3344] line-clamp-3">
            {zajawka(lokal.opis, 150)}
          </p>
        ) : null}
        {cena === null ? null : (
          <div className="border-t border-[#EFE5DD] pt-3.5 mt-auto">
            <strong className="text-[18px] border-b-2 border-[#F0A62E]">{cena.glowna}</strong>
            {cena.dopisek ? (
              <span className="text-[14px] text-[#6A5C70]"> {cena.dopisek}</span>
            ) : null}
          </div>
        )}
      </div>
    </Link>
  );
}
