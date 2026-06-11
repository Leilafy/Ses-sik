-- 1. CREATE LIVE CHAT TABLE
CREATE TABLE IF NOT EXISTS public.operation_chat (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT now(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT NOT NULL
);

-- 2. ENABLE ROW-LEVEL SECURITY
ALTER TABLE public.operation_chat ENABLE ROW LEVEL SECURITY;

-- 3. DEFINE POLICIES
-- Drop existing policies if they exist to avoid conflict
DROP POLICY IF EXISTS "Allow authenticated users to read chat messages" ON public.operation_chat;
DROP POLICY IF EXISTS "Allow authenticated users to insert chat messages" ON public.operation_chat;

CREATE POLICY "Allow authenticated users to read chat messages" 
    ON public.operation_chat FOR SELECT 
    TO authenticated 
    USING (true);

CREATE POLICY "Allow authenticated users to insert chat messages" 
    ON public.operation_chat FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Allow authenticated managers to delete chat messages"
    ON public.operation_chat FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role <> 'Ekip Personeli'
        )
    );

-- 4. ENABLE REALTIME FOR THIS TABLE
-- This line is absolutely crucial to make Supabase broadcast inserts in real-time
ALTER PUBLICATION supabase_realtime ADD TABLE public.operation_chat;

-- 5. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
