/**
 * Droga firmy: imprezy po dodaniu, profil po przejęciu, zgoda przed zaproszeniem.
 *
 * Każda bariera ma swój przypadek. Instancja pozytywna stoi przed negatywną,
 * żeby funkcja odmawiająca wszystkim nie przeszła.
 *
 * Wymaga działającej bazy z zasiewem: pnpm db:up && pnpm db:reset.
 */
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  pobierzImpreze,
  pobierzImprezy,
  pobierzImprezyFirmy,
  pobierzImprezyLokalu,
  utworzImpreze,
  wycofajImpreze,
  zmienImpreze,
} from "@/lib/db/queries/imprezy";
import { pobierzFirmeKatalogu } from "@/lib/db/queries/katalog";
import { dodajZdjecie } from "@/lib/db/queries/zdjecia";
import { events } from "@/lib/db/schema/imprezy";
import { companies, companyMembers, companyPhotos } from "@/lib/db/schema/katalog";
import { moderationSubmissions } from "@/lib/db/schema/moderacja";
import { krokPoczatkowy, type SzkicKreatora } from "@/lib/kreator-krok";
import type { Widz } from "@/lib/permissions";
import { daneZaproszenia } from "@/lib/validators/zaproszenia";

const ANONIM: Widz = { rodzaj: "anonim" };
const BEZ_FILTROW = { okazja: null, miejscowosc: null, od: null, do: null };
type WidzFirmy = Widz & { rodzaj: "firma" };

const UTWORZONE: string[] = [];
const ZDJECIA: string[] = [];

afterAll(async () => {
  if (ZDJECIA.length > 0) await db.delete(companyPhotos).where(inArray(companyPhotos.id, ZDJECIA));
  if (UTWORZONE.length === 0) return;
  await db.delete(moderationSubmissions).where(inArray(moderationSubmissions.subjectId, UTWORZONE));
  await db.delete(events).where(inArray(events.id, UTWORZONE));
});

/** Dwa różne lokale z zasiewu, każdy z członkiem i widoczny w katalogu. */
async function dwaLokale(): Promise<[WidzFirmy & { slug: string }, WidzFirmy & { slug: string }]> {
  const wiersze = await db
    .select({ companyId: companies.id, slug: companies.slug, userId: companyMembers.userId })
    .from(companies)
    .innerJoin(companyMembers, eq(companyMembers.companyId, companies.id))
    .where(and(eq(companies.kind, "venue"), eq(companies.status, "active")))
    .orderBy(companies.slug);
  const [a, b] = wiersze.filter((w, i) => wiersze.findIndex((x) => x.slug === w.slug) === i);
  if (!a || !b) throw new Error("Zasiew nie ma dwóch aktywnych lokali z członkiem.");
  const widz = (w: typeof a) => ({ rodzaj: "firma" as const, abonament: true, ...w });
  return [widz(a), widz(b)];
}

function dane(nazwa: string, zaIle = 50) {
  const data = new Date();
  data.setDate(data.getDate() + zaIle);
  return {
    nazwa,
    okazja: "urodziny",
    innaOkazja: null,
    data: data.toISOString().slice(0, 10),
    godzinaOd: "20:00",
    godzinaDo: null,
    cenaBiletu: 9000,
    opis: "Opis imprezy założonej przez test integracyjny, wystarczająco długi.",
    dlaDoroslych: false,
  };
}

async function dodaj(widz: WidzFirmy, nazwa: string, zaIle?: number) {
  const wynik = await utworzImpreze(widz, widz.companyId, dane(nazwa, zaIle));
  if (!wynik.ok) throw new Error(`Nie dodano imprezy: ${wynik.powod}`);
  UTWORZONE.push(wynik.dane.id);
  await db.insert(moderationSubmissions).values({
    subjectKind: "event",
    subjectId: wynik.dane.id,
    status: "approved",
    decidedAt: new Date(),
  });
  return wynik.dane;
}

/** Cztery publiczne i jedno panelowe miejsce, w których imprezę widać. */
async function gdzieWidac(widz: WidzFirmy & { slug: string }, slug: string) {
  const panel = await pobierzImprezyFirmy(widz, widz.companyId);
  const profil = await pobierzFirmeKatalogu(ANONIM, widz.slug);
  return {
    lista: (await pobierzImprezy(ANONIM, BEZ_FILTROW)).some((i) => i.slug === slug),
    adres: (await pobierzImpreze(ANONIM, slug)) !== null,
    lokal: (await pobierzImprezyLokalu(ANONIM, widz.slug)).some((i) => i.slug === slug),
    panel: panel.ok && panel.dane.some((i) => i.slug === slug),
    profil,
  };
}

describe("ta sama impreza nie wchodzi drugi raz", () => {
  it("odmawia tej samej nazwy w tym dniu, przyjmuje inny dzień i inny lokal", async () => {
    const [a, b] = await dwaLokale();
    await dodaj(a, "Droga: bal podwójny");

    const drugi = await utworzImpreze(a, a.companyId, dane("DROGA: Bal podwójny"));
    expect(drugi).toEqual({ ok: false, powod: "juz-istnieje" });

    const innyDzien = await utworzImpreze(a, a.companyId, dane("Droga: bal podwójny", 51));
    const innyLokal = await utworzImpreze(b, b.companyId, dane("Droga: bal podwójny"));
    for (const w of [innyDzien, innyLokal]) {
      expect(w.ok).toBe(true);
      if (w.ok) UTWORZONE.push(w.dane.id);
    }
  });
});

describe("poprawianie imprezy", () => {
  it("lokal zmienia swoją, a slug zostaje", async () => {
    const [a] = await dwaLokale();
    const impreza = await dodaj(a, "Droga: przed poprawką");

    const wynik = await zmienImpreze(a, a.companyId, impreza.id, dane("Droga: po poprawce"));

    expect(wynik).toEqual({ ok: true, dane: impreza });
    expect((await pobierzImpreze(ANONIM, impreza.slug))?.nazwa).toBe("Droga: po poprawce");
  });

  it("nie zmienia cudzej, ani przez swój, ani przez cudzy identyfikator firmy", async () => {
    const [a, b] = await dwaLokale();
    const impreza = await dodaj(a, "Droga: cudza do zmiany");

    const przezSwoj = await zmienImpreze(b, b.companyId, impreza.id, dane("Droga: przejęta"));
    const przezCudzy = await zmienImpreze(b, a.companyId, impreza.id, dane("Droga: przejęta"));

    expect(przezSwoj).toEqual({ ok: false, powod: "nie-znaleziono" });
    expect(przezCudzy).toEqual({ ok: false, powod: "brak-dostepu" });
    expect((await pobierzImpreze(ANONIM, impreza.slug))?.nazwa).toBe("Droga: cudza do zmiany");
  });
});

describe("wycofanie imprezy", () => {
  it("znika z listy, spod adresu, z profilu i z panelu, a wiersz zostaje", async () => {
    const [a] = await dwaLokale();
    // Jutro, więc to ona jest „najbliższą imprezą” na karcie lokalu.
    const impreza = await dodaj(a, "Droga: do wycofania", 1);
    const jutro = dane("x", 1).data;

    const przed = await gdzieWidac(a, impreza.slug);
    expect(przed).toMatchObject({ lista: true, adres: true, lokal: true, panel: true });
    expect(przed.profil?.najblizszaImpreza?.data).toBe(jutro);

    expect((await wycofajImpreze(a, a.companyId, impreza.id)).ok).toBe(true);

    const po = await gdzieWidac(a, impreza.slug);
    expect(po.lista, "lista zapowiedzi").toBe(false);
    expect(po.adres, "adres imprezy").toBe(false);
    expect(po.lokal, "imprezy lokalu").toBe(false);
    expect(po.panel, "panel firmy").toBe(false);
    expect(po.profil?.najblizszaImpreza?.data, "karta lokalu").not.toBe(jutro);
    expect(await db.select().from(events).where(eq(events.id, impreza.id))).toHaveLength(1);
  });

  it("obcy nie wycofa cudzej", async () => {
    const [a, b] = await dwaLokale();
    const impreza = await dodaj(a, "Droga: cudza do wycofania");

    expect((await wycofajImpreze(b, b.companyId, impreza.id)).ok).toBe(false);
    expect((await wycofajImpreze(b, a.companyId, impreza.id)).ok).toBe(false);
    expect(await pobierzImpreze(ANONIM, impreza.slug)).not.toBeNull();
  });
});

describe("zdjęcie imprezy", () => {
  it("lokal dodaje do swojej, a do cudzej nie", async () => {
    const [a, b] = await dwaLokale();
    const impreza = await dodaj(a, "Droga: ze zdjęciem");
    const plik = (klucz: string) => ({
      sciezka: `test/${klucz}.webp`,
      szerokosc: 800,
      wysokosc: 600,
      kluczWysylki: klucz,
    });

    const swoje = await dodajZdjecie(a, a.companyId, plik(crypto.randomUUID()), impreza.id);
    const cudze = await dodajZdjecie(b, b.companyId, plik(crypto.randomUUID()), impreza.id);

    expect(swoje.ok).toBe(true);
    if (swoje.ok) ZDJECIA.push(swoje.dane.id);
    expect(cudze).toEqual({ ok: false, powod: "brak-dostepu" });
  });
});

describe("kreator po publikacji", () => {
  /* Firma po przejęciu: opublikowana, bez NIP-u. */
  const szkic = {
    kategoria: "sala",
    nazwa: "Sala",
    opis: "Opis",
    cityId: "x",
    maNip: false,
    brakiSzczegolow: [],
  };
  const po = { ...szkic, opublikowany: true } as unknown as SzkicKreatora;
  const przed = { ...szkic, opublikowany: false } as unknown as SzkicKreatora;

  it("otwiera opublikowany profil na treści i zdjęciach, a szkic na pierwszym braku", () => {
    expect(krokPoczatkowy(null, przed, true)).toBe(4);
    expect(krokPoczatkowy(null, po, true)).toBe(3);
  });

  it("nie zabiera drogi do kroku wskazanego w adresie", () => {
    expect(krokPoczatkowy("4", po, true)).toBe(4);
  });
});

describe("zaproszenie wymaga śladu zgody", () => {
  const companyId = "7f9c2b1e-3a4d-4c5e-9f10-1a2b3c4d5e6f";

  it("przyjmuje opisaną zgodę, odrzuca brak i byle co", () => {
    expect(
      daneZaproszenia.safeParse({ companyId, zgoda: "telefon 28.12, kierownik sali" }).success,
    ).toBe(true);
    expect(daneZaproszenia.safeParse({ companyId }).success).toBe(false);
    expect(daneZaproszenia.safeParse({ companyId, zgoda: "tak       " }).success).toBe(false);
  });
});

describe("list do moderatora", () => {
  it("idzie na skrzynkę serwisu, a awaria poczty niczego nie przerywa", async () => {
    const { zawiadomModeratora } = await import("@/lib/poczta/zawiadom-moderatora");
    const { KONTAKT_EMAIL } = await import("@/lib/serwis");
    const poczta = await import("@/lib/poczta");
    const wyslij = vi.fn().mockResolvedValue(undefined);
    const szpieg = vi.spyOn(poczta, "pobierzNadawce").mockResolvedValue({ wyslij });

    await zawiadomModeratora("impreza");
    expect(wyslij).toHaveBeenCalledWith(expect.objectContaining({ do: KONTAKT_EMAIL }));

    wyslij.mockRejectedValueOnce(new Error("poczta leży"));
    await expect(zawiadomModeratora("przejecie")).resolves.toBeUndefined();
    szpieg.mockRestore();
  });
});
