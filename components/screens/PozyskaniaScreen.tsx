"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { BladPola, idBledu, maBlad } from "@/components/BladPola";
import { KomunikatFormularza } from "@/components/KomunikatFormularza";
import { PoleMiejscowosci } from "@/components/PoleMiejscowosci";
import { dataDluga } from "@/content/format";
import { pobierzKategorie } from "@/content/kategorie";
import { OKAZJE } from "@/content/okazje";
import { pobierzRodzajeLokali } from "@/content/rodzaje-lokali";
import { dodajPozyskanieAkcja, zmienPozyskanieAkcja } from "@/lib/akcje/pozyskania";
import type { PozyskanieDlaModeratora } from "@/lib/db/queries/pozyskania";
import type { StatusPozyskania } from "@/lib/db/schema/pozyskania";
import { STAN_POCZATKOWY, type StanFormularza, wartoscPola } from "@/lib/formularze";
import { odnosnikMailto, type Szkic, szkicPowiadomienia } from "@/lib/pozyskania/szkic-maila";

interface PozyskaniaScreenProps {
  pozyskania: readonly PozyskanieDlaModeratora[];
  /** Adres serwisu do linków w mailach. Z serwera, bo zależy od środowiska. */
  adresSerwisu: string;
}

const ETYKIETA: Record<StatusPozyskania, string> = {
  nowe: "Do publikacji",
  opublikowane: "W katalogu",
  usuniete: "Usunięte na prośbę firmy",
  wstrzymane: "Wstrzymane",
};

/** Kolejność filtrów: najpierw to, co wymaga ruchu moderatora. */
const KOLEJNOSC: StatusPozyskania[] = ["nowe", "opublikowane", "usuniete", "wstrzymane"];

const KLASA_POLA =
  "text-[15px] text-[#241C2B] bg-white border-[1.5px] border-[#D9CCC2] rounded-[10px] px-3.5 py-2.5 w-full box-border";
const KLASA_ETYKIETY = "block text-[13px] font-semibold text-[#3E3344] mb-1";
const KLASA_PRZYCISKU =
  "text-[14px] font-bold text-[#241C2B] bg-[#F0A62E] hover:bg-[#e29922] disabled:opacity-60 border-0 rounded-[10px] px-5 py-2.5 cursor-pointer";
const KLASA_PRZYCISKU_DRUGIEGO =
  "text-[14px] font-semibold text-[#3E3344] bg-white border border-[#D9CCC2] hover:bg-[#F2E9E2] disabled:opacity-60 rounded-[10px] px-4 py-2.5 cursor-pointer";

export function PozyskaniaScreen({ pozyskania, adresSerwisu }: PozyskaniaScreenProps) {
  const [stanDodania, akcjaDodania, czekaDodanie] = useActionState(
    dodajPozyskanieAkcja,
    STAN_POCZATKOWY,
  );
  const [stanZmiany, akcjaZmiany, czekaZmiana] = useActionState(
    zmienPozyskanieAkcja,
    STAN_POCZATKOWY,
  );
  const [filtr, setFiltr] = useState<StatusPozyskania | "wszystkie">("wszystkie");
  const [formularzOtwarty, setFormularzOtwarty] = useState(false);

  const liczniki = useMemo(() => {
    const wynik = new Map<StatusPozyskania, number>();
    for (const p of pozyskania) wynik.set(p.status, (wynik.get(p.status) ?? 0) + 1);
    return wynik;
  }, [pozyskania]);

  const widoczne = useMemo(() => {
    const lista = filtr === "wszystkie" ? pozyskania : pozyskania.filter((p) => p.status === filtr);
    return [...lista].sort((a, b) => KOLEJNOSC.indexOf(a.status) - KOLEJNOSC.indexOf(b.status));
  }, [pozyskania, filtr]);

  return (
    <div className="w-full max-w-[1160px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <section className="px-6 sm:px-12 pt-10 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="m-0 mb-2 font-fraunces font-normal text-[34px] sm:text-[42px] tracking-tight">
              Pozyskania
            </h1>
            <p className="m-0 text-[16px] leading-[1.6] text-[#3E3344] max-w-[68ch]">
              Firmy z publicznych ogłoszeń, publikowane od razu jako gotowa oferta. Po publikacji
              wysyłasz firmie mail z kontakt@goscinnie.pl: link do profilu i do strony, z której
              może przejąć wpis albo go usunąć.
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/moderacja" className={KLASA_PRZYCISKU_DRUGIEGO}>
              Centrum moderacji
            </Link>
            <button
              type="button"
              onClick={() => setFormularzOtwarty((o) => !o)}
              className={KLASA_PRZYCISKU}
            >
              {formularzOtwarty ? "Zamknij formularz" : "+ Dodaj firmę z ogłoszenia"}
            </button>
          </div>
        </div>

        {formularzOtwarty ? (
          <FormularzPozyskania stan={stanDodania} akcja={akcjaDodania} czeka={czekaDodanie} />
        ) : (
          <KomunikatFormularza stan={stanDodania} />
        )}

        <div className="flex flex-wrap gap-2 border-b border-[#E2D5CA] pb-3 my-6">
          <PrzyciskFiltra
            aktywny={filtr === "wszystkie"}
            onClick={() => setFiltr("wszystkie")}
            etykieta={`Wszystkie (${pozyskania.length})`}
          />
          {KOLEJNOSC.map((status) => (
            <PrzyciskFiltra
              key={status}
              aktywny={filtr === status}
              onClick={() => setFiltr(status)}
              etykieta={`${ETYKIETA[status]} (${liczniki.get(status) ?? 0})`}
            />
          ))}
        </div>

        <KomunikatFormularza stan={stanZmiany} />

        {pozyskania.length === 0 ? (
          <p className="m-0 mt-6 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] text-[#6A5C70]">
            Nie ma jeszcze żadnych pozyskań. Kliknij „Dodaj firmę z ogłoszenia” i wklej link do
            ogłoszenia, albo wgraj plik poleceniem <code>pnpm import:pozyskania</code>.
          </p>
        ) : widoczne.length === 0 ? (
          <p className="m-0 mt-6 rounded-[18px] border border-dashed border-[#D9CCC2] bg-white p-8 text-center text-[15px] text-[#6A5C70]">
            W tym stanie nie ma żadnego wpisu. Wybierz inny filtr powyżej.
          </p>
        ) : (
          <ul className="m-0 mt-6 list-none p-0 flex flex-col gap-4">
            {widoczne.map((p) => (
              <KartaPozyskania
                key={p.id}
                p={p}
                adresSerwisu={adresSerwisu}
                akcja={akcjaZmiany}
                czeka={czekaZmiana}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function KartaPozyskania({
  p,
  adresSerwisu,
  akcja,
  czeka,
}: {
  p: PozyskanieDlaModeratora;
  adresSerwisu: string;
  akcja: (dane: FormData) => void;
  czeka: boolean;
}) {
  const adresZarzadzania = `${adresSerwisu}/podglad/${p.token}`;
  const szkic: Szkic | null =
    p.status === "opublikowane" && p.slugFirmy
      ? szkicPowiadomienia(p, {
          profil: `${adresSerwisu}/f/${p.slugFirmy}`,
          impreza: p.slugImprezy ? `${adresSerwisu}/imprezy/${p.slugImprezy}` : null,
          zarzadzanie: adresZarzadzania,
        })
      : null;

  return (
    <li className="border border-[#E2D5CA] rounded-[18px] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h2 className="m-0 font-fraunces font-normal text-[22px]">{p.nazwaFirmy}</h2>
        <span className="text-[13px] font-semibold rounded-full px-3 py-1 bg-[#F2E9E2] text-[#3E3344]">
          {ETYKIETA[p.status]}
        </span>
      </div>
      <p className="m-0 mb-3 text-[14px] text-[#6A5C70]">
        {p.miejscowosc} · {p.kategoria}
        {p.imprezaNazwa && p.imprezaData ? ` · ${p.imprezaNazwa}, ${dataDluga(p.imprezaData)}` : ""}
        {` · zdjęć: ${p.liczbaZdjec}`}
      </p>
      <p className="m-0 mb-3 text-[14px] flex flex-wrap gap-x-4 gap-y-1">
        <a href={p.zrodloUrl} target="_blank" rel="noreferrer" className="underline text-[#3E3344]">
          Źródło ogłoszenia
        </a>
        {p.slugFirmy && p.status === "opublikowane" ? (
          <Link href={`/f/${p.slugFirmy}`} className="underline text-[#3E3344]">
            Profil w katalogu
          </Link>
        ) : null}
        {p.slugImprezy && p.status === "opublikowane" ? (
          <Link href={`/imprezy/${p.slugImprezy}`} className="underline text-[#3E3344]">
            Impreza
          </Link>
        ) : null}
        {p.status !== "nowe" && p.status !== "wstrzymane" ? (
          <a
            href={adresZarzadzania}
            target="_blank"
            rel="noreferrer"
            className="underline text-[#3E3344]"
          >
            Strona dla firmy
          </a>
        ) : null}
        <span className="text-[#6A5C70]">
          {p.email ?? "brak adresu e-mail, znajdź go w źródle"}
          {p.telefon ? ` · ${p.telefon}` : ""}
        </span>
      </p>

      {p.status === "usuniete" ? (
        <p className="m-0 mb-3 text-[14px] text-[#3E3344] bg-[#FEF4E4] rounded-[10px] p-3.5">
          Firma poprosiła o usunięcie
          {p.usunietoO ? ` ${p.usunietoO.toLocaleDateString("pl-PL")}` : ""}. Profil jest zawieszony
          i nie pojawia się w katalogu. Nie piszemy do niej ponownie.
          {p.uwagiFirmy ? ` Uwagi: ${p.uwagiFirmy}` : ""}
        </p>
      ) : null}
      {p.status === "opublikowane" && p.wyslanoO ? (
        <p className="m-0 mb-3 text-[14px] text-[#6A5C70]">
          Mail wysłany {p.wyslanoO.toLocaleDateString("pl-PL")}.
        </p>
      ) : null}

      {szkic ? <SzkicMaila szkic={szkic} adresat={p.email} /> : null}

      <div className="flex flex-wrap gap-3 mt-4">
        {p.status === "nowe" ? (
          <PrzyciskAkcji id={p.id} akcja="opublikuj" onAction={akcja} czeka={czeka} glowny>
            {czeka ? "Publikuję..." : "Opublikuj w katalogu"}
          </PrzyciskAkcji>
        ) : null}
        {p.status === "opublikowane" && !p.wyslanoO ? (
          <PrzyciskAkcji id={p.id} akcja="oznacz-wyslane" onAction={akcja} czeka={czeka} glowny>
            Mail wysłany
          </PrzyciskAkcji>
        ) : null}
        {p.status === "nowe" ? (
          <PrzyciskAkcji id={p.id} akcja="wstrzymaj" onAction={akcja} czeka={czeka}>
            Wstrzymaj
          </PrzyciskAkcji>
        ) : null}
        {p.status === "wstrzymane" ? (
          <PrzyciskAkcji id={p.id} akcja="przywroc" onAction={akcja} czeka={czeka}>
            Przywróć
          </PrzyciskAkcji>
        ) : null}
      </div>
    </li>
  );
}

function SzkicMaila({ szkic, adresat }: { szkic: Szkic; adresat: string | null }) {
  const [skopiowano, setSkopiowano] = useState(false);
  const [bladKopii, setBladKopii] = useState(false);

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(`${szkic.temat}\n\n${szkic.tresc}`);
      setSkopiowano(true);
      setBladKopii(false);
    } catch {
      setBladKopii(true);
    }
  }

  return (
    <details className="rounded-[12px] border border-[#E2D5CA] bg-[#FBF7F4] p-4">
      <summary className="cursor-pointer text-[14px] font-semibold text-[#3E3344]">
        Szkic maila: {szkic.temat}
      </summary>
      <textarea
        readOnly
        value={szkic.tresc}
        rows={14}
        aria-label="Treść maila"
        className={`${KLASA_POLA} mt-3 font-mono text-[13px]`}
      />
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button type="button" onClick={kopiuj} className={KLASA_PRZYCISKU_DRUGIEGO}>
          {skopiowano ? "Skopiowano" : "Kopiuj temat i treść"}
        </button>
        <a href={odnosnikMailto(adresat, szkic)} className={KLASA_PRZYCISKU_DRUGIEGO}>
          Otwórz w poczcie
        </a>
        {bladKopii ? (
          <span role="alert" className="text-[13px] text-[#A33B12]">
            Przeglądarka nie pozwoliła skopiować. Zaznacz tekst ręcznie.
          </span>
        ) : null}
      </div>
    </details>
  );
}

function PrzyciskAkcji({
  id,
  akcja,
  onAction,
  czeka,
  glowny = false,
  children,
}: {
  id: string;
  akcja: "oznacz-wyslane" | "opublikuj" | "wstrzymaj" | "przywroc";
  onAction: (dane: FormData) => void;
  czeka: boolean;
  glowny?: boolean;
  children: React.ReactNode;
}) {
  return (
    <form action={onAction}>
      <input type="hidden" name="pozyskanieId" value={id} />
      <input type="hidden" name="akcja" value={akcja} />
      <button
        type="submit"
        disabled={czeka}
        className={glowny ? KLASA_PRZYCISKU : KLASA_PRZYCISKU_DRUGIEGO}
      >
        {children}
      </button>
    </form>
  );
}

function PrzyciskFiltra({
  aktywny,
  onClick,
  etykieta,
}: {
  aktywny: boolean;
  onClick: () => void;
  etykieta: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-[14px] font-semibold rounded-[10px] px-4 py-2 border cursor-pointer transition-colors ${
        aktywny
          ? "bg-[#241C2B] text-white border-[#241C2B]"
          : "bg-white text-[#3E3344] border-[#D9CCC2] hover:bg-[#F2E9E2]"
      }`}
    >
      {etykieta}
    </button>
  );
}

function Pole({
  stan,
  nazwa,
  etykieta,
  typ = "text",
  podpowiedz,
}: {
  stan: StanFormularza;
  nazwa: string;
  etykieta: string;
  typ?: string;
  podpowiedz?: string;
}) {
  const id = `poz-${nazwa}`;
  return (
    <div>
      <label htmlFor={id} className={KLASA_ETYKIETY}>
        {etykieta}
      </label>
      <input
        id={id}
        name={nazwa}
        type={typ}
        defaultValue={wartoscPola(stan, nazwa)}
        placeholder={podpowiedz}
        aria-invalid={maBlad(stan, nazwa)}
        aria-describedby={maBlad(stan, nazwa) ? idBledu(nazwa) : undefined}
        className={KLASA_POLA}
      />
      <BladPola stan={stan} pole={nazwa} />
    </div>
  );
}

function PoleTekstowe({
  stan,
  nazwa,
  etykieta,
  wiersze = 4,
  podpowiedz,
}: {
  stan: StanFormularza;
  nazwa: string;
  etykieta: string;
  wiersze?: number;
  podpowiedz?: string;
}) {
  const id = `poz-${nazwa}`;
  return (
    <div>
      <label htmlFor={id} className={KLASA_ETYKIETY}>
        {etykieta}
      </label>
      <textarea
        id={id}
        name={nazwa}
        rows={wiersze}
        defaultValue={wartoscPola(stan, nazwa)}
        placeholder={podpowiedz}
        aria-invalid={maBlad(stan, nazwa)}
        aria-describedby={maBlad(stan, nazwa) ? idBledu(nazwa) : undefined}
        className={KLASA_POLA}
      />
      <BladPola stan={stan} pole={nazwa} />
    </div>
  );
}

function FormularzPozyskania({
  stan,
  akcja,
  czeka,
}: {
  stan: StanFormularza;
  akcja: (dane: FormData) => void;
  czeka: boolean;
}) {
  const rodzajeLokali = useMemo(() => pobierzRodzajeLokali(), []);
  const kategorieUslug = useMemo(() => pobierzKategorie(), []);

  return (
    <div className="max-w-[760px] border border-[#E2D5CA] rounded-[18px] bg-white p-6 sm:p-8">
      <p className="m-0 mb-5 text-[15px] text-[#6A5C70]">
        Przepisz dane wiernie z ogłoszenia, nic nie dopisujemy od siebie. Po zapisaniu wpis od razu
        trafia do katalogu.
      </p>
      <KomunikatFormularza stan={stan} />
      <form action={akcja} className="flex flex-col gap-4 mt-4">
        <Pole
          stan={stan}
          nazwa="zrodloUrl"
          etykieta="Link do ogłoszenia"
          typ="url"
          podpowiedz="https://..."
        />
        <Pole stan={stan} nazwa="nazwaFirmy" etykieta="Nazwa firmy" />

        <div>
          <label htmlFor="poz-kategoria" className={KLASA_ETYKIETY}>
            Kategoria
          </label>
          <select
            id="poz-kategoria"
            name="kategoria"
            defaultValue={wartoscPola(stan, "kategoria") || "restauracja"}
            className={KLASA_POLA}
          >
            <optgroup label="Lokale">
              {rodzajeLokali.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.nazwa}
                </option>
              ))}
            </optgroup>
            <optgroup label="Usługodawcy">
              {kategorieUslug.map((k) => (
                <option key={k.slug} value={k.slug}>
                  {k.nazwa}
                </option>
              ))}
            </optgroup>
          </select>
          <BladPola stan={stan} pole="kategoria" />
        </div>

        <div>
          <PoleMiejscowosci
            nazwaPola="miejscowosc"
            nazwaPolaId="cityId"
            wartoscPoczatkowa={wartoscPola(stan, "miejscowosc")}
            idPoczatkowe={wartoscPola(stan, "cityId")}
            klasaEtykiety={KLASA_ETYKIETY}
            klasaPola={KLASA_POLA}
          />
          <BladPola stan={stan} pole="cityId" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Pole stan={stan} nazwa="adres" etykieta="Adres (opcjonalnie)" />
          <Pole stan={stan} nazwa="email" etykieta="E-mail firmy" typ="email" />
          <Pole stan={stan} nazwa="telefon" etykieta="Telefon (opcjonalnie)" />
          <Pole stan={stan} nazwa="www" etykieta="Strona www (opcjonalnie)" typ="url" />
        </div>

        <PoleTekstowe
          stan={stan}
          nazwa="opisFirmy"
          etykieta="Opis firmy, słowami z ogłoszenia"
          wiersze={5}
        />

        <fieldset className="border border-[#E2D5CA] rounded-[12px] p-4 flex flex-col gap-4">
          <legend className="text-[14px] font-semibold px-1">
            Impreza z ogłoszenia (zostaw puste, jeśli to sam lokal)
          </legend>
          <Pole stan={stan} nazwa="imprezaNazwa" etykieta="Nazwa imprezy" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="poz-okazja" className={KLASA_ETYKIETY}>
                Okazja
              </label>
              <select
                id="poz-okazja"
                name="okazja"
                defaultValue={wartoscPola(stan, "okazja")}
                className={KLASA_POLA}
              >
                <option value="">Brak imprezy</option>
                {OKAZJE.map((o) => (
                  <option key={o.slug} value={o.slug}>
                    {o.nazwa}
                  </option>
                ))}
              </select>
              <BladPola stan={stan} pole="okazja" />
            </div>
            <Pole stan={stan} nazwa="imprezaData" etykieta="Data" typ="date" />
            <Pole stan={stan} nazwa="imprezaGodzinaOd" etykieta="Początek" typ="time" />
            <Pole
              stan={stan}
              nazwa="imprezaGodzinaDo"
              etykieta="Koniec (puste, gdy po północy)"
              typ="time"
            />
            <Pole stan={stan} nazwa="imprezaCena" etykieta="Cena za osobę (zł)" typ="number" />
          </div>
          <PoleTekstowe stan={stan} nazwa="imprezaOpis" etykieta="Opis imprezy" wiersze={5} />
        </fieldset>

        <PoleTekstowe
          stan={stan}
          nazwa="zdjecia"
          etykieta="Adresy zdjęć w źródle, jeden w linii (tylko dla moderatora, nie trafiają do katalogu)"
          wiersze={4}
        />

        <button type="submit" disabled={czeka} className={`${KLASA_PRZYCISKU} self-start`}>
          {czeka ? "Publikuję..." : "Dodaj i opublikuj"}
        </button>
      </form>
    </div>
  );
}
