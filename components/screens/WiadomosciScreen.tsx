"use client";

import { ArrowLeft, Calendar, Mail, MessageSquare, Phone, Send, Users } from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { WybierakDaty } from "@/components/WybierakDaty";
import { dataDluga } from "@/content/format";
import { wyslijWiadomoscWCzacie } from "@/lib/akcje/zapytania";
import type {
  SkrzynkaWiadomosci,
  WiadomoscCzatu,
  WiadomoscWIdoku,
} from "@/lib/db/queries/zapytania";
import { STAN_POCZATKOWY } from "@/lib/formularze";
import { TRASY } from "@/lib/trasy";

type RolaRozmowy = "firma" | "klient";

type WatekCzatu = WiadomoscWIdoku & {
  kluczWatku: string;
  rola: RolaRozmowy;
};

const GODZINA_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatujCzasWiadomosci(data: Date | string): string {
  const obiekt = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(obiekt.getTime())) return "";
  return GODZINA_FORMAT.format(obiekt);
}

export function WiadomosciScreen({
  skrzynka,
  domyslnyWatekId,
}: {
  skrzynka: SkrzynkaWiadomosci;
  domyslnyWatekId?: string | undefined;
}) {
  const [stan, akcja, czeka] = useActionState(wyslijWiadomoscWCzacie, STAN_POCZATKOWY);

  const wszystkieWatki = useMemo<WatekCzatu[]>(() => {
    const lista: WatekCzatu[] = [
      ...skrzynka.otrzymane.map((w) => ({
        ...w,
        kluczWatku: `firma:${w.id}`,
        rola: "firma" as const,
      })),
      ...skrzynka.wyslane.map((w) => ({
        ...w,
        kluczWatku: `klient:${w.id}`,
        rola: "klient" as const,
      })),
    ];
    return lista.sort(
      (a, b) => new Date(b.zaktualizowano).getTime() - new Date(a.zaktualizowano).getTime(),
    );
  }, [skrzynka.otrzymane, skrzynka.wyslane]);

  const maObieRole = skrzynka.otrzymane.length > 0 && skrzynka.wyslane.length > 0;
  const [filtrRoli, setFiltrRoli] = useState<"wszystkie" | RolaRozmowy>("wszystkie");

  const widoczneWatki = useMemo(() => {
    if (filtrRoli === "wszystkie") return wszystkieWatki;
    return wszystkieWatki.filter((w) => w.rola === filtrRoli);
  }, [wszystkieWatki, filtrRoli]);

  const poczatkowyKlucz = useMemo(() => {
    if (domyslnyWatekId) {
      const trafiony = wszystkieWatki.find((w) => w.id === domyslnyWatekId);
      if (trafiony) return trafiony.kluczWatku;
    }
    return wszystkieWatki[0]?.kluczWatku ?? null;
  }, [domyslnyWatekId, wszystkieWatki]);

  const [wybranyKlucz, setWybranyKlucz] = useState<string | null>(poczatkowyKlucz);
  const [pokazListeNaMobile, setPokazListeNaMobile] = useState(!domyslnyWatekId);
  const [tresc, setTresc] = useState("");
  const [dataWiadomosci, setDataWiadomosci] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const koniecCzatuRef = useRef<HTMLDivElement>(null);

  const aktywnyWatek = useMemo(() => {
    if (widoczneWatki.length === 0) return null;
    return widoczneWatki.find((w) => w.kluczWatku === wybranyKlucz) ?? widoczneWatki[0] ?? null;
  }, [widoczneWatki, wybranyKlucz]);

  const bazoweWiadomosci = aktywnyWatek?.wiadomosciCzatu ?? [];
  const [optymistyczneWiadomosci, dodajOptymistyczna] = useOptimistic<
    WiadomoscCzatu[],
    WiadomoscCzatu
  >(bazoweWiadomosci, (biezace, nowa) => [...biezace, nowa]);

  const kluczPrzewiniecia = `${aktywnyWatek?.kluczWatku ?? ""}:${optymistyczneWiadomosci.length}`;
  const poprzedniKluczPrzewinieciaRef = useRef(kluczPrzewiniecia);

  useEffect(() => {
    if (poprzedniKluczPrzewinieciaRef.current !== kluczPrzewiniecia) {
      poprzedniKluczPrzewinieciaRef.current = kluczPrzewiniecia;
      koniecCzatuRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  }, [kluczPrzewiniecia]);

  const obsluzWyslanie = (formData: FormData) => {
    const tekst = String(formData.get("tresc") ?? "").trim();
    const wybranaData = String(formData.get("dataWydarzenia") ?? "").trim();
    if (!tekst || !aktywnyWatek) return;

    const dopisek = wybranaData ? `\n[Interesujący termin: ${wybranaData}]` : "";
    dodajOptymistyczna({
      id: `tymczasowa-${Date.now()}`,
      odFirmy: aktywnyWatek.rola === "firma",
      tresc: `${tekst}${dopisek}`,
      utworzono: new Date(),
    });
    setTresc("");
    setDataWiadomosci("");
    akcja(formData);
  };

  const wybierzWatek = (klucz: string) => {
    setWybranyKlucz(klucz);
    setPokazListeNaMobile(false);
  };

  return (
    <main className="w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-8 pb-16 bg-[#FBF7F4] text-[#241C2B] min-h-screen font-figtree">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 mb-1.5 font-fraunces font-normal text-[32px] sm:text-[40px] tracking-tight">
            Wiadomości
          </h1>
          <p className="m-0 text-[15px] text-[#6A5C70]">
            Stałe wątki rozmów z lokalami, usługodawcami i klientami — cała historia zapisuje się na
            Twoim koncie.
          </p>
        </div>

        {maObieRole && (
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F2E9E2] border border-[#E2D5CA]">
            {(
              [
                { id: "wszystkie", etykieta: `Wszystkie (${wszystkieWatki.length})` },
                { id: "firma", etykieta: `Do firmy (${skrzynka.otrzymane.length})` },
                { id: "klient", etykieta: `Wysłane (${skrzynka.wyslane.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFiltrRoli(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
                  filtrRoli === tab.id
                    ? "bg-[#241C2B] text-white"
                    : "bg-transparent text-[#6A5C70] hover:text-[#241C2B]"
                }`}
              >
                {tab.etykieta}
              </button>
            ))}
          </div>
        )}
      </div>

      {stan.status === "bledy" || (stan.status === "informacja" && stan.waga === "ostrzezenie") ? (
        <div className="mb-5">
          <KomunikatFormularza stan={stan} />
        </div>
      ) : null}

      {wszystkieWatki.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#D9CCC2] bg-white p-10 text-center">
          <MessageSquare className="w-10 h-10 text-[#6A5C70] mx-auto mb-3" aria-hidden="true" />
          <h2 className="m-0 mb-2 font-fraunces font-medium text-[22px] text-[#241C2B]">
            Brak rozmów w skrzynce
          </h2>
          <p className="m-0 mb-5 text-[15px] text-[#6A5C70] max-w-[46ch] mx-auto">
            Gdy wyślesz zapytanie ze strony lokalu lub usługodawcy, albo klient odezwie się do
            Twojej firmy, cała rozmowa zapisze się w tym miejscu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={TRASY.lokale}
              className="px-5 py-2.5 rounded-[10px] bg-[#F0A62E] hover:bg-[#e29922] text-[#241C2B] font-bold text-[14px] transition-colors"
            >
              Przeglądaj lokale
            </Link>
            <Link
              href={TRASY.uslugodawcy}
              className="px-5 py-2.5 rounded-[10px] bg-white border border-[#241C2B] text-[#241C2B] hover:bg-[#241C2B] hover:text-white font-semibold text-[14px] transition-colors"
            >
              Przeglądaj usługodawców
            </Link>
          </div>
        </div>
      ) : (
        <div className="border border-[#E2D5CA] rounded-[20px] bg-white shadow-xs overflow-hidden flex flex-col lg:flex-row min-h-[600px] lg:h-[680px]">
          {/* Lewy panel: lista wątków */}
          <aside
            className={`w-full lg:w-[340px] xl:w-[360px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#E2D5CA] bg-[#FBF7F4]/60 flex flex-col ${
              pokazListeNaMobile ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="px-4 py-3.5 border-b border-[#E2D5CA] bg-white flex items-center justify-between">
              <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#6A5C70]">
                Rozmowy ({widoczneWatki.length})
              </span>
            </div>

            <ul className="m-0 p-2 list-none overflow-y-auto grow flex flex-col gap-1.5">
              {widoczneWatki.map((w) => {
                const aktywna = aktywnyWatek?.kluczWatku === w.kluczWatku;
                const ostatnia = w.wiadomosciCzatu[w.wiadomosciCzatu.length - 1];
                const oczekuje = !w.wiadomosciCzatu.some((m) => m.odFirmy);
                const tytul = w.rola === "firma" ? w.nadawcaImie : w.firmaNazwa;

                return (
                  <li key={w.kluczWatku}>
                    <button
                      type="button"
                      onClick={() => wybierzWatek(w.kluczWatku)}
                      className={`w-full text-left p-3.5 rounded-[14px] border transition-colors cursor-pointer ${
                        aktywna
                          ? "bg-[#241C2B] text-white border-[#241C2B]"
                          : "bg-white text-[#241C2B] border-[#E2D5CA] hover:bg-[#F2E9E2]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <span className="font-fraunces font-medium text-[16px] truncate">
                          {tytul}
                        </span>
                        <span
                          className={`text-[11px] shrink-0 ${
                            aktywna ? "text-[#D8CFDC]" : "text-[#6A5C70]"
                          }`}
                        >
                          {formatujCzasWiadomosci(ostatnia?.utworzono ?? w.zaktualizowano)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            aktywna
                              ? "bg-white/15 text-[#F0A62E]"
                              : w.rola === "firma"
                                ? "bg-[#E7EDE7] text-[#3F5142]"
                                : "bg-[#F2E9E2] text-[#6A5C70]"
                          }`}
                        >
                          {w.rola === "firma" ? `Do: ${w.firmaNazwa}` : "Twoje zapytanie"}
                        </span>

                        {oczekuje && (
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              aktywna
                                ? "bg-[#F0A62E] text-[#241C2B]"
                                : "bg-[#FEF4E4] text-[#8A5405]"
                            }`}
                          >
                            Bez odpowiedzi
                          </span>
                        )}

                        {w.dataWydarzenia && (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              aktywna
                                ? "bg-white/10 text-[#E6DFE9]"
                                : "bg-[#FBF7F4] text-[#3E3344] border border-[#E2D5CA]"
                            }`}
                          >
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            {dataDluga(w.dataWydarzenia)}
                          </span>
                        )}
                      </div>

                      <p
                        className={`m-0 text-[13px] line-clamp-2 leading-[1.45] ${
                          aktywna ? "text-[#E6DFE9]" : "text-[#6A5C70]"
                        }`}
                      >
                        {ostatnia
                          ? `${ostatnia.odFirmy ? "Firma: " : ""}${ostatnia.tresc}`
                          : w.wiadomosc}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Prawy panel: aktywny czat */}
          {aktywnyWatek ? (
            <section
              className={`grow flex flex-col min-w-0 bg-white ${
                pokazListeNaMobile ? "hidden lg:flex" : "flex"
              }`}
            >
              {/* Nagłówek rozmowy */}
              <div className="px-5 py-4 border-b border-[#E2D5CA] bg-[#FBF7F4] shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPokazListeNaMobile(true)}
                      className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2D5CA] bg-white text-[13px] font-semibold text-[#241C2B] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Rozmowy</span>
                    </button>

                    <div className="min-w-0">
                      <h2 className="m-0 font-fraunces font-medium text-[21px] text-[#241C2B] truncate">
                        {aktywnyWatek.rola === "firma"
                          ? aktywnyWatek.nadawcaImie
                          : aktywnyWatek.firmaNazwa}
                      </h2>
                      <div className="text-[13px] text-[#6A5C70] flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                        <Link
                          href={`/f/${aktywnyWatek.firmaSlug}`}
                          className="text-[#8A5405] hover:text-[#241C2B] font-semibold underline"
                        >
                          {aktywnyWatek.firmaNazwa}
                        </Link>
                        {aktywnyWatek.rola === "firma" && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                            {aktywnyWatek.nadawcaEmail}
                          </span>
                        )}
                        {aktywnyWatek.rola === "firma" && aktywnyWatek.nadawcaTelefon && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            {aktywnyWatek.nadawcaTelefon}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#3E3344]">
                    {aktywnyWatek.dataWydarzenia && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2E9E2] border border-[#E2D5CA]">
                        <Calendar className="w-3.5 h-3.5 text-[#5E7360]" aria-hidden="true" />
                        {dataDluga(aktywnyWatek.dataWydarzenia)}
                      </span>
                    )}
                    {aktywnyWatek.liczbaOsob && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2E9E2] border border-[#E2D5CA]">
                        <Users className="w-3.5 h-3.5 text-[#5E7360]" aria-hidden="true" />
                        {aktywnyWatek.liczbaOsob} os.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Oś wiadomości czatu */}
              <div className="grow overflow-y-auto px-5 py-5 space-y-3.5 bg-[#FBF7F4]/35">
                {optymistyczneWiadomosci.map((wiadomosc) => {
                  const moja = wiadomosc.odFirmy === (aktywnyWatek.rola === "firma");
                  const nadawcaEtykieta = wiadomosc.odFirmy
                    ? aktywnyWatek.firmaNazwa
                    : aktywnyWatek.nadawcaImie;

                  return (
                    <div
                      key={wiadomosc.id}
                      className={`flex flex-col ${moja ? "items-end" : "items-start"}`}
                    >
                      <div className="text-[11.5px] text-[#6A5C70] mb-1 px-1 flex items-center gap-2">
                        <span className="font-semibold">{moja ? "Ty" : nadawcaEtykieta}</span>
                        <span>·</span>
                        <span>{formatujCzasWiadomosci(wiadomosc.utworzono)}</span>
                      </div>

                      <div
                        className={`max-w-[85%] sm:max-w-[74%] rounded-[16px] px-4 py-3 text-[14.5px] leading-[1.6] whitespace-pre-line shadow-xs ${
                          moja
                            ? "bg-[#241C2B] text-[#FBF7F4] rounded-br-[4px]"
                            : "bg-[#F2E9E2] text-[#241C2B] border border-[#E2D5CA] rounded-bl-[4px]"
                        }`}
                      >
                        {wiadomosc.tresc}
                      </div>
                    </div>
                  );
                })}
                <div ref={koniecCzatuRef} />
              </div>

              {/* Pole wpisu nowej wiadomości */}
              <form
                ref={formRef}
                action={(fd) => {
                  startTransition(() => {
                    obsluzWyslanie(fd);
                  });
                }}
                className="p-4 border-t border-[#E2D5CA] bg-white shrink-0"
              >
                <input type="hidden" name="zapytanieId" value={aktywnyWatek.id} />
                <input type="hidden" name="rola" value={aktywnyWatek.rola} />

                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="w-full sm:w-[270px]">
                    <WybierakDaty
                      nazwaPola="dataWydarzenia"
                      wartoscKontrolowana={dataWiadomosci}
                      onChange={setDataWiadomosci}
                      placeholder={
                        aktywnyWatek.dataWydarzenia
                          ? `Zmień termin (${dataDluga(aktywnyWatek.dataWydarzenia)})`
                          : "Zaznacz termin wydarzenia..."
                      }
                      kompaktowyTrigger
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                  <textarea
                    name="tresc"
                    value={tresc}
                    onChange={(e) => setTresc(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (tresc.trim() && !czeka) {
                          formRef.current?.requestSubmit();
                        }
                      }
                    }}
                    required
                    rows={2}
                    maxLength={2000}
                    placeholder="Napisz wiadomość... (Enter wysyła, Shift+Enter nowa linia)"
                    className="grow resize-none border border-[#D9CCC2] focus:border-[#241C2B] focus:outline-none rounded-[12px] px-3.5 py-2.5 text-[14.5px] leading-[1.5] text-[#241C2B] bg-[#FBF7F4]"
                  />
                  <button
                    type="submit"
                    disabled={czeka || tresc.trim().length === 0}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-55 text-[#241C2B] font-bold text-[14.5px] border-0 cursor-pointer shrink-0 transition-colors"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>{czeka ? "Wysyłanie..." : "Wyślij"}</span>
                  </button>
                </div>
              </form>
            </section>
          ) : null}
        </div>
      )}
    </main>
  );
}
