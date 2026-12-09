/**
 * Wyciąganie faktów z tekstu ogłoszenia.
 *
 * Reguła, której te testy pilnują, brzmi: lepiej nie zapisać nic, niż zapisać
 * domysł. Nieścisłość w opisie jest nieścisłością, a nieprawda w polu „nocleg
 * na miejscu” to klient, który przyjechał na oględziny po nic.
 *
 * Dlatego połowa tych testów sprawdza, czego moduł NIE zapisuje: przy dwóch
 * różnych liczbach, przy samym słowie „parking” bez określenia i przy słowie
 * „hotel” bez wzmianki o pokojach.
 */
import { describe, expect, it } from "vitest";
import {
  maCoZapisac,
  type ObecneSzczegoly,
  wyciagnijFakty,
  zmianyDlaWpisu,
} from "@/lib/pozyskania/wyciag";

describe("wyciąganie faktów z ogłoszenia", () => {
  it("bierze metraż, pojemność i pokoje, gdy źródło podaje je wprost", () => {
    const fakty = wyciagnijFakty(
      "Sala Concertum ma 490 m² i mieści do 450 osób. Hotel ma 134 pokoje.",
    );

    expect(fakty.metraz).toBe(490);
    expect(fakty.miejsc).toBe(450);
    expect(fakty.pokoi).toBe(134);
    expect(fakty.nocleg).toBe("na-miejscu");
    expect(maCoZapisac(fakty)).toBe(true);
  });

  it("dwie różne liczby osób to „nie wiadomo”, a nie pierwsza z brzegu", () => {
    const fakty = wyciagnijFakty("Sala na 120 osób, mniejsza na 60 osób.");

    /*
     * To jest sedno. „Weź pierwszą” dałoby tu 120, czyli pojemność jednej
     * sali podaną jako pojemność obiektu. Przy filtrze „sala na 100 osób”
     * ten obiekt wyszedłby w wynikach, choć nikt nie obiecał takiej sali.
     */
    expect(fakty.miejsc).toBeNull();
    expect(fakty.watpliwosci.join(" ")).toContain("liczba osób");
  });

  it("ta sama liczba powtórzona kilka razy nie jest sprzecznością", () => {
    const fakty = wyciagnijFakty("Sala na 80 osób. Przyjmujemy grupy do 80 osób.");
    expect(fakty.miejsc).toBe(80);
    expect(fakty.watpliwosci).toEqual([]);
  });

  it("samo słowo „parking” nie rozstrzyga, czy bezpłatny", () => {
    const fakty = wyciagnijFakty("Przy obiekcie parking dla gości.");

    expect(fakty.parking).toBeNull();
    expect(fakty.watpliwosci.join(" ")).toContain("parking");
  });

  it("jawne określenie parkingu rozstrzyga, w obie strony", () => {
    expect(wyciagnijFakty("Bezpłatny parking przy obiekcie.").parking).toBe("bezplatny");
    expect(wyciagnijFakty("Parking płatny, 20 zł za dobę.").parking).toBe("platny");
  });

  it("sprzeczny opis parkingu nie daje żadnej wartości", () => {
    const fakty = wyciagnijFakty("Bezpłatny parking dla gości, parking płatny dla autokarów.");
    expect(fakty.parking).toBeNull();
    expect(fakty.watpliwosci.join(" ")).toContain("parking");
  });

  it("słowo „hotel” bez wzmianki o pokojach nie daje noclegu", () => {
    /*
     * „Hotel” bywa nazwą restauracji, a sala „przy hotelu” nie jest hotelem.
     * Instancja pozytywna jest w pierwszym teście: tam padła liczba pokoi.
     */
    const fakty = wyciagnijFakty("Sala bankietowa przy Hotelu Pod Różą, na 150 osób.");
    expect(fakty.nocleg).toBeNull();
    expect(fakty.pokoi).toBeNull();
    expect(fakty.miejsc).toBe(150);
  });

  it("liczby poza sensownym zakresem odrzucamy zamiast zapisywać", () => {
    // Rok w tekście łatwo wygląda jak metraż przy nieostrożnym wzorcu.
    const fakty = wyciagnijFakty("Dwór z 1908 roku, sala 7000 m².");
    expect(fakty.metraz).toBeNull();
    expect(fakty.watpliwosci.join(" ")).toContain("metraż");
  });

  it("pusty i nic nieznaczący opis nie daje nic do zapisania", () => {
    expect(maCoZapisac(wyciagnijFakty(""))).toBe(false);
    expect(maCoZapisac(wyciagnijFakty("Zapraszamy serdecznie na niezapomniane chwile."))).toBe(
      false,
    );
  });

  it("miejsca parkingowe liczymy osobno od rodzaju parkingu", () => {
    const fakty = wyciagnijFakty("Bezpłatny parking na 40 miejsc postojowych.");
    expect(fakty.parking).toBe("bezplatny");
    expect(fakty.miejscParkingowych).toBe(40);
  });

  it("spacja w liczbie nie psuje odczytu", () => {
    expect(wyciagnijFakty("Sala 1 200 m².").metraz).toBe(1200);
  });
});

describe("co wolno uzupełnić", () => {
  const puste: ObecneSzczegoly = {
    seatsSeated: null,
    lodging: null,
    lodgingRooms: null,
    parking: null,
    parkingSpots: null,
  };

  it("uzupełnia puste pola faktami ze źródła", () => {
    const fakty = wyciagnijFakty("Sala na 150 osób, bezpłatny parking, 12 pokoi.");
    const zmiany = zmianyDlaWpisu(puste, fakty);

    expect(zmiany).toEqual({
      seatsSeated: 150,
      lodging: "na-miejscu",
      lodgingRooms: 12,
      parking: "bezplatny",
    });
  });

  it("nie nadpisuje tego, co firma wpisała sama", () => {
    /*
     * To jest najważniejsza reguła tego modułu. Właściciel, który poprawił
     * pojemność w panelu, ma rację, a nie ogłoszenie sprzed pół roku.
     * Skrypt nadpisujący cudzą pracę jest gorszy niż jego brak, bo szkodę
     * widać dopiero wtedy, gdy klient przyjedzie na oględziny.
     */
    const wypelnione: ObecneSzczegoly = {
      seatsSeated: 90,
      lodging: "brak",
      lodgingRooms: null,
      parking: "uliczny",
      parkingSpots: null,
    };
    const fakty = wyciagnijFakty("Sala na 150 osób, bezpłatny parking, 12 pokoi.");
    const zmiany = zmianyDlaWpisu(wypelnione, fakty);

    // Pojemność, nocleg i parking zostają nietknięte.
    expect(zmiany.seatsSeated).toBeUndefined();
    expect(zmiany.lodging).toBeUndefined();
    expect(zmiany.parking).toBeUndefined();
    // A puste pole obok nadal da się uzupełnić: nie blokujemy całego wpisu.
    expect(zmiany.lodgingRooms).toBe(12);
  });

  it("z niejednoznacznego źródła nie wynika żadna zmiana", () => {
    const fakty = wyciagnijFakty("Sala na 120 osób, druga na 60 osób. Przy obiekcie parking.");
    expect(zmianyDlaWpisu(puste, fakty)).toEqual({});
  });
});
