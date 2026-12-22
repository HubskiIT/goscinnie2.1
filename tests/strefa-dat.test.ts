/**
 * Data imprezy nie zależy od strefy czasowej czytającego.
 *
 * „2026-12-31” to północ UTC. Bez podanej strefy przeglądarka w Nowym Jorku
 * i część robotów Google pokazywały 30 grudnia i środę zamiast czwartku.
 * Strefę procesu ustawiamy przed importem, bo formatery powstają przy
 * wczytaniu modułu.
 *
 * Nie wymaga bazy.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const POPRZEDNIA = process.env.TZ;

describe.each(["America/Los_Angeles", "UTC", "Europe/Warsaw", "Pacific/Auckland"])(
  "w strefie %s",
  (strefa) => {
    beforeEach(() => {
      process.env.TZ = strefa;
      vi.resetModules();
    });
    afterAll(() => {
      if (POPRZEDNIA === undefined) delete process.env.TZ;
      else process.env.TZ = POPRZEDNIA;
    });

    it("sylwester wypada w czwartek 31 grudnia 2026", async () => {
      const f = await import("@/content/format");
      expect(f.dataDluga("2026-12-31")).toBe("31 grudnia 2026");
      expect(f.dataKrotka("2026-12-31")).toBe("31 grudnia");
      expect(f.dzienTygodnia("2026-12-31")).toBe("czwartek");
      expect(f.dzienMiesiaca("2026-12-31")).toBe("31");
      expect(f.miesiacSkrot("2026-12-31")).toBe("gru");
    });
  },
);
