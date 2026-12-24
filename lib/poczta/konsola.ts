import type { Email, Nadawca, PrzyjetyList } from "./index";

/**
 * Nadawca poczty dla lokalnego dev. Wypisuje email do konsoli
 * zamiast wysyłać go.
 */

export class KonsolaNadawca implements Nadawca {
  async wyslij(email: Email): Promise<PrzyjetyList> {
    console.info("[DEV] Email wysłany:");
    console.info(`  Do: ${email.do}`);
    if (email.replyTo) console.info(`  Reply-To: ${email.replyTo}`);
    console.info(`  Temat: ${email.temat}`);
    console.info(`  Treść:\n${email.html}`);
    return { id: null };
  }
}
