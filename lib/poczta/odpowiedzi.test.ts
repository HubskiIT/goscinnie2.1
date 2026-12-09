import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { KONTAKT_EMAIL } from "@/lib/serwis";
import {
  adresOdpowiedziNaZapytanie,
  weryfikujPodpisResend,
  wyciagnijIdZapytania,
  wyczyscOdpowiedzZMaila,
} from "./odpowiedzi";

const UUID = "11111111-2222-4333-8444-555555555555";

describe("obsługa odpowiedzi mailowych na zapytania", () => {
  it("tworzy reply-to na subdomenie odbiorczej lub spada do KONTAKT_EMAIL", () => {
    expect(adresOdpowiedziNaZapytanie(UUID, {})).toBe(KONTAKT_EMAIL);
    expect(
      adresOdpowiedziNaZapytanie(UUID, { RESEND_INBOUND_DOMENA: "odpowiedz.goscinnie.pl" }),
    ).toBe(`zapytanie+${UUID}@odpowiedz.goscinnie.pl`);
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
