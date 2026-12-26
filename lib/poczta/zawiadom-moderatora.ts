import { adresAplikacji } from "@/lib/adres";
import { pobierzNadawce } from "@/lib/poczta";
import { zgloszenieDlaModeratora } from "@/lib/poczta/szablony";
import { KONTAKT_EMAIL } from "@/lib/serwis";

export type CoCzeka = "nowa-firma" | "impreza" | "przejecie";

/**
 * List na skrzynkę serwisu, że coś czeka w moderacji.
 *
 * Nie rzuca: awaria poczty nie może cofnąć ani zablokować zgłoszenia firmy.
 * Treści zgłoszenia w liście nie ma, jest tylko rodzaj i odnośnik do panelu.
 */
export async function zawiadomModeratora(co: CoCzeka): Promise<void> {
  try {
    const nadawca = await pobierzNadawce();
    await nadawca.wyslij(
      zgloszenieDlaModeratora({
        do: KONTAKT_EMAIL,
        co,
        adresPanelu: `${adresAplikacji()}/moderacja`,
      }),
    );
  } catch (blad) {
    console.error("zawiadomModeratora:", blad);
  }
}
