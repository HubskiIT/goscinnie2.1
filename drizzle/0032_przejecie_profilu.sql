-- Kiedy profil firmy trafił w ręce prawdziwego właściciela.
--
-- PROBLEM. `lib/db/odbiorcy-firm.ts` rozstrzygało o przejęciu profilu przez
-- pytanie „czy ta firma ma w ogóle jakiegoś członka w company_members”.
-- To pytanie o dostęp do panelu, nie o przejęcie. Moderator dostaje ten dostęp
-- do każdego wpisu z pozyskania w chwili publikacji, bo inaczej nie ma czym
-- poprawić literówki w opisie: `utworzOgloszenieModeratora` wstawia mu
-- członkostwo razem z firmą.
--
-- Skutek był taki, że warunek „ma członka” był prawdziwy dla wszystkich wpisów
-- z pozyskań naraz, czyli dla całego katalogu. Flaga `nieprzejetyProfil` nigdy
-- nie przyjęła wartości prawda, więc:
--   1. zapytania klientów szły na konto moderatora zamiast na adres lokalu,
--   2. szablon `noweZapytanieDlaNieprzejetejFirmy` nie wyszedł ani razu,
--   3. zaproszenie do bezpłatnego przejęcia profilu nie dotarło do nikogo.
-- Adresy firm leżały przy tym gotowe w `pozyskania.email` i nie były czytane.
--
-- DLACZEGO KOLUMNA, A NIE SPRYTNIEJSZY WARUNEK. Bo dwie różne sprawy
-- potrzebują dwóch różnych odpowiedzi, a nie jednej tabeli czytanej na dwa
-- sposoby. `company_members` odpowiada „kto ma dostęp”, ta kolumna odpowiada
-- „czy ktoś z firmy już tu jest”. Warunek sklejony z roli użytkownika albo
-- z obecności wiersza w pozyskaniach działa dziś i rozsypie się przy pierwszym
-- moderatorze, który założy własną salę (zasada 8: czytelne ponad sprytne).
--
-- Nullowalna, bez wartości domyślnej: `now()` w domyślnej znaczyłoby, że każdy
-- nowy wiersz jest przejęty w chwili wstawienia, czyli dokładnie to kłamstwo,
-- które ta kolumna ma usunąć.

ALTER TABLE "companies" ADD COLUMN "przejety_o" timestamp with time zone;--> statement-breakpoint

-- UZUPEŁNIENIE ZASTANYCH WIERSZY.
--
-- Przejęty jest ten profil, który albo nie powstał z pozyskania (czyli założył
-- go człowiek w kreatorze na własnym koncie), albo ma zatwierdzony wniosek
-- o przejęcie. Wszystko inne to wpis trzymany przez moderację i zostaje puste.
--
-- Celowo nie pytamy tu o `users.role`. Rola mówi, kim ktoś jest w serwisie,
-- a nie czy ta konkretna firma została przejęta, i rozjedzie się z prawdą
-- w chwili, gdy moderator doda własny lokal.
--
-- Data bierze się ze zdarzenia, które naprawdę oznaczało przejęcie: z chwili
-- rozpatrzenia wniosku, a gdy wniosku nie było, z chwili powstania wiersza.
UPDATE "companies" c
SET "przejety_o" = COALESCE(
  (
    SELECT MAX(k."rozpatrzono_o")
    FROM "company_claims" k
    WHERE k."company_id" = c."id" AND k."status" = 'approved'
  ),
  c."created_at"
)
WHERE
  NOT EXISTS (
    SELECT 1 FROM "pozyskania" p WHERE p."company_id" = c."id"
  )
  OR EXISTS (
    SELECT 1 FROM "company_claims" k
    WHERE k."company_id" = c."id" AND k."status" = 'approved'
  );--> statement-breakpoint

-- Pod pytanie „które profile czekają jeszcze na właściciela”, zadawane przy
-- każdym zapytaniu klienta i przy przypomnieniach z crona.
CREATE INDEX "companies_nieprzejete_idx"
  ON "companies" ("id")
  WHERE "przejety_o" IS NULL;
