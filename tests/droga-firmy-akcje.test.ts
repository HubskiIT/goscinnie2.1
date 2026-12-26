/**
 * Akcje serwerowe z drogi firmy: braki w kroku piątym, list do moderatora
 * i odświeżenie katalogu po decyzji.
 *
 * Zapytania są tu podstawione, bo sprawdzamy, co akcja robi z ich wynikiem.
 * Same zapytania mają testy na bazie.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STAN_POCZATKOWY } from "@/lib/formularze";

const stan = vi.hoisted(() => ({ status: "draft" }));
const list = vi.hoisted(() => vi.fn());
const uniewaznij = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({
  updateTag: uniewaznij,
  revalidatePath: vi.fn(),
  unstable_cache: (f: unknown) => f,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/widz", () => ({
  widzZZadania: async () => ({
    rodzaj: "firma",
    userId: "u",
    companyId: "c",
    abonament: true,
  }),
}));
vi.mock("@/lib/poczta/zawiadom-moderatora", () => ({ zawiadomModeratora: list }));
vi.mock("@/lib/db/queries/kreator", async (oryginal) => ({
  ...(await oryginal<object>()),
  pobierzSzkicFirmy: async () => ({ id: "c", status: stan.status }),
  sprawdzGotowoscSzkicu: async () => ({ ok: true, dane: { braki: [], brakiSzczegolow: [] } }),
  opublikujSzkic: async () => ({ ok: true }),
}));
vi.mock("@/lib/db/queries/szczegoly", async (oryginal) => ({
  ...(await oryginal<object>()),
  zapiszSzczegolyLokalu: async () => ({ ok: true }),
}));
vi.mock("@/lib/db/queries/imprezy", async (oryginal) => ({
  ...(await oryginal<object>()),
  utworzImpreze: async () => ({ ok: true, dane: { id: "e", slug: "s" } }),
}));
vi.mock("@/lib/db/queries/moderacja", async (oryginal) => ({
  ...(await oryginal<object>()),
  zglosDoModeracji: async () => ({ ok: true, dane: null }),
  rozstrzygnij: async () => ({ ok: true, dane: { subjectKind: "event", subjectId: "e" } }),
  pobierzAdresataDecyzji: async () => ({ ok: true, dane: null }),
}));

const { zapiszKrokSzczegolowLokalu, wyslijDoZatwierdzenia } = await import("@/lib/akcje/profil");
const { dodajImpreze } = await import("@/lib/akcje/imprezy");
const { rozstrzygnijZgloszenie } = await import("@/lib/akcje/moderacja");

function formularz(pola: Record<string, string>): FormData {
  const dane = new FormData();
  for (const [nazwa, wartosc] of Object.entries(pola)) dane.set(nazwa, wartosc);
  return dane;
}

beforeEach(() => {
  stan.status = "draft";
  list.mockClear();
  uniewaznij.mockClear();
});

describe("krok piąty mówi o brakach od razu", () => {
  it("szkic z brakami nie przechodzi dalej, opublikowana firma przechodzi", async () => {
    const szkic = await zapiszKrokSzczegolowLokalu(STAN_POCZATKOWY, new FormData());
    expect(szkic.status).toBe("bledy");
    expect(JSON.stringify(szkic)).toContain("Do publikacji brakuje jeszcze");

    stan.status = "active";
    const opublikowana = await zapiszKrokSzczegolowLokalu(STAN_POCZATKOWY, new FormData());
    expect(opublikowana.status).toBe("zapisano");
  });
});

describe("moderator dostaje list", () => {
  it("o nowej firmie, ale nie o poprawce opublikowanej", async () => {
    await wyslijDoZatwierdzenia(STAN_POCZATKOWY, new FormData());
    expect(list).toHaveBeenCalledWith("nowa-firma");

    list.mockClear();
    stan.status = "active";
    await wyslijDoZatwierdzenia(STAN_POCZATKOWY, new FormData());
    expect(list).not.toHaveBeenCalled();
  });

  it("o nowej imprezie", async () => {
    const za30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const wynik = await dodajImpreze(
      STAN_POCZATKOWY,
      formularz({
        nazwa: "Bal testowy",
        okazja: "urodziny",
        data: za30,
        godzinaOd: "20:00",
        wstep: "wolny",
        opis: "Opis imprezy wystarczająco długi, żeby przeszedł walidację formularza.",
      }),
    );
    expect(wynik.status).toBe("informacja");
    expect(list).toHaveBeenCalledWith("impreza");
  });
});

describe("decyzja moderatora", () => {
  it("unieważnia publiczną pamięć podręczną katalogu", async () => {
    await rozstrzygnijZgloszenie(
      STAN_POCZATKOWY,
      formularz({ zgloszenieId: "7f9c2b1e-3a4d-4c5e-9f10-1a2b3c4d5e6f", decyzja: "zgoda" }),
    );
    expect(uniewaznij).toHaveBeenCalledWith("katalog");
  });
});
