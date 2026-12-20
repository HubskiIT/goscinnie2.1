import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { czyPobranieZGory, czyRobot } from "@/lib/boty";
import { pobierzAdresPrzejscia, zapiszPrzejscie } from "@/lib/db/queries/przejscia";
import { firma as trasaFirmy } from "@/lib/trasy";
import { parametryPrzejsciaSchemat } from "@/lib/validators/przejscia";

/**
 * GET /wyjscie/[slug]?cel=strona — przejście z profilu na stronę lokalu.
 *
 * PO CO POŚREDNIK, SKORO MOŻNA DAĆ ZWYKŁY ODNOŚNIK. Bo zwykły odnośnik
 * nie zostawia śladu, a bez śladu rozmowa o abonamencie za pół roku zaczyna
 * się od zera. Argument „w listopadzie przysłaliśmy wam 47 osób na stronę”
 * wymaga liczenia od dziś: tego się nie policzy wstecz.
 *
 * CO TO KOSZTUJE. Przekierowanie przez własny adres nie przekazuje mocy
 * linku dalej, więc lokale nie dostają od nas wartości SEO. Policzalność
 * jest w tej chwili warta więcej, zwłaszcza że ruch dostają prawdziwy.
 *
 * TO NIE JEST OTWARTE PRZEKIEROWANIE. Adres docelowy pochodzi wyłącznie
 * z bazy, po slugu lokalu. W żądaniu nie ma parametru z adresem i nie może
 * się pojawić: endpoint przyjmujący adres pozwoliłby rozsyłać linki
 * `goscinnie.pl/wyjscie/...` prowadzące dokądkolwiek, firmowane naszą domeną.
 *
 * Czego tu nie ma i nie będzie: zapisu adresu IP, nagłówka przeglądarki
 * ani identyfikatora sesji. Licznik jest dzienny i nie ma gdzie tego trzymać.
 */
export async function GET(zadanie: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const wejscie = parametryPrzejsciaSchemat.safeParse({
    cel: zadanie.nextUrl.searchParams.get("cel") ?? undefined,
    impreza: zadanie.nextUrl.searchParams.get("impreza") ?? undefined,
  });

  /*
   * Nieznany cel to zepsuty link, a nie powód do błędu na twarz człowieka.
   * Odsyłamy na profil: człowiek ląduje tam, gdzie chciał trafić, tylko
   * bez przeskoku dalej.
   */
  if (!wejscie.success) redirect(trasaFirmy(slug));

  const przejscie = await pobierzAdresPrzejscia(
    { rodzaj: "anonim" },
    slug,
    wejscie.data.cel,
    wejscie.data.impreza,
  );

  // Lokal bez tej danej albo lokal, którego nie ma. Profil odpowie sam:
  // albo pokaże wpis, albo zwróci 404.
  if (przejscie === null) redirect(trasaFirmy(slug));

  /*
   * Zapis przed przekierowaniem, ale bez blokowania człowieka, gdy baza
   * zawiedzie. Licznik jest nasz, a przejście jest jego: nieudany zapis
   * nie ma prawa zostawić kogoś na stronie błędu zamiast u celu.
   */
  /*
   * Licznik jest dla ludzi. Robot, który tu trafił mimo `Disallow: /wyjscie/`
   * i `rel="nofollow"`, dostaje przekierowanie jak każdy, ale nie podbija
   * liczby, na której ma stanąć rozmowa z lokalem. To samo dotyczy pobrania
   * z góry przez przeglądarkę: nikt wtedy niczego nie kliknął.
   */
  const czlowiek =
    !czyRobot(zadanie.headers.get("user-agent")) && !czyPobranieZGory(zadanie.headers);

  try {
    if (czlowiek)
      await zapiszPrzejscie(
        { rodzaj: "anonim" },
        {
          companyId: przejscie.companyId,
          eventId: przejscie.eventId,
          cel: wejscie.data.cel,
        },
      );
  } catch (blad) {
    console.error("Nie udało się zapisać przejścia", blad);
  }

  /*
   * 302, nie 301. Przekierowanie trwałe zostaje w pamięci przeglądarki,
   * więc kolejne kliknięcia tego samego człowieka nie dotarłyby tutaj
   * i licznik pokazywałby jedno przejście zamiast pięciu. Nagłówek bez
   * pamięci podręcznej z tego samego powodu.
   */
  return NextResponse.redirect(przejscie.adres, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer-when-downgrade",
      // Trzecia bariera przed liczeniem robotów: ten adres nie jest treścią.
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
