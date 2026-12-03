const KLUCZ_INDEXNOW = "goscinnie2026indexnow8f4a2c9e1b7d";

/**
 * Plik weryfikacyjny protokołu IndexNow (Bing, ChatGPT Search, Copilot, DuckDuckGo, Yandex).
 * Pozwala na natychmiastowe zgłaszanie zaktualizowanych i nowych adresów URL z mapy witryny.
 */
export function GET(): Response {
  return new Response(KLUCZ_INDEXNOW, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
