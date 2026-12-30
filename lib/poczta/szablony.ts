import { odmiana } from "@/content/format";
import { OKRES_STATYSTYK_DNI, PROG_DOBREGO_WYNIKU } from "@/lib/serwis";
import type { Email } from "./index";

/**
 * Szablony emaili. HTML uproszczony - bez CSS inline, bez responsywności.
 * W prototypie liczy się działanie, nie wygląd.
 */

export function weryfikacjaEmail(adres: string, kod: string): Email {
  return {
    do: adres,
    temat: "Potwierdź adres email - Gościnnie",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <h1 style="color: #0a0d12; font-size: 24px; margin-bottom: 16px;">
          Witaj w Gościnnie!
        </h1>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          Aby dokończyć rejestrację, wpisz poniższy kod weryfikacyjny:
        </p>

        <div style="background: #f5f5f5; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #0a0d12;">
            ${kod}
          </div>
        </div>

        <p style="color: #999; font-size: 14px; line-height: 1.6;">
          Kod jest ważny przez 15 minut. Jeśli nie zakładałeś konta, zignoruj tę wiadomość.
        </p>
      </div>
    `,
  };
}

/**
 * Reset hasła sześciocyfrowym kodem.
 *
 * Kod, nie link, i to z jednego powodu: wysyłkę kodu robimy sami, więc jej
 * awarię widzimy, a wysyłka linku szła przez better-auth, które każdy błąd
 * połyka. Patrz docs/decyzje/011.
 *
 * Zdanie o unieważnieniu poprzedniego kodu jest tu, bo tak działa baza:
 * `findVerificationValue` bierze najnowszy wiersz. Bez tego zdania człowiek,
 * który poprosił o kod dwa razy, wpisuje ten pierwszy i nie rozumie odmowy.
 */
export function resetHaslaKodem(adres: string, kod: string): Email {
  return {
    do: adres,
    temat: "Kod do zmiany hasła - Gościnnie",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <h1 style="color: #0a0d12; font-size: 24px; margin-bottom: 16px;">
          Zmiana hasła
        </h1>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          Ktoś poprosił o zmianę hasła do konta w Gościnnie. Wpisz ten kod na stronie,
          na której o niego poprosiłeś:
        </p>

        <div style="background: #f5f5f5; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #0a0d12;">
            ${kod}
          </div>
        </div>

        <p style="color: #999; font-size: 14px; line-height: 1.6;">
          Kod jest ważny przez 15 minut. Jeśli poprosisz o kolejny, ten przestanie działać.
          Jeśli to nie Ty prosiłeś o zmianę hasła, zignoruj tę wiadomość. Hasło zostaje
          takie, jakie było.
        </p>
      </div>
    `,
  };
}

/**
 * Decyzja moderacji w sprawie wpisu firmy.
 *
 * Jeden szablon na zgodę i na odmowę, bo to jedna wiadomość o tej samej
 * sprawie i rozsypanie jej na dwie funkcje kończy się rozjazdem w stopce
 * albo w adresie panelu.
 *
 * ODMOWA ZAWSZE NIESIE POWÓD i to nie jest uprzejmość. List bez powodu
 * wraca pytaniem „dlaczego”, na które trzeba odpowiedzieć ręcznie, więc
 * powód napisany od razu jest tańszy. Dlatego `powod` przy odmowie jest
 * wymagany przez typ, a nie opcjonalny.
 *
 * Czego tu NIE MA: treści samego wpisu. Firma zna swój wpis i widzi go
 * w panelu, a przepisywanie go do listu dokłada miejsce, w którym opis
 * i cena mogą się rozjechać z tym, co jest w bazie.
 */
export type DecyzjaModeracji = { rodzaj: "zgoda" } | { rodzaj: "odmowa"; powod: string };

export function decyzjaModeracjiWpisu(
  adres: string,
  nazwaFirmy: string,
  decyzja: DecyzjaModeracji,
  adresPanelu: string,
): Email {
  if (decyzja.rodzaj === "zgoda") {
    return {
      do: adres,
      temat: `Wpis „${nazwaFirmy}” jest już w katalogu - Gościnnie`,
      html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <h1 style="color: #0a0d12; font-size: 24px; margin-bottom: 16px;">
          Wpis przyjęty
        </h1>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          Sprawdziliśmy wpis „${nazwaFirmy}” i jest już widoczny w katalogu Gościnnie.
          Klienci mogą go znaleźć w wyszukiwaniu.
        </p>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          <a href="${adresPanelu}" style="color: #8A5405;">Zobacz wpis w swoim panelu</a>
        </p>

        <p style="color: #999; font-size: 14px; line-height: 1.6;">
          Zmiany we wpisie możesz wprowadzać w panelu w każdej chwili. Każda z nich
          trafia do sprawdzenia, zanim pokaże się klientom.
        </p>
      </div>
    `,
    };
  }

  return {
    do: adres,
    temat: `Wpis „${nazwaFirmy}” wymaga poprawki - Gościnnie`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <h1 style="color: #0a0d12; font-size: 24px; margin-bottom: 16px;">
          Wpis wraca do poprawki
        </h1>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          Sprawdziliśmy wpis „${nazwaFirmy}” i na razie nie trafia do katalogu.
          Oto co trzeba zmienić:
        </p>

        <div style="background: #f5f5f5; border-radius: 8px; padding: 24px; margin-bottom: 24px; color: #0a0d12; font-size: 16px; line-height: 1.6; white-space: pre-line;">${decyzja.powod}</div>

        <p style="color: #666; font-size: 16px; line-height: 1.6; margin-bottom: 24px;">
          <a href="${adresPanelu}" style="color: #8A5405;">Popraw wpis w panelu</a>
          i wyślij go ponownie. Nic nie przepadło: wpis czeka taki, jaki był.
        </p>

        <p style="color: #999; font-size: 14px; line-height: 1.6;">
          Jeśli coś jest niejasne, odpisz na tę wiadomość.
        </p>
      </div>
    `,
  };
}

function bezpiecznyHtml(tekst: string): string {
  return tekst
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function ramkaWiadomosci(tytul: string, wnetrze: string, stopka?: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 36px 20px; color: #241C2B;">
      <h1 style="color: #241C2B; font-size: 23px; margin: 0 0 16px 0;">
        ${bezpiecznyHtml(tytul)}
      </h1>
      ${wnetrze}
      <p style="color: #6A5C70; font-size: 13px; line-height: 1.6; margin-top: 28px; border-top: 1px solid #EFE5DD; padding-top: 16px;">
        ${stopka ?? "Gościnnie: miejsca i ludzie na każdą okazję. Klient nie płaci nigdy."}
      </p>
    </div>
  `;
}

export function noweZapytanieDlaFirmy(dane: {
  do: string;
  replyTo?: string;
  nazwaFirmy: string;
  imieKlienta: string;
  emailKlienta?: string | null;
  telefonKlienta: string | null;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  wiadomosc: string;
  adresWiadomosci: string;
}): Email {
  const szczegoly = [
    dane.dataWydarzenia
      ? `Planowana data: <strong>${bezpiecznyHtml(dane.dataWydarzenia)}</strong>`
      : null,
    dane.liczbaOsob !== null ? `Liczba osób: <strong>${dane.liczbaOsob}</strong>` : null,
    dane.emailKlienta ? `E-mail: <strong>${bezpiecznyHtml(dane.emailKlienta)}</strong>` : null,
    dane.telefonKlienta ? `Telefon: <strong>${bezpiecznyHtml(dane.telefonKlienta)}</strong>` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    do: dane.do,
    ...(dane.replyTo ? { replyTo: dane.replyTo } : {}),
    temat: `Nowe zapytanie o „${dane.nazwaFirmy}” | Gościnnie`,
    html: ramkaWiadomosci(
      `Nowe zapytanie od ${dane.imieKlienta}`,
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">
          Klient zapytał o dostępność i ofertę <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong>.
        </p>
        ${szczegoly ? `<p style="font-size: 14px; color: #55485A; margin: 0 0 16px 0;">${szczegoly}</p>` : ""}
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 22px; font-size: 15px; line-height: 1.6; white-space: pre-line;">${bezpiecznyHtml(dane.wiadomosc)}</div>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresWiadomosci)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Odpowiedz w panelu wiadomości
          </a>
        </p>
      `,
    ),
  };
}

/** „1 osoba”, „3 osoby”, „80 osób”. */
function ileOsob(liczba: number): string {
  if (liczba === 1) return "1 osoba";
  const jednosci = liczba % 10;
  const dziesiatki = liczba % 100;
  const kilka = jednosci >= 2 && jednosci <= 4 && (dziesiatki < 12 || dziesiatki > 14);
  return `${liczba} ${kilka ? "osoby" : "osób"}`;
}

/**
 * Temat maila z zapytaniem do firmy, która nas nie zna.
 *
 * Zaczyna się od tego, czego chce klient, a nie od zachwalania serwisu.
 * Poprzedni temat („Twoja firma zdobywa zapytania”) wyglądał jak reklama
 * i nie mówił, że ktoś czeka na odpowiedź.
 */
function tematZapytania(dane: {
  nazwaFirmy: string;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
}): string {
  const data = dane.dataWydarzenia?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const oCo = data ? `Zapytanie o termin ${data[3]}.${data[2]}.${data[1]}` : "Zapytanie od klienta";
  const ile = dane.liczbaOsob === null ? "" : `, ${ileOsob(dane.liczbaOsob)}`;
  return `${oCo}${ile}: ${dane.nazwaFirmy}`;
}

/**
 * Powiadomienie dla firmy z katalogu, której profil nie został jeszcze
 * przejęty przez właściciela: wysyła zapytanie klienta na oficjalny e-mail
 * firmy, umożliwia odpowiedź bezpośrednio na wiadomość oraz zachęca do
 * bezpłatnego przejęcia wizytówki.
 */
export function noweZapytanieDlaNieprzejetejFirmy(dane: {
  do: string;
  replyTo: string;
  zapytanieId: string;
  nazwaFirmy: string;
  imieKlienta: string;
  emailKlienta?: string | null;
  telefonKlienta: string | null;
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  wiadomosc: string;
  adresPrzejecia: string;
  adresWizytowki: string;
  odpowiedzPrzezSerwis?: boolean;
}): Email {
  const szczegoly = [
    dane.dataWydarzenia
      ? `Planowana data: <strong>${bezpiecznyHtml(dane.dataWydarzenia)}</strong>`
      : null,
    dane.liczbaOsob !== null ? `Liczba osób: <strong>${dane.liczbaOsob}</strong>` : null,
    dane.emailKlienta ? `E-mail: <strong>${bezpiecznyHtml(dane.emailKlienta)}</strong>` : null,
    dane.telefonKlienta ? `Telefon: <strong>${bezpiecznyHtml(dane.telefonKlienta)}</strong>` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const przezSerwis =
    dane.odpowiedzPrzezSerwis ?? dane.replyTo.trim().toLowerCase().startsWith("zapytanie+");
  const instrukcjaOdpowiedzi = przezSerwis
    ? "Po prostu odpowiedz na ten e-mail, a przekażemy Twoją wiadomość bezpośrednio do klienta w serwisie (bez konieczności zakładania konta na start)."
    : dane.emailKlienta
      ? `Po prostu odpowiedz na ten e-mail, a Twoja wiadomość trafi bezpośrednio do klienta na adres <strong>${bezpiecznyHtml(dane.emailKlienta)}</strong>.`
      : "Po prostu odpowiedz na ten e-mail, aby skontaktować się w sprawie zapytania.";

  return {
    do: dane.do,
    replyTo: dane.replyTo,
    // Identyfikator w temacie jest zapasem dla webhooka, gdy odpowiedź wraca przez
    // serwis. Przy odpowiedzi prosto do klienta byłby tylko szumem.
    temat: przezSerwis ? `${tematZapytania(dane)} [#${dane.zapytanieId}]` : tematZapytania(dane),
    html: ramkaWiadomosci(
      `Nowe zapytanie od klienta (${dane.imieKlienta})`,
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Cześć! Twoja firma <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong> jest widoczna w katalogu
          <a href="${bezpiecznyHtml(dane.adresWizytowki)}" style="color: #8A5405;">Gościnnie</a>
          i właśnie zdobyła nowe zapytanie o ofertę od klienta.
        </p>
        ${szczegoly ? `<p style="font-size: 14px; color: #55485A; margin: 0 0 14px 0;">${szczegoly}</p>` : ""}
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 18px; font-size: 15px; line-height: 1.6; white-space: pre-line;">${bezpiecznyHtml(dane.wiadomosc)}</div>
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 22px 0; color: #241C2B;">
          <strong>Jak odpowiedzieć?</strong> ${instrukcjaOdpowiedzi}
        </p>
        <div style="background: #FEF4E4; border: 1px solid #E2D5CA; border-radius: 14px; padding: 18px;">
          <p style="font-size: 16px; font-weight: bold; margin: 0 0 8px 0; color: #241C2B;">
            Przejmij profil „${bezpiecznyHtml(dane.nazwaFirmy)}” bezpłatnie
          </p>
          <p style="font-size: 14px; line-height: 1.6; margin: 0 0 14px 0; color: #3E3344;">
            Zachęcamy do objęcia wizytówki, aby mieć pełną kontrolę nad profilem: aktualizować własny opis, cennik i zdjęcia, rozmawiać z klientami w czacie na żywo i zdobywać kolejne zapytania bez prowizji.
          </p>
          <p style="margin: 0;">
            <a href="${bezpiecznyHtml(dane.adresPrzejecia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
              Przejmij i prowadź swój profil →
            </a>
          </p>
        </div>
      `,
      `Wiadomość wysłana na publiczny adres kontaktowy firmy na podstawie wizytówki w katalogu Gościnnie. ID wątku: ${dane.zapytanieId}`,
    ),
  };
}

export function potwierdzenieZapytaniaDlaKlienta(dane: {
  do: string;
  nazwyFirm: readonly string[];
  dataWydarzenia: string | null;
  liczbaOsob: number | null;
  adresWiadomosci: string;
  adresDodajZlecenie: string;
}): Email {
  const wiele = dane.nazwyFirm.length > 1;
  const listaNazw = dane.nazwyFirm.map((n) => `„${bezpiecznyHtml(n)}”`).join(", ");
  return {
    do: dane.do,
    temat: wiele
      ? `Wysłaliśmy Twoje zapytanie do ${dane.nazwyFirm.length} obiektów | Gościnnie`
      : `Twoje zapytanie do „${dane.nazwyFirm[0] ?? "firmy"}” zostało wysłane | Gościnnie`,
    html: ramkaWiadomosci(
      wiele ? "Zapytania wysłane" : "Zapytanie wysłane",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">
          Przekazaliśmy Twoją wiadomość do: <strong>${listaNazw}</strong>.
          Gdy pojawi się odpowiedź, wyślemy Ci powiadomienie na ten adres.
        </p>
        <p style="margin: 0 0 20px 0;">
          <a href="${bezpiecznyHtml(dane.adresWiadomosci)}" style="color: #8A5405; font-weight: bold;">
            Zobacz swoje wiadomości w Gościnnie →
          </a>
        </p>
        <div style="background: #F2E9E2; border-radius: 10px; padding: 16px; font-size: 14px; line-height: 1.6; color: #3E3344;">
          Chcesz dostać wyceny także od innych wolnych sal w okolicy bez pisania do każdej z osobna?
          <a href="${bezpiecznyHtml(dane.adresDodajZlecenie)}" style="color: #8A5405; font-weight: bold;">Wystaw bezpłatne zlecenie</a>.
        </div>
      `,
    ),
  };
}

export function odpowiedzNaZapytanieDlaKlienta(dane: {
  do: string;
  nazwaFirmy: string;
  odpowiedz: string;
  adresWiadomosci: string;
}): Email {
  return {
    do: dane.do,
    temat: `Odpowiedź od „${dane.nazwaFirmy}” | Gościnnie`,
    html: ramkaWiadomosci(
      `Nowa odpowiedź od ${dane.nazwaFirmy}`,
      `
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 22px; font-size: 15px; line-height: 1.6; white-space: pre-line;">${bezpiecznyHtml(dane.odpowiedz)}</div>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresWiadomosci)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Zobacz rozmowę w Gościnnie
          </a>
        </p>
      `,
    ),
  };
}

export function nowaWiadomoscWCzacie(dane: {
  do: string;
  nadawcaNazwa: string;
  tresc: string;
  adresWiadomosci: string;
}): Email {
  return {
    do: dane.do,
    temat: `Nowa wiadomość od „${dane.nadawcaNazwa}” | Gościnnie`,
    html: ramkaWiadomosci(
      `Nowa wiadomość od ${dane.nadawcaNazwa}`,
      `
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 22px; font-size: 15px; line-height: 1.6; white-space: pre-line;">${bezpiecznyHtml(dane.tresc)}</div>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresWiadomosci)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Odpowiedz w czacie na Gościnnie
          </a>
        </p>
      `,
    ),
  };
}

export function potwierdzenieZleceniaDlaKlienta(dane: {
  do: string;
  okazja: string;
  liczbaOsob: number;
  dataWydarzenia: string;
  aktywneOdRazu: boolean;
  adresMoje: string;
}): Email {
  return {
    do: dane.do,
    temat: dane.aktywneOdRazu
      ? `Twoje zlecenie (${dane.okazja}, ${dane.liczbaOsob} os.) już zbiera oferty | Gościnnie`
      : `Przyjęliśmy Twoje zlecenie (${dane.okazja}, ${dane.liczbaOsob} os.) | Gościnnie`,
    html: ramkaWiadomosci(
      dane.aktywneOdRazu ? "Zlecenie opublikowane" : "Zlecenie przyjęte do sprawdzenia",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">
          ${
            dane.aktywneOdRazu
              ? `Twoje zlecenie na <strong>${bezpiecznyHtml(dane.okazja)}</strong> (${dane.liczbaOsob} os., ${bezpiecznyHtml(dane.dataWydarzenia)}) jest już widoczne na giełdzie i powiadomiliśmy pasujące firmy z okolicy.`
              : `Zapisaliśmy Twoje zlecenie na <strong>${bezpiecznyHtml(dane.okazja)}</strong> (${dane.liczbaOsob} os., ${bezpiecznyHtml(dane.dataWydarzenia)}). Po krótkim sprawdzeniu udostępnimy je firmom z okolicy.`
          }
        </p>
        <p style="font-size: 15px; line-height: 1.6; color: #55485A; margin: 0 0 22px 0;">
          Twoje dane kontaktowe pozostają ukryte. Poznają je wyłącznie firmy, których ofertę sam dodasz do krótkiej listy.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresMoje)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Przejdź do swoich zleceń
          </a>
        </p>
      `,
    ),
  };
}

export function noweZlecenieDlaFirmy(dane: {
  do: string;
  okazja: string;
  liczbaOsob: number;
  dataWydarzenia: string;
  okolica: string;
  adresZlecenia: string;
}): Email {
  return {
    do: dane.do,
    temat: `Nowe zlecenie: ${dane.okazja}, ${dane.liczbaOsob} osób (${dane.okolica}) | Gościnnie`,
    html: ramkaWiadomosci(
      "Nowe zlecenie w Twojej okolicy",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          Klient szuka miejsca lub wykonawcy na <strong>${bezpiecznyHtml(dane.okazja)}</strong>:
          <strong>${dane.liczbaOsob} osób</strong>, termin <strong>${bezpiecznyHtml(dane.dataWydarzenia)}</strong>,
          okolica: <strong>${bezpiecznyHtml(dane.okolica)}</strong>.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresZlecenia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Zobacz szczegóły i złóż ofertę
          </a>
        </p>
      `,
    ),
  };
}

export function nowaOfertaDlaKlienta(dane: {
  do: string;
  nazwaFirmy: string;
  okazja: string;
  cenaZlote: string;
  wiadomosc: string;
  adresZlecenia: string;
}): Email {
  return {
    do: dane.do,
    temat: `Nowa oferta (${dane.cenaZlote}) od „${dane.nazwaFirmy}” | Gościnnie`,
    html: ramkaWiadomosci(
      `Masz nową ofertę na ${dane.okazja}`,
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Firma <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong> złożyła propozycję w cenie
          <strong>${bezpiecznyHtml(dane.cenaZlote)}</strong>.
        </p>
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 22px; font-size: 15px; line-height: 1.6; white-space: pre-line;">${bezpiecznyHtml(dane.wiadomosc)}</div>
        <p style="font-size: 14px; color: #55485A; line-height: 1.6; margin: 0 0 20px 0;">
          Jeśli oferta Ci odpowiada, dodaj ją do krótkiej listy. Dopiero wtedy firma pozna Twój numer telefonu i e-mail.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresZlecenia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Zobacz ofertę i krótką listę
          </a>
        </p>
      `,
    ),
  };
}

export function odblokowanoKontaktDlaFirmy(dane: {
  do: string;
  nazwaFirmy: string;
  okazja: string;
  imieKlienta: string;
  emailKlienta: string;
  telefonKlienta: string | null;
  adresZlecenia: string;
}): Email {
  return {
    do: dane.do,
    temat: `Klient wybrał Twoją ofertę na krótką listę (${dane.okazja}) | Gościnnie`,
    html: ramkaWiadomosci(
      "Klient odsłonił dla Ciebie dane kontaktowe",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">
          Autor zlecenia <strong>${bezpiecznyHtml(dane.okazja)}</strong> dodał ofertę firmy
          <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong> do swojej krótkiej listy. Możesz skontaktować się bezpośrednio:
        </p>
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 22px; font-size: 15px; line-height: 1.7;">
          Imię: <strong>${bezpiecznyHtml(dane.imieKlienta)}</strong><br />
          E-mail: <a href="mailto:${bezpiecznyHtml(dane.emailKlienta)}" style="color: #8A5405; font-weight: bold;">${bezpiecznyHtml(dane.emailKlienta)}</a><br />
          ${dane.telefonKlienta ? `Telefon: <strong>${bezpiecznyHtml(dane.telefonKlienta)}</strong>` : "Telefon: nie podano w profilu"}
        </div>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresZlecenia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Otwórz szczegóły zlecenia
          </a>
        </p>
      `,
    ),
  };
}

export function przypomnienieOZapytaniuDlaFirmy(dane: {
  do: string;
  nazwaFirmy: string;
  imieKlienta: string;
  adresWiadomosci: string;
}): Email {
  return {
    do: dane.do,
    temat: `Przypomnienie: klient czeka na odpowiedź od „${dane.nazwaFirmy}” | Gościnnie`,
    html: ramkaWiadomosci(
      "Zapytanie od klienta wciąż czeka na odpowiedź",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
          <strong>${bezpiecznyHtml(dane.imieKlienta)}</strong> wysłał zapytanie do
          <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong>. Szybka odpowiedź (nawet krótka informacja o dostępności terminu) znacząco zwiększa szansę na rezerwację.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresWiadomosci)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Odpowiedz klientowi
          </a>
        </p>
      `,
    ),
  };
}

export function eskalacjaZapytaniaNaGieldeDlaKlienta(dane: {
  do: string;
  nazwaFirmy: string;
  adresDodajZlecenie: string;
}): Email {
  return {
    do: dane.do,
    temat: `Brak odpowiedzi od „${dane.nazwaFirmy}”? Zbierz oferty od innych sal | Gościnnie`,
    html: ramkaWiadomosci(
      "Możemy zebrać dla Ciebie oferty z całej okolicy",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          Obiekt <strong>${bezpiecznyHtml(dane.nazwaFirmy)}</strong> nie odpowiedział jeszcze na Twoje zapytanie.
          Zamiast czekać, możesz jednym kliknięciem przekazać te same kryteria na giełdę zleceń. Wolne lokale z okolicy same przyślą Ci wyceny.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresDodajZlecenie)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Wystaw gotowe zlecenie jednym kliknięciem
          </a>
        </p>
      `,
    ),
  };
}

export function poszerzonoZasiegZleceniaDlaKlienta(dane: {
  do: string;
  okazja: string;
  nowyPromienKm: number;
  powiadomionychFirm: number;
  adresMoje: string;
}): Email {
  return {
    do: dane.do,
    temat: `Poszerzyliśmy poszukiwania dla Twojego zlecenia (${dane.okazja}) | Gościnnie`,
    html: ramkaWiadomosci(
      "Szukamy dla Ciebie szerzej",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          Aby zebrać więcej propozycji na <strong>${bezpiecznyHtml(dane.okazja)}</strong>, automatycznie poszerzyliśmy zasięg poszukiwań do <strong>${dane.nowyPromienKm} km</strong> i powiadomiliśmy kolejne obiekty w regionie (${dane.powiadomionychFirm}).
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresMoje)}" style="color: #8A5405; font-weight: bold;">
            Sprawdź status zlecenia →
          </a>
        </p>
      `,
    ),
  };
}

export function przypomnienieOOfertachDlaKlienta(dane: {
  do: string;
  okazja: string;
  liczbaOfert: number;
  najnizszaCenaZlote: string;
  adresZlecenia: string;
}): Email {
  return {
    do: dane.do,
    temat: `Czeka na Ciebie ${dane.liczbaOfert} ofert (${dane.okazja}) | Gościnnie`,
    html: ramkaWiadomosci(
      "Wykonawcy czekają na Twoją decyzję",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          Na Twoim zleceniu <strong>${bezpiecznyHtml(dane.okazja)}</strong> zebraliśmy już
          <strong>${dane.liczbaOfert}</strong> propozycji (ceny od <strong>${bezpiecznyHtml(dane.najnizszaCenaZlote)}</strong>).
          Dodaj wybrane firmy do krótkiej listy, aby odsłonić kontakt i porozmawiać o szczegółach.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresZlecenia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Porównaj oferty
          </a>
        </p>
      `,
    ),
  };
}

/**
 * Temat zaproszenia do przejęcia profilu.
 *
 * Wydzielony z szablonu, bo `zarezerwujZaproszenie` zapisuje temat do
 * dziennika PRZED wysłaniem maila, a dziennik ma mówić, co dokładnie dostał
 * odbiorca. Jeden tekst w dwóch miejscach rozjechałby się przy pierwszej
 * zmianie wiadomości.
 */
export function tematZaproszeniaDoPrzejecia(nazwaFirmy: string, przypomnienie: boolean): string {
  return przypomnienie
    ? `Przypomnienie: profil „${nazwaFirmy}” w Gościnnie czeka na odbiór`
    : `Profil „${nazwaFirmy}” w Gościnnie czeka na odbiór`;
}

/**
 * Pochwała wynikiem albo pusty tekst, gdy nie ma się czym chwalić.
 *
 * O tym, czy w ogóle wspomnieć o liczbach, rozstrzygają odsłonięcia. Zapytania
 * są dopiskiem: samo „1 zapytanie” bez ruchu obok nie robi wrażenia.
 */
function pochwalaWyniku(nazwa: string, odsloniec: number, zapytan: number): string {
  if (odsloniec < PROG_DOBREGO_WYNIKU) return "";
  const oZapytaniach =
    zapytan > 0
      ? ` W tym czasie klienci wysłali też przez serwis ${zapytan} ${odmiana(zapytan, "zapytanie", "zapytania", "zapytań")}.`
      : "";
  return `
        <div style="background: #FBF7F4; border: 1px solid #E2D5CA; border-radius: 10px; padding: 18px; margin-bottom: 18px;">
          <p style="font-size: 16px; line-height: 1.6; margin: 0; color: #241C2B;">
            <strong>Profil ${nazwa} dobrze sobie radzi.</strong>
            W ostatnich ${OKRES_STATYSTYK_DNI} dniach odwiedzający ${odsloniec} ${odmiana(odsloniec, "raz", "razy", "razy")}
            sprawdzili Państwa numer telefonu lub adres e-mail.${oZapytaniach}
          </p>
        </div>`;
}

/**
 * Zaproszenie do odbioru profilu, wysyłane pojedynczo z panelu moderacji.
 *
 * CZEGO TU NIE MA I DLACZEGO: obietnicy ruchu. Katalog dopiero powstaje,
 * a zdanie o „setkach klientów” wraca jako pretensja przy pierwszej rozmowie
 * telefonicznej. To samo uzasadnienie co przy `CZYM_JESTESMY`.
 *
 * ZNIŻKA JEST OPARTA NA DACIE, nie na ogólniku. „Dedykowane zniżki” bez
 * wskazania komu i od kiedy to obietnica, której po roku nikt nie umie
 * rozliczyć. Data odbioru profilu siedzi w `companies.przejety_o`, a data
 * zaproszenia w `zaproszenia_do_przejecia`, więc listę uprawnionych wyciąga
 * się jednym zapytaniem.
 *
 * ZDANIE O REZYGNACJI jest obowiązkowe i trzeba go dotrzymać. Bez niego
 * wiadomość do firmy, która nie prosiła o kontakt, nie ma żadnego wyjścia
 * poza zgłoszeniem spamu, a to jest najdroższa możliwa odpowiedź: kasuje
 * reputację domeny, przez którą idą też kody weryfikacyjne.
 */
export function zaproszenieDoPrzejeciaProfilu(dane: {
  do: string;
  replyTo?: string;
  nazwaFirmy: string;
  miejscowosc: string;
  przypomnienie: boolean;
  odsloniec: number;
  zapytan: number;
  adresWizytowki: string;
  adresPrzejecia: string;
}): Email {
  const nazwa = bezpiecznyHtml(dane.nazwaFirmy);
  const pochwala = pochwalaWyniku(nazwa, dane.odsloniec, dane.zapytan);
  // Zastrzeżenie o małym ruchu przeczyłoby pochwale stojącej wyżej.
  const obietnica = pochwala
    ? "Zapytania, które przyjdą, trafią prosto do Państwa, a nie do nas."
    : `Katalog dopiero budujemy, więc nie obiecuję dużego ruchu. Obiecuję
          tyle, że zapytania, które przyjdą, trafią prosto do Państwa, a nie
          do nas.`;
  const wstep = dane.przypomnienie
    ? `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Pisaliśmy niedawno w sprawie profilu <strong>${nazwa}</strong>
          w katalogu <a href="${bezpiecznyHtml(dane.adresWizytowki)}" style="color: #8A5405;">Gościnnie</a>.
          Wiadomość mogła się zgubić, więc powtarzam krótko, o co chodzi.
        </p>`
    : `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Prowadzimy <a href="${bezpiecznyHtml(dane.adresWizytowki)}" style="color: #8A5405;">Gościnnie</a>,
          katalog lokali i usługodawców na wesela, komunie, chrzciny i imprezy firmowe.
          <strong>${nazwa}</strong> z ${bezpiecznyHtml(dane.miejscowosc)} jest u nas opisany
          na podstawie informacji z Państwa strony.
        </p>`;

  return {
    do: dane.do,
    ...(dane.replyTo ? { replyTo: dane.replyTo } : {}),
    temat: tematZaproszeniaDoPrzejecia(dane.nazwaFirmy, dane.przypomnienie),
    html: ramkaWiadomosci(
      dane.przypomnienie
        ? `Profil „${dane.nazwaFirmy}” nadal czeka`
        : `Profil „${dane.nazwaFirmy}” czeka na Państwa`,
      `
        ${wstep}
        ${pochwala}
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Profil możemy przekazać Państwu do prowadzenia. Po odbiorze da się
          poprawiać opis, cennik i zdjęcia, dodawać własne wydarzenia
          i odbierać zapytania o nie oraz o wynajem sal, bez prowizji
          od rezerwacji.
        </p>
        <div style="background: #FEF4E4; border: 1px solid #E2D5CA; border-radius: 14px; padding: 18px; margin-bottom: 18px;">
          <p style="font-size: 16px; font-weight: bold; margin: 0 0 8px 0; color: #241C2B;">
            Odbiór profilu jest bezpłatny
          </p>
          <p style="font-size: 14px; line-height: 1.6; margin: 0 0 14px 0; color: #3E3344;">
            Dostęp jest bezpłatny do końca 2027 roku. Firmom, które odbiorą
            profil teraz, przy wejściu planów płatnych damy zniżkę: datę odbioru
            zapisujemy u siebie, więc nie trzeba o niej przypominać.
            Kolejne narzędzia do pozyskiwania klientów dochodzą na bieżąco
            i obejmą Państwa bez dopłaty.
          </p>
          <p style="margin: 0;">
            <a href="${bezpiecznyHtml(dane.adresPrzejecia)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
              Odbierz profil „${nazwa}” →
            </a>
          </p>
        </div>
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 14px 0; color: #3E3344;">
          ${obietnica}
        </p>
        <p style="font-size: 15px; line-height: 1.6; margin: 0;">
          Jeśli coś w opisie wymaga poprawy albo nie chcą Państwo więcej
          wiadomości w tej sprawie, wystarczy odpisać na ten e-mail. Poprawimy
          albo przestaniemy pisać, zależnie od tego, o co poproszą.
        </p>
      `,
      `Wiadomość wysłana na publiczny adres kontaktowy firmy, w sprawie wpisu „${bezpiecznyHtml(dane.nazwaFirmy)}” w katalogu Gościnnie.`,
    ),
  };
}

/** Powiadomienie dla nas: ktoś zgłosił imprezę formularzem bez konta. */
export function noweZgloszenieImprezy(dane: {
  do: string;
  nazwaLokalu: string;
  nazwaImprezy: string;
  data: string;
  email: string;
  adresPanelu: string;
}): Email {
  return {
    do: dane.do,
    replyTo: dane.email,
    temat: `Zgłoszenie imprezy: ${dane.nazwaImprezy}`,
    html: ramkaWiadomosci(
      "Nowe zgłoszenie imprezy",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          <strong>${bezpiecznyHtml(dane.nazwaImprezy)}</strong>, ${bezpiecznyHtml(dane.nazwaLokalu)},
          ${bezpiecznyHtml(dane.data)}.<br/>
          Zgłasza: ${bezpiecznyHtml(dane.email)}
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresPanelu)}" style="color: #8A5405;">Sprawdź i opublikuj</a>
        </p>
      `,
    ),
  };
}

/**
 * Odpowiedź dla zgłaszającego po publikacji imprezy.
 *
 * Zaproszenie do odbioru profilu tylko wtedy, gdy nikt go jeszcze nie
 * prowadzi (`adresPrzejecia` puste znaczy „profil ma właściciela”).
 */
export function imprezaOpublikowana(dane: {
  do: string;
  nazwaImprezy: string;
  nazwaLokalu: string;
  adresImprezy: string;
  adresPrzejecia: string | null;
}): Email {
  const odbior = dane.adresPrzejecia
    ? `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 14px 0;">
          Lokal ${bezpiecznyHtml(dane.nazwaLokalu)} ma u nas gotowy profil. Mogą go Państwo
          bezpłatnie odebrać, dodać zdjęcia sali i samodzielnie zapowiadać kolejne wydarzenia.
        </p>
        <p style="margin: 0;">
          <a href="${bezpiecznyHtml(dane.adresPrzejecia)}" style="color: #8A5405;">Odbierz profil lokalu</a>
        </p>`
    : "";

  return {
    do: dane.do,
    temat: `„${dane.nazwaImprezy}” jest już w zapowiedziach`,
    html: ramkaWiadomosci(
      "Impreza jest opublikowana",
      `
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 18px 0;">
          Dziękujemy za zgłoszenie. Wydarzenie „${bezpiecznyHtml(dane.nazwaImprezy)}” ma już własną stronę.
        </p>
        <p style="margin: 0 0 22px 0;">
          <a href="${bezpiecznyHtml(dane.adresImprezy)}" style="display: inline-block; background: #F0A62E; color: #241C2B; font-weight: bold; text-decoration: none; padding: 12px 22px; border-radius: 10px;">
            Zobacz stronę imprezy
          </a>
        </p>
        ${odbior}
      `,
      "Wiadomość wysłana w odpowiedzi na zgłoszenie imprezy w Gościnnie. Jeśli coś trzeba poprawić, wystarczy odpisać.",
    ),
  };
}
