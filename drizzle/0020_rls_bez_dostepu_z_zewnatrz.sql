-- Zamknięcie tabel przed dostępem z pominięciem aplikacji.
--
-- PO CO. Supabase wystawia każdą tabelę ze schematu public przez swoje
-- REST API (PostgREST) i nadaje rolom `anon` oraz `authenticated` pełne
-- uprawnienia do nowych tabel. Klucz roli `anon` jest z założenia jawny.
-- Bez RLS każdy, kto go zna, czyta i zmienia `users`, `sessions`,
-- `accounts`, `requests` i resztę bazy z pominięciem `lib/permissions.ts`,
-- czyli z pominięciem całej reguły „co kto widzi”.
--
-- DLACZEGO BEZ POLITYK. Aplikacja nie korzysta z REST API Supabase. Łączy się
-- przez Drizzle jako właściciel tabel, a właściciel tabeli omija RLS, dopóki
-- nie ustawi się FORCE ROW LEVEL SECURITY (tu celowo nie ustawiamy). Włączenie
-- RLS bez żadnej polityki daje więc dokładnie to, czego chcemy: aplikacja
-- działa jak dotąd, a każda inna rola dostaje zero wierszy i odmowę zapisu.
--
-- DLACZEGO PĘTLA, A NIE LISTA. Lista tabel zestarzałaby się przy pierwszej
-- nowej migracji. Nowe tabele pilnuje test `tests/rls.test.ts`, który pada,
-- gdy jakakolwiek tabela w public nie ma włączonego RLS.
--
-- POMIJAMY tabele, których nie jesteśmy właścicielem. W Supabase to
-- `spatial_ref_sys` z PostGIS, należąca do `supabase_admin`: nie da się jej
-- zmienić z poziomu migracji i zawiera wyłącznie publiczny słownik układów
-- współrzędnych.
--
-- DODATKOWO odbieramy rolom `anon` i `authenticated` uprawnienia do tabel,
-- także tych tworzonych w przyszłości. Lokalnie tych ról nie ma, więc ten
-- krok wykonuje się tylko tam, gdzie istnieją.

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tableowner = current_user
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOR t IN
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tableowner = current_user
    LOOP
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t.tablename);
    END LOOP;
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated';
  END IF;
END
$$;
