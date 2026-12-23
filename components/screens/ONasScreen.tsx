import Link from "next/link";
import { TRASY } from "@/lib/trasy";

interface Blok {
  tytul: string;
  tresc: string;
}

/**
 * Trzy rzeczy, które ta strona ma powiedzieć, i nic ponadto.
 *
 * Nie ma tu historii założenia, liczby użytkowników ani zdjęć zespołu,
 * bo każda z tych rzeczy musiałaby zostać zmyślona, a strona definiująca
 * podmiot jest ostatnim miejscem, w którym wolno coś zmyślić.
 */
const BLOKI: readonly Blok[] = [
  {
    tytul: "Co robimy",
    tresc:
      "Prowadzimy katalog sal, lokali i usługodawców na uroczystości: wesela, komunie, chrzciny, osiemnastki, stypy, andrzejki, sylwestra i przyjęcia firmowe. Obok katalogu działa giełda zleceń, na której opisujesz swoją uroczystość raz, a oferty przychodzą do Ciebie.",
  },
  {
    tytul: "Ile to kosztuje osobę, która szuka",
    tresc:
      "Nic. Przeglądanie katalogu, wystawienie zlecenia i odebranie ofert są bezpłatne i takie zostaną. Nie pobieramy prowizji od umowy, którą zawrzesz z lokalem, i nie bierzemy udziału w rozliczeniach między Wami.",
  },
  {
    tytul: "Z czego się utrzymujemy",
    tresc:
      "Dziś z niczego: do końca 2027 roku dodanie firmy, prowadzenie profilu i odpowiadanie na zlecenia są bezpłatne. Później chcemy utrzymywać się z rocznego abonamentu firm, które odpowiadają na zlecenia.",
  },
  {
    tytul: "Czego nie robimy",
    tresc:
      "Nie pośredniczymy w płatnościach, nie wystawiamy faktur za cudze usługi i nie ustalamy cen za lokale. Umowa jest zawierana bezpośrednio między Tobą a firmą, a my odpowiadamy za to, żebyście się znaleźli.",
  },
];

export function ONasScreen() {
  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#FBF7F4] text-[#241C2B] flex flex-col min-h-screen">
      <section className="grow px-6 sm:px-12 md:px-[130px] pt-14 pb-16">
        <h1 className="m-0 mb-4 font-fraunces font-normal text-[36px] sm:text-[44px] tracking-tight">
          O Gościnnie
        </h1>

        {/*
          Pierwszy akapit jest definicją podmiotu i dlatego zaczyna się od
          nazwy i od tego, czym Gościnnie jest. Wyszukiwarka i modele czytają
          początek strony jako odpowiedź na pytanie „co to jest”, a nazwa
          „Gościnnie” jest w polszczyźnie przysłówkiem, więc bez takiego
          zdania zostaje hasłem słownikowym.
        */}
        <p className="m-0 mb-10 text-[19px] leading-[1.6] text-[#3E3344] max-w-[70ch]">
          Gościnnie to polski katalog miejsc i usługodawców na uroczystości oraz giełda zleceń,
          dostępny pod adresem goscinnie.pl. Łączymy osoby organizujące przyjęcie z salami,
          restauracjami i firmami usługowymi. Katalog obejmuje całą Polskę, a teraz rozbudowujemy go
          przede wszystkim w okolicy Wrocławia.
        </p>

        <div className="grid gap-5 sm:grid-cols-2 mb-11">
          {BLOKI.map((blok) => (
            <div
              key={blok.tytul}
              className="border border-[#D9CCC2] rounded-[20px] bg-white p-7 shadow-sm"
            >
              <h2 className="m-0 mb-3 font-fraunces font-medium text-[22px]">{blok.tytul}</h2>
              <p className="m-0 text-[16px] leading-[1.65] text-[#3E3344]">{blok.tresc}</p>
            </div>
          ))}
        </div>

        <h2 className="m-0 mb-4 font-fraunces font-medium text-[26px]">Od czego zacząć</h2>
        <p className="m-0 mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] text-[#55485A]">
          <Link
            href={TRASY.lokale}
            className="font-semibold text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
          >
            Przejrzyj katalog lokali
          </Link>
          <Link
            href={TRASY.dodajZlecenie}
            className="font-semibold text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
          >
            Opisz swoją uroczystość i zbierz oferty
          </Link>
          <Link
            href={TRASY.dlaFirm}
            className="font-semibold text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
          >
            Dodaj swoją firmę
          </Link>
          <Link
            href={TRASY.kontakt}
            className="font-semibold text-[#8A5405] underline underline-offset-4 hover:text-[#241C2B]"
          >
            Napisz do nas
          </Link>
        </p>
      </section>
    </div>
  );
}
