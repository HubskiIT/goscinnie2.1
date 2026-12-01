-- Cofnięcie 0020: wyłącza RLS i przywraca rolom Supabase uprawnienia,
-- które Supabase nadaje domyślnie. Żadne dane nie znikają.
--
-- Uwaga: cofnięcie ponownie otwiera bazę dla każdego, kto zna klucz `anon`.
-- Używaj go tylko lokalnie albo na chwilę, przy diagnozie.

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tableowner = current_user
  LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOR t IN
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tableowner = current_user
    LOOP
      EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated', t.tablename);
    END LOOP;
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated';
  END IF;
END
$$;
