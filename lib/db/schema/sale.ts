import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { companies } from "./katalog";
import { znacznikiCzasu } from "./typy";

/**
 * Sale i przestrzenie obiektu: to, co się naprawdę wynajmuje.
 *
 * DLACZEGO OSOBNA TABELA, A NIE KOLUMNY W `companies`. Bo obiekt i przestrzeń
 * to dwie różne rzeczy i tylko przy sali weselnej wyglądają na jedną. Hotel
 * ma salę na 450 osób, salę konferencyjną na 40 i restaurację, a `companies`
 * ma jedną parę `capacity_min`/`capacity_max`. Organizator konferencji na 40
 * osób nie znajdował takiego hotelu, bo filtr celował w liczbę 450.
 *
 * DLACZEGO OSOBNE KOLUMNY NA USTAWIENIA, A NIE JEDNA „POJEMNOŚĆ”. Ta sama
 * sala mieści 120 osób przy stołach i 200 w ustawieniu teatralnym. To nie
 * jest ta sama liczba podana inaczej, tylko odpowiedź na inne pytanie,
 * i każdy z tych dwóch klientów zadaje wyłącznie swoje.
 *
 * `pozycja` to numeracja, nie flaga „główna sala”: flaga pozwala zaznaczyć
 * dwie naraz albo żadną, a wtedy profil nie wie, od czego zacząć.
 *
 * Usunięcie sali to `archived_at`, nie skasowanie wiersza (zasada 5):
 * usunięta sala bywa wymieniona w wysłanych już zapytaniach klientów.
 */
export const venueSpaces = pgTable(
  "venue_spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    nazwa: text("nazwa").notNull(),
    pozycja: integer("pozycja").notNull(),

    metraz: integer("metraz"),
    miejscPrzyStolach: integer("miejsc_przy_stolach"),
    miejscNaStojaco: integer("miejsc_na_stojaco"),
    miejscTeatralnie: integer("miejsc_teatralnie"),
    miejscSzkolnie: integer("miejsc_szkolnie"),
    miejscPodkowa: integer("miejsc_podkowa"),

    /** Na ile części da się podzielić. Puste znaczy „nie dzieli się”. */
    dzieliSieNa: integer("dzieli_sie_na"),
    swiatloDzienne: boolean("swiatlo_dzienne"),
    klimatyzacja: boolean("klimatyzacja"),
    parkiet: boolean("parkiet"),
    scena: boolean("scena"),
    osobneWejscie: boolean("osobne_wejscie"),
    /** W centymetrach, żeby nie zaokrąglać: 3,2 m to 320. */
    wysokoscCm: integer("wysokosc_cm"),

    /*
     * Wyposażenie techniczne. Kolumny, nie tabela pozycji: lista jest
     * zamknięta i zatwierdzona, a wyposażenie wpisywane własnymi słowami
     * („nagłośnienie Bose”) nie jest kryterium wyszukiwania, tylko zdaniem
     * do opisu sali. Uzasadnienie w całości w migracji 0027.
     */
    rzutnik: boolean("rzutnik"),
    ekran: boolean("ekran"),
    naglosnienie: boolean("naglosnienie"),
    mikrofonBezprzewodowy: boolean("mikrofon_bezprzewodowy"),
    flipchart: boolean("flipchart"),
    wifi: boolean("wifi"),
    zaciemnienie: boolean("zaciemnienie"),
    oswietlenieSceniczne: boolean("oswietlenie_sceniczne"),

    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...znacznikiCzasu,
  },
  (t) => [
    uniqueIndex("venue_spaces_company_pozycja_uniq")
      .on(t.companyId, t.pozycja)
      .where(sql`${t.archivedAt} is null`),
    index("venue_spaces_company_idx").on(t.companyId),
    index("venue_spaces_miejsc_przy_stolach_idx")
      .on(t.miejscPrzyStolach)
      .where(sql`${t.archivedAt} is null and ${t.miejscPrzyStolach} is not null`),
    index("venue_spaces_miejsc_teatralnie_idx")
      .on(t.miejscTeatralnie)
      .where(sql`${t.archivedAt} is null and ${t.miejscTeatralnie} is not null`),
    // Tylko dwa zatwierdzone filtry wyposażenia. Reszta jest do czytania.
    index("venue_spaces_rzutnik_idx")
      .on(t.rzutnik)
      .where(sql`${t.archivedAt} is null and ${t.rzutnik} is true`),
    index("venue_spaces_wifi_idx")
      .on(t.wifi)
      .where(sql`${t.archivedAt} is null and ${t.wifi} is true`),
  ],
);

export type VenueSpace = typeof venueSpaces.$inferSelect;
