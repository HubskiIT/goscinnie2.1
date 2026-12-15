import type { Metadata } from "next";
import { RejestracjaScreen } from "@/components/screens/RejestracjaScreen";
import { metadaneBezIndeksu } from "@/lib/metadane";

/**
 * Formularz zakładania konta, poza indeksem.
 *
 * Nie dlatego, że jest wstydliwy, tylko dlatego, że wygrywał z marką.
 * Po wpisaniu „goscinnie.pl” w Google „Załóż konto” stało nad stroną główną:
 * przy nazwie, której wyszukiwarka jeszcze nie rozumie jako marki, o kolejność
 * decyduje to, co w ogóle wolno pokazać, a pusty formularz nie odpowiada
 * na żadne pytanie, z którym ktoś przychodzi z wyszukiwarki.
 *
 * Firmy przyprowadza `/dla-firm`, klientów `/lokale` i `/okazje`. Rejestracja
 * jest krokiem po wejściu na te strony, nie wejściem.
 */
export const metadata: Metadata = metadaneBezIndeksu(
  "Załóż konto",
  "Konto klienta szukającego sali lub usługodawcy albo konto firmy w katalogu.",
);

export default function Strona() {
  return <RejestracjaScreen />;
}
