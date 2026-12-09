/**
 * Licznik przejść z profilu na stronę lokalu.
 *
 * Reguła biznesowa: każde przejście podbija licznik tej firmy, tego celu
 * i tego dnia o jeden, bez zapisywania czegokolwiek o człowieku, który
 * kliknął. Na tej liczbie ma stanąć rozmowa o abonamencie, więc musi być
 * prawdziwa w trzech miejscach naraz:
 *
 *   - rośnie, zamiast zakładać nowy wiersz przy drugim kliknięciu
 *   - nie daje się podbić w cudzy licznik przez dopisanie cudzej imprezy
 *   - nie prowadzi donikąd indziej niż tam, gdzie wskazuje baza
 *
 * Trzecie jest barierą bezpieczeństwa, nie wygodą: endpoint, który
 * przekierowuje tam, gdzie każe mu parametr, pozwala rozsyłać linki
 * `goscinnie.pl/wyjscie/...` prowadzące dokądkolwiek, firmowane naszą domeną.
 */
import { and, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pobierzImprezyLokalu } from "@/lib/db/queries/imprezy";
import {
  pobierzAdresPrzejscia,
  podsumujPrzejscia,
  zapiszPrzejscie,
} from "@/lib/db/queries/przejscia";
import { companies } from "@/lib/db/schema/katalog";
import { przejscia } from "@/lib/db/schema/przejscia";
import { NiezaimplementowanaGalazUprawnien, type Widz } from "@/lib/permissions";

const ANONIM: Widz = { rodzaj: "anonim" };

/** Lokal z pozyskania, czyli jedyny, który dziś ma adres strony w bazie. */
const LOKAL_Z_POZYSKANIA = "lokal-z-noclegiem";

async function idFirmy(slug: string): Promise<string> {
  const [wiersz] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.slug, slug))
    .limit(1);
  if (!wiersz) throw new Error(`Zasiew nie ma firmy ${slug}.`);
  return wiersz.id;
}

async function licznik(companyId: string, cel: string): Promise<number> {
  const [wiersz] = await db
    .select({ ile: przejscia.ile })
    .from(przejscia)
    .where(
      and(
        eq(przejscia.companyId, companyId),
        eq(przejscia.cel, cel as "strona"),
        sql`${przejscia.eventId} is null`,
        sql`${przejscia.dzien} = current_date`,
      ),
    )
    .limit(1);
  return wiersz?.ile ?? 0;
}

describe("licznik przejść", () => {
  let firmaId: string;

  beforeEach(async () => {
    firmaId = await idFirmy(LOKAL_Z_POZYSKANIA);
    await db.delete(przejscia).where(eq(przejscia.companyId, firmaId));
  });

  it("drugie przejście tego samego dnia podbija licznik, a nie zakłada drugiego wiersza", async () => {
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });

    expect(await licznik(firmaId, "strona")).toBe(3);

    const wiersze = await db
      .select({ id: przejscia.id })
      .from(przejscia)
      .where(and(eq(przejscia.companyId, firmaId), sql`${przejscia.eventId} is null`));
    expect(wiersze).toHaveLength(1);
  });

  it("różne cele liczą się osobno", async () => {
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "telefon" });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "telefon" });

    expect(await licznik(firmaId, "strona")).toBe(1);
    expect(await licznik(firmaId, "telefon")).toBe(2);
  });

  it("przejście z karty imprezy nie miesza się z przejściem z profilu", async () => {
    const [impreza] = await pobierzImprezyLokalu(ANONIM, LOKAL_Z_POZYSKANIA);
    if (!impreza) throw new Error("Zasiew nie ma imprezy przy lokalu z pozyskania.");

    const adres = await pobierzAdresPrzejscia(ANONIM, LOKAL_Z_POZYSKANIA, "impreza", impreza.slug);
    if (!adres) throw new Error("Lokal z pozyskania nie ma adresu strony.");
    expect(adres.eventId).not.toBeNull();

    await zapiszPrzejscie(ANONIM, {
      companyId: adres.companyId,
      eventId: adres.eventId,
      cel: "impreza",
    });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });

    // Wiersz imprezy i wiersz profilu to dwa różne wiersze.
    const wszystkie = await db
      .select({ eventId: przejscia.eventId, ile: przejscia.ile })
      .from(przejscia)
      .where(eq(przejscia.companyId, firmaId));
    expect(wszystkie).toHaveLength(2);
    expect(wszystkie.filter((w) => w.eventId !== null)).toHaveLength(1);
  });

  it("impreza spoza tego lokalu nie trafia do jego licznika", async () => {
    /*
     * Instancja pozytywna jest wyżej: tamta impreza należy do tego lokalu
     * i daje `eventId`. Tutaj slug jest prawdziwy, ale cudzy, więc musi
     * dać `null`, a nie identyfikator. Bez tego dałoby się dopisywać
     * przejścia pod cudzą imprezę i zepsuć jedyną liczbę, na której stoi
     * rozmowa o abonamencie.
     */
    const adres = await pobierzAdresPrzejscia(
      ANONIM,
      LOKAL_Z_POZYSKANIA,
      "impreza",
      "zasiew-impreza-widoczna",
    );
    if (!adres) throw new Error("Lokal z pozyskania nie ma adresu strony.");
    expect(adres.eventId).toBeNull();
  });
});

describe("adres przejścia", () => {
  it("pochodzi z bazy i jest adresem http albo https", async () => {
    const adres = await pobierzAdresPrzejscia(ANONIM, LOKAL_Z_POZYSKANIA, "strona");
    if (!adres) throw new Error("Lokal z pozyskania nie ma adresu strony.");
    expect(adres.adres).toMatch(/^https?:\/\//);
  });

  it("lokal bez podanej strony nie ma dokąd przechodzić", async () => {
    // firma-1 dodała się sama: w `pozyskania` nie ma po niej śladu, więc
    // nie ma skąd wziąć adresu. To jest dziura w modelu, nie w tej funkcji.
    expect(await pobierzAdresPrzejscia(ANONIM, "firma-1", "strona")).toBeNull();
  });

  it("nieistniejący lokal nie daje adresu", async () => {
    expect(await pobierzAdresPrzejscia(ANONIM, "nie-ma-takiego-lokalu", "strona")).toBeNull();
  });

  it("odmawia widzowi, którego gałąź uprawnień nie istnieje", async () => {
    const nieznany = { rodzaj: "kosmita" } as unknown as Widz;
    await expect(pobierzAdresPrzejscia(nieznany, LOKAL_Z_POZYSKANIA, "strona")).rejects.toThrow(
      NiezaimplementowanaGalazUprawnien,
    );
  });
});

describe("podsumowanie przejść dla panelu firmy", () => {
  it("firma widzi własne liczby, a nie cudze", async () => {
    const firmaId = await idFirmy(LOKAL_Z_POZYSKANIA);
    await db.delete(przejscia).where(eq(przejscia.companyId, firmaId));
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });
    await zapiszPrzejscie(ANONIM, { companyId: firmaId, cel: "strona" });

    const swoje: Widz = {
      rodzaj: "firma",
      userId: "nieistotny",
      companyId: firmaId,
      abonament: true,
    };
    const podsumowanie = await podsumujPrzejscia(swoje, firmaId);
    expect(podsumowanie).toEqual([{ cel: "strona", ile: 2 }]);

    // Ta sama firma pytana przez kogoś innego: anonim i obca firma nic nie dostają.
    expect(await podsumujPrzejscia(ANONIM, firmaId)).toEqual([]);
    const obca: Widz = {
      rodzaj: "firma",
      userId: "nieistotny",
      companyId: await idFirmy("firma-1"),
      abonament: true,
    };
    expect(await podsumujPrzejscia(obca, firmaId)).toEqual([]);
  });
});
