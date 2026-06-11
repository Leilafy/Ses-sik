-- 1. DROP OLD STATUS CHECK CONSTRAINT
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_status_check;

-- 2. ADD NEW STATUS CHECK CONSTRAINT INCLUDING 'Incomplete'
ALTER TABLE public.tasks ADD CONSTRAINT tasks_status_check CHECK (status IN ('Todo', 'InProgress', 'Done', 'Delayed', 'Incomplete'));

-- 3. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
