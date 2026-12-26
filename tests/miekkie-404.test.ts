/**
 * Trasa dynamiczna bez wpisu w bazie ma odpowiadać kodem 404, nie 200.
 *
 * `loading.tsx` opakowuje w granicę Suspense stronę ze swojego katalogu i ze
 * wszystkich podkatalogów. Next wysyła wtedy nagłówki ze statusem 200, zanim
 * strona zdąży wywołać `notFound()`. Wystarczy jeden taki plik za wysoko,
 * żeby wyszukiwarka dostała „Nie ma takiej strony” jako zwykłą stronę.
 *
 * Nie wymaga bazy.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const KATALOG = "app/(publiczne)";

const stronyZBrakiem = readdirSync(KATALOG, { recursive: true, encoding: "utf8" })
  .filter((plik) => plik.endsWith("page.tsx"))
  .map((plik) => join(KATALOG, plik))
  .filter((plik) => /\bnotFound\(\)/.test(readFileSync(plik, "utf8")));

/** Katalog strony i wszystkie nad nim, aż do `app`. */
function przodkowie(plik: string): string[] {
  const katalog = dirname(plik);
  return katalog === "app" ? [katalog] : [katalog, ...przodkowie(katalog)];
}

describe("miękkie 404", () => {
  it("znajduje strony, które wołają notFound()", () => {
    expect(stronyZBrakiem).toContain(join(KATALOG, "okazje/[okazja]/page.tsx"));
  });

  it.each(stronyZBrakiem)("nad %s nie ma loading.tsx", (strona) => {
    const granice = przodkowie(strona)
      .map((katalog) => join(katalog, "loading.tsx"))
      .filter((plik) => existsSync(plik));
    expect(granice).toEqual([]);
  });
});
