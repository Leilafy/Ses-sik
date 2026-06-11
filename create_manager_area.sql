-- 1. CREATE MANAGER NOTES TABLE
CREATE TABLE IF NOT EXISTS public.manager_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT now(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    date DATE DEFAULT CURRENT_DATE
);

-- 2. CREATE MANAGER FILES TABLE
CREATE TABLE IF NOT EXISTS public.manager_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT now(),
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_size INTEGER,
    date DATE DEFAULT CURRENT_DATE
);

-- 3. ENABLE ROW-LEVEL SECURITY
ALTER TABLE public.manager_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_files ENABLE ROW LEVEL SECURITY;

-- 4. DEFINE POLICIES
DROP POLICY IF EXISTS "Allow authenticated users to read manager notes" ON public.manager_notes;
CREATE POLICY "Allow authenticated users to read manager notes" 
    ON public.manager_notes FOR SELECT 
    TO authenticated 
    USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to insert manager notes" ON public.manager_notes;
CREATE POLICY "Allow authenticated users to insert manager notes" 
    ON public.manager_notes FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "Allow authenticated managers to delete manager notes" ON public.manager_notes;
CREATE POLICY "Allow authenticated managers to delete manager notes"
    ON public.manager_notes FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role <> 'Ekip Personeli'
        )
    );

DROP POLICY IF EXISTS "Allow authenticated users to read manager files" ON public.manager_files;
CREATE POLICY "Allow authenticated users to read manager files" 
    ON public.manager_files FOR SELECT 
    TO authenticated 
    USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to insert manager files" ON public.manager_files;
CREATE POLICY "Allow authenticated users to insert manager files" 
    ON public.manager_files FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = uploaded_by);

DROP POLICY IF EXISTS "Allow authenticated managers to delete manager files" ON public.manager_files;
CREATE POLICY "Allow authenticated managers to delete manager files"
    ON public.manager_files FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role <> 'Ekip Personeli'
        )
    );

-- 5. ENABLE REALTIME
ALTER PUBLICATION supabase_realtime ADD TABLE public.manager_notes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.manager_files;

-- 6. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
