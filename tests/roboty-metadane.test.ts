/**
 * Robot dostaje metadane w `<head>`, człowiek stronę bez czekania.
 *
 * `noindex` doniesiony w treści strony robot może pominąć, a wtedy strony
 * miast poniżej progu zostają w indeksie. Wzorzec z `next.config.ts` zastępuje
 * domyślną listę Next, która Googlebota celowo nie zawiera.
 *
 * Nie wymaga bazy.
 */
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

const wzorzec = nextConfig.htmlLimitedBots;

describe("htmlLimitedBots", () => {
  it.each([
    "Mozilla/5.0 (Linux; Android 6.0.1) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1",
    "WhatsApp/2.23",
  ])("łapie %s", (agent) => {
    expect(wzorzec?.test(agent)).toBe(true);
  });

  it("nie łapie zwykłej przeglądarki", () => {
    expect(
      wzorzec?.test(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0 Safari/537.36",
      ),
    ).toBe(false);
  });
});
