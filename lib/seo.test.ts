import { describe, expect, it } from "vitest";
import { OKAZJE } from "@/content/okazje";
import { okruszkiJsonLd } from "./seo";

describe("okruszkiJsonLd", () => {
  it("buduje poprawny schemat BreadcrumbList z absolutnymi adresami", () => {
    const wynik = okruszkiJsonLd([
      { nazwa: "Gościnnie", sciezka: "/" },
      { nazwa: "Lokale", sciezka: "/lokale" },
      { nazwa: "Wesele" },
    ]);

    expect(wynik["@context"]).toBe("https://schema.org");
    expect(wynik["@type"]).toBe("BreadcrumbList");
    expect(wynik.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Gościnnie",
        item: expect.stringMatching(/^https?:\/\/.+\/$/),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Lokale",
        item: expect.stringMatching(/^https?:\/\/.+\/lokale$/),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "Wesele",
      },
    ]);
  });
});

describe("opisy okazji SEO", () => {
  it("każda z 11 okazji ma uzupełniony niepusty opis", () => {
    expect(OKAZJE).toHaveLength(11);
    for (const o of OKAZJE) {
      expect(o.opis.trim().length, `brak opisu dla ${o.slug}`).toBeGreaterThan(80);
    }
  });
});
