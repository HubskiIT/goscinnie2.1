import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import {
  adresOdpowiedziNaZapytanie,
  celOdpowiedziNaZapytanie,
  weryfikujPodpisResend,
  wyciagnijIdZapytania,
  wyczyscOdpowiedzZMaila,
} from "./odpowiedzi";
import { noweZapytanieDlaNieprzejetejFirmy } from "./szablony";

const UUID = "11111111-2222-4333-8444-555555555555";

describe("obsługa odpowiedzi mailowych na zapytania", () => {
  it("tworzy reply-to na subdomenie odbiorczej, a bez niej kieruje bezpośrednio do klienta", () => {
    expect(celOdpowiedziNaZapytanie(UUID, "anna@przyklad.pl", {})).toEqual({
      replyTo: "anna@przyklad.pl",
      przezSerwis: false,
    });
    expect(
      celOdpowiedziNaZapytanie(UUID, "anna@przyklad.pl", {
        RESEND_INBOUND_DOMENA: "odpowiedz.goscinnie.pl",
      }),
    ).toEqual({
      replyTo: `zapytanie+${UUID}@odpowiedz.goscinnie.pl`,
      przezSerwis: true,
    });
    expect(adresOdpowiedziNaZapytanie(UUID, {}, "anna@przyklad.pl")).toBe("anna@przyklad.pl");
    expect(adresOdpowiedziNaZapytanie(UUID, {})).toBe(KONTAKT_EMAIL);
    expect(
      adresOdpowiedziNaZapytanie(
        UUID,
        { RESEND_INBOUND_DOMENA: "odpowiedz.goscinnie.pl" },
        "anna@przyklad.pl",
      ),
    ).toBe(`zapytanie+${UUID}@odpowiedz.goscinnie.pl`);
  });

  it("dopasowuje instrukcję odpowiedzi w mailu do trybu Reply-To i pokazuje e-mail klienta", () => {
    const bezInbound = noweZapytanieDlaNieprzejetejFirmy({
      do: "recepcja@lokal.pl",
      replyTo: "anna@przyklad.pl",
      zapytanieId: UUID,
      nazwaFirmy: "Dworek Słoneczny",
      imieKlienta: "Anna",
      emailKlienta: "anna@przyklad.pl",
      telefonKlienta: null,
      dataWydarzenia: "2027-06-12",
      liczbaOsob: 80,
      wiadomosc: "Pytam o wolny termin.",
      adresWizytowki: "https://goscinnie.pl/f/dworek-sloneczny",
      adresPrzejecia: "https://goscinnie.pl/f/dworek-sloneczny/przejmij",
      odpowiedzPrzezSerwis: false,
    });
    expect(bezInbound.replyTo).toBe("anna@przyklad.pl");
    expect(bezInbound.temat).toBe("Zapytanie o termin 12.06.2027, 80 osób: Dworek Słoneczny");
    expect(bezInbound.html).toContain("E-mail: <strong>anna@przyklad.pl</strong>");
    expect(bezInbound.html).toContain("trafi bezpośrednio do klienta na adres");
    expect(bezInbound.html).not.toContain(
      "przekażemy Twoją wiadomość bezpośrednio do klienta w serwisie",
    );

    const zInbound = noweZapytanieDlaNieprzejetejFirmy({
      do: "recepcja@lokal.pl",
      replyTo: `zapytanie+${UUID}@odpowiedz.goscinnie.pl`,
      zapytanieId: UUID,
      nazwaFirmy: "Dworek Słoneczny",
      imieKlienta: "Anna",
      emailKlienta: "anna@przyklad.pl",
      telefonKlienta: null,
      dataWydarzenia: "2027-06-12",
      liczbaOsob: 80,
      wiadomosc: "Pytam o wolny termin.",
      adresWizytowki: "https://goscinnie.pl/f/dworek-sloneczny",
      adresPrzejecia: "https://goscinnie.pl/f/dworek-sloneczny/przejmij",
      odpowiedzPrzezSerwis: true,
    });
    expect(wyciagnijIdZapytania([], zInbound.temat)).toBe(UUID);
    expect(zInbound.html).toContain("E-mail: <strong>anna@przyklad.pl</strong>");
    expect(zInbound.html).toContain(
      "przekażemy Twoją wiadomość bezpośrednio do klienta w serwisie",
    );
  });

  it.each([
    ["2027-06-12", null, "Zapytanie o termin 12.06.2027: Dworek"],
    [null, 1, "Zapytanie od klienta, 1 osoba: Dworek"],
    [null, 12, "Zapytanie od klienta, 12 osób: Dworek"],
    [null, 23, "Zapytanie od klienta, 23 osoby: Dworek"],
    [null, null, "Zapytanie od klienta: Dworek"],
  ])("składa temat maila do firmy z tego, co klient podał (%s, %s)", (data, osoby, temat) => {
    const email = noweZapytanieDlaNieprzejetejFirmy({
      do: "recepcja@lokal.pl",
      replyTo: "anna@przyklad.pl",
      zapytanieId: UUID,
      nazwaFirmy: "Dworek",
      imieKlienta: "Anna",
      telefonKlienta: null,
      dataWydarzenia: data,
      liczbaOsob: osoby,
      wiadomosc: "Pytam o wolny termin.",
      adresWizytowki: "https://goscinnie.pl/f/dworek",
      adresPrzejecia: "https://goscinnie.pl/f/dworek/przejmij",
    });
    expect(email.temat).toBe(temat);
  });

  it("wyciąga UUID zapytania z adresu odbiorcy albo z tematu", () => {
    expect(
      wyciagnijIdZapytania([`Gościnnie <zapytanie+${UUID}@odpowiedz.goscinnie.pl>`], null),
    ).toBe(UUID);
    expect(wyciagnijIdZapytania(["kontakt@goscinnie.pl"], `Re: Nowe zapytanie [#${UUID}]`)).toBe(
      UUID,
    );
    expect(wyciagnijIdZapytania(["kontakt@goscinnie.pl"], "Zwykły temat")).toBeNull();
  });

  it("wycina cytowany wątek z odpowiedzi Gmail/Outlook i czyści HTML", () => {
    const odpowiedz = [
      "Dzień dobry, termin 15.08.2027 jest wolny. Zapraszamy do kontaktu!",
      "",
      "Pozdrawiam,",
      "Piotr",
      "",
      "W dniu 2026-12-09 14:00 Gościnnie napisał(a):",
      "> Klient zapytał o dostępność",
    ].join("\n");
    expect(wyczyscOdpowiedzZMaila(odpowiedz, null)).toBe(
      "Dzień dobry, termin 15.08.2027 jest wolny. Zapraszamy do kontaktu!\n\nPozdrawiam,\nPiotr",
    );

    expect(
      wyczyscOdpowiedzZMaila(null, "<p>Tak, mamy wolne!</p><div>On Wed, Dec 9 wrote:</div>"),
    ).toBe("Tak, mamy wolne!");
  });

  it("weryfikuje podpis webhooka Resend/Svix i odrzuca przestarzałe żądania", () => {
    const surowyKlucz = Buffer.from("sekret-testowy-32-bajty-dlugosci!").toString("base64");
    const sekret = `whsec_${surowyKlucz}`;
    const id = "msg_123";
    const ts = "1700000000";
    const cialo = '{"type":"email.received"}';
    const podpis = createHmac("sha256", Buffer.from(surowyKlucz, "base64"))
      .update(`${id}.${ts}.${cialo}`)
      .digest("base64");

    expect(
      weryfikujPodpisResend(
        cialo,
        { id, timestamp: ts, signature: `v1,${podpis}` },
        sekret,
        1_700_000_050 * 1000,
      ),
    ).toBe(true);

    expect(
      weryfikujPodpisResend(
        cialo,
        { id, timestamp: ts, signature: `v1,${podpis}` },
        sekret,
        1_700_001_000 * 1000,
      ),
    ).toBe(false);

    expect(
      weryfikujPodpisResend(
        cialo,
        { id, timestamp: ts, signature: "v1,zly-podpis" },
        sekret,
        1_700_000_050 * 1000,
      ),
    ).toBe(false);
  });
});
