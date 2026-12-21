import { sql } from "drizzle-orm";
import { date, index, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { events } from "./imprezy";
import { companies } from "./katalog";

/**
 * Cele odnośnika `/wyjscie/[slug]`. Tylko te cztery wolno podać w adresie.
 *
 * Odsłonięć kontaktu tu nie ma i nie może być: robot, który wszedłby pod
 * `/wyjscie/...?cel=pokaz_telefon`, zepsułby licznik trafiający do firm.
 */
export const CELE_WYJSCIA = ["strona", "telefon", "mapa", "impreza"] as const;
export type CelWyjscia = (typeof CELE_WYJSCIA)[number];

/** Dane, które klient odsłania na profilu przyciskiem. */
export const DANE_KONTAKTOWE = ["telefon", "email"] as const;
export type DanaKontaktowa = (typeof DANE_KONTAKTOWE)[number];

/** Pod jakim celem liczymy odsłonięcie każdej z nich. Uzasadnienie w migracji 0036. */
export const CEL_ODSLONIECIA = {
  telefon: "pokaz_telefon",
  email: "pokaz_email",
} as const satisfies Record<DanaKontaktowa, string>;

/**
 * Wszystko, co liczymy. Słownik, nie swobodny tekst: zestaw jest zamknięty
 * i pilnuje go CHECK z migracji 0026, rozszerzony w 0036.
 */
export const CELE_PRZEJSCIA = [
  ...CELE_WYJSCIA,
  CEL_ODSLONIECIA.telefon,
  CEL_ODSLONIECIA.email,
] as const;
export type CelPrzejscia = (typeof CELE_PRZEJSCIA)[number];

/**
 * Ile razy ktoś przeszedł z profilu w Gościnnie dalej: na stronę lokalu,
 * w numer telefonu, w trasę dojazdu albo na stronę imprezy.
 *
 * JEDEN WIERSZ NA FIRMĘ, CEL I DZIEŃ, nie na kliknięcie. Uzasadnienie stoi
 * w komentarzu migracji 0024 i jest krótkie: w tej tabeli nie ma ani jednej
 * kolumny, z której dałoby się odtworzyć, kto kliknął. Prywatność wynika
 * z kształtu tabeli, a nie z tego, że ktoś pamiętał nie zapisywać adresu IP.
 *
 * `ile` rośnie przez `on conflict do update`, więc dwa kliknięcia tego samego
 * dnia nie dają dwóch wierszy i nie gubią się przy równoległych żądaniach:
 * zwiększenie dzieje się po stronie bazy, nie przez odczyt i zapis w Node.
 */
export const przejscia = pgTable(
  "przejscia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    /** Impreza, z której karty wyszło przejście. Puste znaczy „z profilu lokalu”. */
    eventId: uuid("event_id").references(() => events.id),
    cel: text("cel").notNull().$type<CelPrzejscia>(),
    dzien: date("dzien").notNull().default(sql`current_date`),
    ile: integer("ile").notNull().default(0),
  },
  (t) => [
    /*
     * Dwa indeksy częściowe, bo Postgres liczy każdy NULL w indeksie
     * unikalnym za osobną wartość. Jeden wspólny indeks przepuszczałby
     * dowolnie wiele wierszy „z profilu lokalu” na ten sam dzień.
     */
    uniqueIndex("przejscia_lokal_dzien_uniq")
      .on(t.companyId, t.cel, t.dzien)
      .where(sql`${t.eventId} is null`),
    uniqueIndex("przejscia_impreza_dzien_uniq")
      .on(t.companyId, t.eventId, t.cel, t.dzien)
      .where(sql`${t.eventId} is not null`),
    index("przejscia_lokal_dzien_idx").on(t.companyId, t.dzien),
  ],
);

export type Przejscie = typeof przejscia.$inferSelect;
