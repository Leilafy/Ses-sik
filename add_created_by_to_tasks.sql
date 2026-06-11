-- 1. ADD CREATED_BY COLUMN TO TASKS TABLE
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id);

-- 2. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
