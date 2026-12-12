import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { type SekcjaWyszukiwan, wyszukiwania } from "@/lib/db/schema/wyszukiwania";
import { upewnijSieZeGalazUprawnienIstnieje, type Widz } from "@/lib/permissions";
import type { DaneWyszukiwania } from "@/lib/validators/wyszukiwania";

/**
 * Zwiększa dzienny licznik zapytań wyszukiwarki o jeden.
 *
 * Agregat dzienny zwiększany atomowo po stronie bazy, bez danych osobowych.
 */
export async function zapiszWyszukiwanie(widz: Widz, dane: DaneWyszukiwania): Promise<void> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "zapiszWyszukiwanie");

  await db
    .insert(wyszukiwania)
    .values({
      sekcja: dane.sekcja,
      fraza: dane.fraza,
      kategoria: dane.kategoria,
      okazja: dane.okazja,
      miejscowosc: dane.miejscowosc,
      maWyniki: dane.maWyniki,
      ile: 1,
    })
    .onConflictDoUpdate({
      target: [
        wyszukiwania.sekcja,
        wyszukiwania.fraza,
        wyszukiwania.kategoria,
        wyszukiwania.okazja,
        wyszukiwania.miejscowosc,
        wyszukiwania.maWyniki,
        wyszukiwania.dzien,
      ],
      set: { ile: sql`${wyszukiwania.ile} + 1` },
    });
}

export interface PodsumowanieWyszukiwania {
  sekcja: SekcjaWyszukiwan;
  fraza: string;
  kategoria: string;
  okazja: string;
  miejscowosc: string;
  maWyniki: boolean;
  ile: number;
}

/**
 * Najczęstsze wyszukiwania z ostatnich `dni` dni. Dostępne wyłącznie dla moderatora.
 */
export async function pobierzNajczestszeWyszukiwania(
  widz: Widz,
  opcje?: { dni?: number; limit?: number },
): Promise<PodsumowanieWyszukiwania[]> {
  upewnijSieZeGalazUprawnienIstnieje(widz, "pobierzNajczestszeWyszukiwania");
  if (widz.rodzaj !== "moderator") return [];

  const dni = Math.max(1, Math.min(365, opcje?.dni ?? 30));
  const limit = Math.max(1, Math.min(200, opcje?.limit ?? 50));
  const suma = sql<number>`sum(${wyszukiwania.ile})::int`;

  const wiersze = await db
    .select({
      sekcja: wyszukiwania.sekcja,
      fraza: wyszukiwania.fraza,
      kategoria: wyszukiwania.kategoria,
      okazja: wyszukiwania.okazja,
      miejscowosc: wyszukiwania.miejscowosc,
      maWyniki: wyszukiwania.maWyniki,
      ile: suma,
    })
    .from(wyszukiwania)
    .where(sql`${wyszukiwania.dzien} >= current_date - make_interval(days => ${dni})`)
    .groupBy(
      wyszukiwania.sekcja,
      wyszukiwania.fraza,
      wyszukiwania.kategoria,
      wyszukiwania.okazja,
      wyszukiwania.miejscowosc,
      wyszukiwania.maWyniki,
    )
    .orderBy(desc(suma))
    .limit(limit);

  return wiersze.map((w) => ({ ...w, ile: Number(w.ile) }));
}
