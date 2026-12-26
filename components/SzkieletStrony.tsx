/**
 * Szkielet strony publicznej pokazywany, dopóki strona czyta dane.
 *
 * DLACZEGO TO MUSI ISTNIEĆ
 *
 * Linki w nagłówku i na kartach to klienckie `<Link>`, więc przejście między
 * stronami nie jest przeładowaniem: przeglądarka nie rysuje własnego paska
 * ładowania. Bez granicy Suspense router czekał w ciszy na całą odpowiedź,
 * a człowiek widział niezmieniony ekran i klikał drugi raz. Ten sam problem
 * panel rozwiązał wcześniej własnym `loading.tsx`.
 *
 * Drugi zysk: Next pobiera z wyprzedzeniem stronę widoczną w linku aż do tej
 * granicy, więc szkielet pojawia się natychmiast po kliknięciu, a treść
 * dopływa za nim.
 *
 * GDZIE WOLNO GO PODPIĄĆ
 *
 * Tylko w `loading.tsx`, pod którym żadna strona nie woła `notFound()`. Granica
 * Suspense wysyła nagłówki odpowiedzi od razu, ze statusem 200, więc późniejsze
 * `notFound()` pokazuje „Nie ma takiej strony” z kodem 200 (miękkie 404).
 * Dlatego nie ma wspólnego `app/(publiczne)/loading.tsx`, tylko osobny plik
 * przy każdej trasie statycznej, a tam, gdzie obok strony leży `[parametr]`,
 * strona i szkielet siedzą w grupie `(lista)` albo `(start)`. Pilnuje tego
 * `tests/miekkie-404.test.ts`.
 *
 * KSZTAŁT
 *
 * Ogólny, bo ten sam komponent obsługuje listy i strony formularzy: nagłówek
 * z tytułem, a pod nim siatka kart. Kolor `linen`, nie miodowy: miodowy
 * oznacza fakty i działania, nigdy brak (docs/tokeny.md, zasada 2).
 */
export function SzkieletStrony() {
  return (
    <main className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 md:px-[130px] pt-10 pb-20 bg-[#FBF7F4] text-[#241C2B]">
      <p role="status" className="sr-only">
        Wczytujemy stronę.
      </p>

      <div aria-hidden className="animate-pulse">
        <div className="h-[14px] w-[160px] rounded-[6px] bg-[#F2E9E2]" />
        <div className="mt-5 h-[44px] w-[420px] max-w-full rounded-[10px] bg-[#F2E9E2]" />
        <div className="mt-4 h-[16px] w-[560px] max-w-full rounded-[6px] bg-[#F2E9E2]" />
        <div className="mt-2 h-[16px] w-[380px] max-w-full rounded-[6px] bg-[#F2E9E2]" />

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {["a", "b", "c", "d", "e", "f"].map((klucz) => (
            <div
              key={klucz}
              className="border border-[#E2D5CA] rounded-[18px] bg-white overflow-hidden"
            >
              <div className="h-[170px] bg-[#F2E9E2]" />
              <div className="p-5">
                <div className="h-[22px] w-[70%] rounded-[8px] bg-[#F2E9E2]" />
                <div className="mt-3 h-[14px] w-[50%] rounded-[6px] bg-[#F2E9E2]" />
                <div className="mt-5 h-[14px] w-full rounded-[6px] bg-[#F2E9E2]" />
                <div className="mt-2 h-[14px] w-[85%] rounded-[6px] bg-[#F2E9E2]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
