/**
 * RLS jako zamek na drzwiach, których aplikacja nie używa.
 *
 * Aplikacja łączy się jako właściciel tabel i omija RLS. Każda inna rola,
 * w Supabase zwłaszcza `anon` z jawnym kluczem, ma dostać zero wierszy.
 * Szczegóły w migracji 0020.
 *
 * Dwie bariery, każda z osobnym testem:
 *   1. RLS włączone na każdej tabeli w public (pada po wyłączeniu na jednej)
 *   2. brak polityk, które coś przepuszczają (pada po dodaniu polityki)
 * Trzeci test sprawdza skutek: rola z uprawnieniem SELECT, ale bez
 * własności, nie widzi ani jednego wiersza, choć właściciel widzi.
 */
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";

/** Słownik PostGIS. W Supabase należy do supabase_admin i nie da się go zmienić. */
const POZA_NASZA_KONTROLA = new Set(["spatial_ref_sys"]);

const ROLA_OBCA = "rls_test_obcy";

describe("RLS zamyka bazę dla ról innych niż aplikacja", () => {
  afterAll(async () => {
    await db.execute(sql.raw(`reset role`));
    await db.execute(sql.raw(`drop owned by ${ROLA_OBCA}`)).catch(() => undefined);
    await db.execute(sql.raw(`drop role if exists ${ROLA_OBCA}`));
  });

  it("każda tabela w public ma włączone RLS", async () => {
    const wiersze = await db.execute<{ tabela: string; rls: boolean }>(sql`
      select c.relname as tabela, c.relrowsecurity as rls
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
    `);
    const bezRls = wiersze
      .filter((w) => !POZA_NASZA_KONTROLA.has(w.tabela) && !w.rls)
      .map((w) => w.tabela);

    // Nowa tabela? Dopisz w jej migracji:
    //   ALTER TABLE "nazwa" ENABLE ROW LEVEL SECURITY;
    expect(bezRls).toEqual([]);
    expect(wiersze.length).toBeGreaterThan(20);
  });

  it("żadna tabela nie ma polityki otwierającej dostęp", async () => {
    const polityki = await db.execute<{ tablename: string; policyname: string }>(sql`
      select tablename, policyname from pg_policies where schemaname = 'public'
    `);
    expect(polityki.map((p) => `${p.tablename}.${p.policyname}`)).toEqual([]);
  });

  it("obca rola z uprawnieniem SELECT nie widzi firm ani kont, właściciel widzi", async () => {
    const [wlasciciel] = await db.execute<{ firmy: number; konta: number }>(
      sql`select (select count(*)::int from companies) as firmy, (select count(*)::int from users) as konta`,
    );
    expect(wlasciciel?.firmy).toBeGreaterThan(0);
    expect(wlasciciel?.konta).toBeGreaterThan(0);

    await db.execute(sql.raw(`drop role if exists ${ROLA_OBCA}`));
    await db.execute(sql.raw(`create role ${ROLA_OBCA} nologin`));
    // Tak wygląda Supabase bez migracji 0020: anon ma SELECT na wszystkim.
    await db.execute(sql.raw(`grant usage on schema public to ${ROLA_OBCA}`));
    await db.execute(sql.raw(`grant select on companies, users, sessions to ${ROLA_OBCA}`));

    const wynik = await db.transaction(async (tx) => {
      await tx.execute(sql.raw(`set local role ${ROLA_OBCA}`));
      const [firmy] = await tx.execute<{ ile: number }>(
        sql`select count(*)::int as ile from companies`,
      );
      const [konta] = await tx.execute<{ ile: number }>(
        sql`select count(*)::int as ile from users`,
      );
      return { firmy: firmy?.ile, konta: konta?.ile };
    });

    expect(wynik).toEqual({ firmy: 0, konta: 0 });
  });
});
