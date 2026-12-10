"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { CENNIK, cena, NAZWY_OKRESOW, NAZWY_PLANOW, type Okres, type Plan } from "@/content/cennik";
import type { KlasaCenowa } from "@/content/kategorie";
import { wyslijZamowienieAbonamentu } from "@/lib/akcje/formularze";
import { STAN_POCZATKOWY } from "@/lib/formularze";

export function ZamowienieAbonamentuScreen() {
  const [stanAbonamentu, akcjaAbonamentu] = useActionState(
    wyslijZamowienieAbonamentu,
    STAN_POCZATKOWY,
  );
  const [selectedClass, setSelectedClass] = useState<KlasaCenowa>("A");
  const [selectedPlan, setSelectedPlan] = useState<Plan>("pelny");
  const [period, setPeriod] = useState<Okres>("rok");
  const [agreed, setAgreed] = useState(true);

  /*
    Ceny z content/cennik.ts, a nie przepisane tutaj.

    Ten komponent miał własną tablicę kwot, skopiowaną ze specyfikacji
    z 3 października 2026. Nagłówek cennika deklaruje, że jest „jedynym
    miejscem z kwotami”, i to był rozjazd czekający na pierwszą podwyżkę:
    strona cennika pokazywałaby jedno, formularz zamówienia drugie, a mail
    z zamówieniem trzecie, bo serwer i tak liczy z cennika.
  */
  const cenaNetto = (klasa: KlasaCenowa, plan: Plan, okres: Okres) => cena(klasa, okres, plan);

  const netPrice = cenaNetto(selectedClass, selectedPlan, period);
  const vat = Math.round(netPrice * 0.23);
  const grossPrice = netPrice + vat;

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <main className="grow px-6 sm:px-12 md:px-[130px] pt-10 pb-16">
        <p className="m-0 mb-4 text-[14px] text-[#6A5C70]">
          <Link
            href="/cennik"
            className="text-[#6A5C70] hover:text-[#241C2B] bg-transparent border-0 cursor-pointer p-0"
          >
            Cennik dla firm
          </Link>{" "}
          &nbsp;›&nbsp; Zamówienie abonamentu
        </p>

        <div className="flex flex-col lg:flex-row gap-10 items-start">
          {/* Left Column: Form */}
          <div className="grow w-full">
            <h1 className="m-0 mb-2 font-fraunces font-normal text-[36px] sm:text-[44px] tracking-tight">
              Zamów abonament w Gościnnie
            </h1>
            <p className="m-0 mb-8 text-[16px] leading-[1.6] text-[#3E3344] max-w-[65ch]">
              Wybierz klasę, plan i okres rozliczenia. Odezwiemy się z fakturą i ustalimy termin
              publikacji. Na tym etapie nie pobieramy żadnej opłaty.
            </p>

            <form action={akcjaAbonamentu} className="space-y-6">
              {/* 1. Class & Plan Selection */}
              <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 shadow-xs">
                <h2 className="font-fraunces text-[22px] font-medium mb-4">
                  1. Branża i poziom planu
                </h2>

                <div className="mb-5">
                  <span
                    id="zamowienieabonamentuscreen-klasa-kategorii"
                    className="block text-[13px] font-bold text-[#6A5C70] uppercase tracking-wider mb-2"
                  >
                    Klasa kategorii
                  </span>
                  <fieldset
                    aria-labelledby="zamowienieabonamentuscreen-klasa-kategorii"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  >
                    {(["A", "B", "C"] as const).map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setSelectedClass(c)}
                        className={`text-left p-3.5 rounded-[12px] border cursor-pointer transition-all ${
                          selectedClass === c
                            ? "border-2 border-[#241C2B] bg-[#FBF7F4]"
                            : "border-[#E2D5CA] bg-white hover:border-[#241C2B]"
                        }`}
                      >
                        <div className="font-bold text-[14px]">Klasa {c}</div>
                        <div className="text-[12px] text-[#6A5C70]">
                          {CENNIK[c].etykieta.split("·")[1]?.trim() ?? CENNIK[c].etykieta}
                        </div>
                      </button>
                    ))}
                  </fieldset>
                </div>

                <div>
                  <span
                    id="zamowienieabonamentuscreen-plan-abonamentu"
                    className="block text-[13px] font-bold text-[#6A5C70] uppercase tracking-wider mb-2"
                  >
                    Plan abonamentu
                  </span>
                  <fieldset
                    aria-labelledby="zamowienieabonamentuscreen-plan-abonamentu"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  >
                    {(["start", "pelny", "wyrozniony"] as const).map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setSelectedPlan(p)}
                        className={`text-left p-3.5 rounded-[12px] border cursor-pointer transition-all ${
                          selectedPlan === p
                            ? "border-2 border-[#241C2B] bg-[#FBF7F4]"
                            : "border-[#E2D5CA] bg-white hover:border-[#241C2B]"
                        }`}
                      >
                        <div className="font-bold text-[15px] capitalize">{p}</div>
                        <div className="text-[12px] text-[#6A5C70]">
                          {p === "start"
                            ? "Podstawowy"
                            : p === "pelny"
                              ? "Najpopularniejszy"
                              : "Lider w powiecie"}
                        </div>
                      </button>
                    ))}
                  </fieldset>
                </div>
              </div>

              {/* 2. Billing Period Selection */}
              <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 shadow-xs">
                <h2 className="font-fraunces text-[22px] font-medium mb-4">2. Okres rozliczenia</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPeriod("miesiac")}
                    className={`text-left p-4 rounded-[14px] border cursor-pointer transition-all ${
                      period === "miesiac"
                        ? "border-2 border-[#241C2B] bg-[#FAF6F2]"
                        : "border-[#E2D5CA] bg-white hover:border-[#241C2B]"
                    }`}
                  >
                    <div className="font-bold text-[16px] mb-1">Miesiąc</div>
                    <div className="text-[20px] font-bold text-[#241C2B]">
                      {cenaNetto(selectedClass, selectedPlan, "miesiac")} zł
                    </div>
                    <div className="text-[12px] text-[#6A5C70] mt-1">odnawiany z karty</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriod("pol_roku")}
                    className={`text-left p-4 rounded-[14px] border cursor-pointer transition-all ${
                      period === "pol_roku"
                        ? "border-2 border-[#241C2B] bg-[#FAF6F2]"
                        : "border-[#E2D5CA] bg-white hover:border-[#241C2B]"
                    }`}
                  >
                    <div className="font-bold text-[16px] mb-1">Pół roku</div>
                    <div className="text-[20px] font-bold text-[#241C2B]">
                      {cenaNetto(selectedClass, selectedPlan, "pol_roku")} zł
                    </div>
                    <div className="text-[12px] text-[#6A5C70] mt-1">+20% vs baza roczna</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriod("rok")}
                    className={`text-left p-4 rounded-[14px] border cursor-pointer transition-all relative ${
                      period === "rok"
                        ? "border-2 border-[#241C2B] bg-[#FAF6F2]"
                        : "border-[#E2D5CA] bg-white hover:border-[#241C2B]"
                    }`}
                  >
                    <span className="absolute -top-2.5 right-3 text-[10px] font-bold uppercase bg-[#5E7360] text-white px-2 py-0.5 rounded-full">
                      Najtaniej
                    </span>
                    <div className="font-bold text-[16px] mb-1">Rok z góry</div>
                    <div className="text-[20px] font-bold text-[#241C2B]">
                      {cenaNetto(selectedClass, selectedPlan, "rok")} zł
                    </div>
                    <div className="text-[12px] text-[#5E7360] font-medium mt-1">
                      cena bazowa + gwarancja
                    </div>
                  </button>
                </div>
              </div>

              {/* 3. Company Details */}
              <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 shadow-xs">
                <h2 className="font-fraunces text-[22px] font-medium mb-4">
                  3. Dane firmy do faktury VAT
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
                  <div>
                    <label htmlFor="a-nip" className="block text-[#6A5C70] mb-1.5 font-medium">
                      NIP firmy
                    </label>
                    <input
                      id="a-nip"
                      name="a-nip"
                      type="text"
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] focus:border-[#241C2B] outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="a-nazwa" className="block text-[#6A5C70] mb-1.5 font-medium">
                      Nazwa pełna podmiotu
                    </label>
                    <input
                      id="a-nazwa"
                      name="a-nazwa"
                      type="text"
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] focus:border-[#241C2B] outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="a-ulica" className="block text-[#6A5C70] mb-1.5 font-medium">
                      Ulica i numer
                    </label>
                    <input
                      id="a-ulica"
                      name="a-ulica"
                      type="text"
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] focus:border-[#241C2B] outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="a-kod-miasto"
                      className="block text-[#6A5C70] mb-1.5 font-medium"
                    >
                      Kod pocztowy i miasto
                    </label>
                    <input
                      id="a-kod-miasto"
                      name="a-kod-miasto"
                      type="text"
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] focus:border-[#241C2B] outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="a-email" className="block text-[#6A5C70] mb-1.5 font-medium">
                      E-mail do faktury
                    </label>
                    <input
                      id="a-email"
                      name="a-email"
                      type="email"
                      className="w-full border border-[#D9CCC2] rounded-[10px] p-3 text-[#241C2B] focus:border-[#241C2B] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/*
                  Wybór klasy, planu i okresu jedzie z formularzem jako pola
                  ukryte. Wcześniej siedział wyłącznie w stanie Reacta, więc
                  serwer dostawał dane do faktury bez informacji, co ktoś
                  zamawia: zamówienie bez planu nie jest zamówieniem.
                */}
              <input type="hidden" name="a-klasa" value={selectedClass} />
              <input type="hidden" name="a-plan" value={selectedPlan} />
              <input type="hidden" name="a-okres" value={period} />

              {/*
                  Nie ma tu wyboru metody płatności i to jest świadome.
                  Nie pobieramy jeszcze pieniędzy, więc „karta albo BLIK”
                  byłoby pytaniem, na które nic nie odpowiada, a wybór karty
                  obiecywałby obciążenie, którego nie będzie.
                */}
              <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 shadow-xs">
                <h2 className="font-fraunces text-[22px] font-medium mb-3">4. Co dalej</h2>
                <p className="m-0 mb-4 text-[15px] leading-[1.6] text-[#3E3344]">
                  Po wysłaniu zamówienia odezwiemy się na podany adres, wystawimy fakturę i ustalimy
                  termin publikacji profilu. Na tym etapie nie pobieramy żadnej opłaty i nie prosimy
                  o dane karty.
                </p>

                <label className="flex items-start gap-3 cursor-pointer text-[14px] text-[#3E3344]">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    Zgadzam się na kontakt w sprawie tego zamówienia i na wystawienie faktury na
                    podane dane.
                  </span>
                </label>
              </div>

              <div className="mb-4">
                <KomunikatFormularza stan={stanAbonamentu} />
              </div>

              <button
                type="submit"
                disabled={!agreed}
                className="w-full text-[16px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-50 transition-colors border-0 rounded-[12px] p-4 cursor-pointer shadow-sm text-center"
              >
                Wyślij zamówienie na {grossPrice.toLocaleString("pl-PL")} zł brutto
              </button>
            </form>
          </div>

          {/* Right Column: Order Summary Sticky Card */}
          <aside className="w-full lg:w-[380px] shrink-0 sticky top-6">
            <div className="border border-[#E2D5CA] rounded-[20px] bg-white p-7 shadow-xs">
              <h3 className="font-fraunces text-[22px] font-medium mb-4 pb-3 border-b border-[#EFE5DD]">
                Podsumowanie zamówienia
              </h3>

              <div className="space-y-3 text-[14px] mb-5">
                <div className="flex justify-between">
                  <span className="text-[#6A5C70]">Klasa i plan:</span>
                  <strong className="text-[#241C2B]">
                    Klasa {selectedClass} · {NAZWY_PLANOW[selectedPlan]}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6A5C70]">Okres:</span>
                  <strong className="text-[#241C2B]">{NAZWY_OKRESOW[period]}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6A5C70]">Prowizja od umów:</span>
                  <strong className="text-[#5E7360]">0% zawsze</strong>
                </div>
              </div>

              <div className="border-t border-[#EFE5DD] pt-4 space-y-2 text-[14px] mb-5">
                <div className="flex justify-between text-[#6A5C70]">
                  <span>Wartość netto:</span>
                  <span>{netPrice.toLocaleString("pl-PL")} zł</span>
                </div>
                <div className="flex justify-between text-[#6A5C70]">
                  <span>VAT 23%:</span>
                  <span>{vat.toLocaleString("pl-PL")} zł</span>
                </div>
                <div className="flex justify-between text-[18px] font-bold text-[#241C2B] pt-2 border-t border-[#EFE5DD]">
                  <span>Do zapłaty brutto:</span>
                  <span>{grossPrice.toLocaleString("pl-PL")} zł</span>
                </div>
              </div>

              <div className="border border-[#E2D5CA] rounded-[12px] bg-[#FAF6F2] p-3.5 text-[12px] text-[#55485A] leading-[1.5]">
                Zamówienie nie jest płatnością. Fakturę wystawiamy po kontakcie, a profil
                publikujemy po jej opłaceniu. Prowizji od umów nie pobieramy nigdy.
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
