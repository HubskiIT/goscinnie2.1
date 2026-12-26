import { updateTag } from "next/cache";

/**
 * Unieważnia publiczną pamięć podręczną katalogu po zmianie z akcji serwerowej.
 *
 * Bez tego profil odwiedzony przed akceptacją pokazywał „Nie ma takiej strony”
 * jeszcze kilka minut po mailu, że wpis jest już w katalogu.
 */
export function odswiezKatalog(): void {
  try {
    updateTag("katalog");
  } catch (blad) {
    // Poza żądaniem Next (testy, skrypty) nie ma czego unieważniać.
    console.warn("odswiezKatalog:", blad instanceof Error ? blad.message : blad);
  }
}
