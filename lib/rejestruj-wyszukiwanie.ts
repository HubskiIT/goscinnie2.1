import type { DaneWyszukiwania } from "@/lib/validators/wyszukiwania";

export function rejestrujWyszukiwanie(dane: DaneWyszukiwania): void {
  try {
    const payload = JSON.stringify(dane);
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon("/api/wyszukiwania", blob)) return;
    }
    void fetch("/api/wyszukiwania", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Rejestracja popytu nie może zakłócić działania wyszukiwarki.
  }
}
