-- 1. DROP EXISTING CHECK CONSTRAINT ON PROFILES.ROLE AND ADD NEW ONE
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT conname
        FROM pg_constraint con
        INNER JOIN pg_class rel ON rel.oid = con.conrelid
        INNER JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
          AND rel.relname = 'profiles'
          AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) LIKE '%role%'
    LOOP
        EXECUTE 'ALTER TABLE public.profiles DROP CONSTRAINT ' || quote_ident(r.conname);
    END LOOP;
END $$;

-- 2. ADD COMPREHENSIVE ROLE CHECK CONSTRAINT
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
CHECK (role IN (
    'Admin', 
    'Ses & Işık Müdürü', 
    'Ses & Işık Müdür Yardımcısı', 
    'Etkinlik Müdürü', 
    'Etkinlik Müdür Yardımcısı', 
    'Sahne Müdürü', 
    'Etkinlik Koordinatörü', 
    'Ekip Personeli', 
    'Eğlence Müdürü', 
    'Eğlence Müdürü Asistanı'
));

-- 3. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
