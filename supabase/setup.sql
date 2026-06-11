-- DIGITAL OPERATION AND BROADCAST MANAGEMENT SYSTEM SETUP
-- Clean, Supabase-compatible version (Safest)

-- 1. INITIAL EXTENSIONS
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper to safely add tables to publication
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;
END $$;

-- 1. VIDEOS TABLE
CREATE TABLE IF NOT EXISTS videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    file_url TEXT NOT NULL,
    thumbnail_url TEXT,
    duration INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. PLAYLISTS TABLE
CREATE TABLE IF NOT EXISTS playlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    type TEXT CHECK (type IN ('video', 'music')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. PLAYLIST ITEMS TABLE
CREATE TABLE IF NOT EXISTS playlist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    playlist_id UUID REFERENCES playlists(id) ON DELETE CASCADE,
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE,
    music_path TEXT,
    order_index INTEGER NOT NULL,
    UNIQUE(playlist_id, order_index)
);

-- 4. AGENTS TABLE
CREATE TABLE IF NOT EXISTS agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    device_ip TEXT,
    status TEXT DEFAULT 'offline',
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. SCREENS (KIOSK) TABLE
CREATE TABLE IF NOT EXISTS screens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    active_playlist_id UUID REFERENCES playlists(id),
    fallback_playlist_id UUID REFERENCES playlists(id),
    is_active BOOLEAN DEFAULT true,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. ZONES (MUSIC) TABLE
CREATE TABLE IF NOT EXISTS zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    device_name TEXT,
    agent_id UUID REFERENCES agents(id),
    is_active BOOLEAN DEFAULT true,
    current_playlist_id UUID REFERENCES playlists(id),
    volume INTEGER DEFAULT 50,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. MACROS TABLE
CREATE TABLE IF NOT EXISTS macros (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    command_type TEXT CHECK (command_type IN ('exe', 'bat', 'powershell', 'jriver_command')),
    command TEXT NOT NULL,
    target_agent_id UUID REFERENCES agents(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. SCHEDULE RULES TABLE
CREATE TABLE IF NOT EXISTS schedule_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT CHECK (target_type IN ('screen', 'zone')),
    target_id UUID NOT NULL,
    playlist_id UUID REFERENCES playlists(id),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    days_of_week INTEGER[] DEFAULT '{1,2,3,4,5,6,7}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. LOGS TABLE
CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT CHECK (type IN ('kiosk', 'music', 'system')),
    message TEXT NOT NULL,
    status TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. PROFILES TABLE
-- Note: Using UUID but not hard-referencing auth.users directly as a FK in the DDL
-- to prevent schema cache introspection errors in some Supabase versions.
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY,
    username TEXT UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT CHECK (role IN ('Admin', 'Ses & Işık Müdürü', 'Ses & Işık Müdür Yardımcısı', 'Etkinlik Müdürü', 'Etkinlik Müdür Yardımcısı', 'Sahne Müdürü', 'Etkinlik Koordinatörü', 'Ekip Personeli', 'Eğlence Müdürü', 'Eğlence Müdürü Asistanı')),
    active BOOLEAN DEFAULT true,
    job_positions UUID[],
    assigned_areas UUID[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 11. JOB POSITIONS TABLE
CREATE TABLE IF NOT EXISTS job_positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 12. AREAS (VENUES) TABLE
CREATE TABLE IF NOT EXISTS areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    type TEXT,
    capacity INTEGER,
    tech_specs TEXT,
    notes TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 13. ARTIST GROUPS TABLE (Renamed from "groups")
CREATE TABLE IF NOT EXISTS artist_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    type TEXT,
    member_count INTEGER DEFAULT 1,
    contact TEXT,
    standard_rider TEXT,
    tech_notes TEXT,
    past_performance_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 14. INVENTORY TABLE
CREATE TABLE IF NOT EXISTS inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT CHECK (category IN ('Audio', 'Light', 'Visual', 'Stage', 'Tech', 'Other')),
    brand_model TEXT,
    serial_no TEXT,
    instances JSONB,
    quantity INTEGER DEFAULT 1,
    location TEXT,
    status TEXT CHECK (status IN ('Available', 'In Use', 'Maintenance', 'Broken')),
    next_maintenance_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 15. EVENTS TABLE
CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    type TEXT,
    date TEXT,
    time TIME,
    area_id UUID REFERENCES areas(id),
    artist_group_id UUID REFERENCES artist_groups(id),
    status TEXT CHECK (status IN ('Draft', 'Upcoming', 'Active', 'Completed', 'Cancelled')),
    notes TEXT,
    is_standard BOOLEAN DEFAULT false,
    day_of_week INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 16. SHIFT TEMPLATES TABLE
CREATE TABLE IF NOT EXISTS shift_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    department TEXT,
    tasks JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 17. SHIFTS TABLE
CREATE TABLE IF NOT EXISTS shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date TEXT NOT NULL,
    name TEXT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    department TEXT,
    template_id UUID REFERENCES shift_templates(id),
    assignees UUID[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 18. TASKS TABLE
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE,
    event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    assignee_id UUID,
    status TEXT CHECK (status IN ('Todo', 'InProgress', 'Done', 'Delayed')) DEFAULT 'Todo',
    target_time TIME,
    priority TEXT CHECK (priority IN ('Normal', 'Critical')) DEFAULT 'Normal',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 19. CHECKLISTS TABLE
CREATE TABLE IF NOT EXISTS checklists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    items JSONB NOT NULL DEFAULT '[]',
    approved_by UUID,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 20. RIDERS TABLE
CREATE TABLE IF NOT EXISTS riders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    is_template BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 21. RIDER ITEMS TABLE
CREATE TABLE IF NOT EXISTS rider_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rider_id UUID REFERENCES riders(id) ON DELETE CASCADE,
    category TEXT CHECK (category IN ('Audio', 'Light', 'Visual', 'Stage', 'Tech', 'Other')),
    inventory_id UUID REFERENCES inventory(id),
    custom_item TEXT,
    quantity INTEGER DEFAULT 1,
    status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Available', 'Missing', 'Broken')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 22. MAINTENANCE LOGS TABLE
CREATE TABLE IF NOT EXISTS maintenance_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_id UUID REFERENCES inventory(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    performed_by UUID,
    cost DECIMAL(10,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 23. ISSUE REPORTS TABLE
CREATE TABLE IF NOT EXISTS issue_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    inventory_id UUID REFERENCES inventory(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved', 'Junk')),
    priority TEXT DEFAULT 'Normal' CHECK (priority IN ('Normal', 'High', 'Critical')),
    reported_by UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 24. PERFORMANCE LOGS TABLE
CREATE TABLE IF NOT EXISTS performance_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    type TEXT NOT NULL,
    score INTEGER,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 25. FUNCTIONS & TRIGGERS

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_username TEXT;
  v_count INTEGER;
BEGIN
  v_username := COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1));
  
  -- Check if username already exists for a different user
  SELECT COUNT(*) INTO v_count FROM public.profiles WHERE username = v_username AND id != new.id;
  
  IF v_count > 0 THEN
    -- Append a short random string to guarantee uniqueness
    v_username := v_username || '_' || substring(gen_random_uuid()::text, 1, 4);
  END IF;

  INSERT INTO public.profiles (id, full_name, username, role, active)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', new.email),
    v_username,
    COALESCE(new.raw_user_meta_data->>'role', 'Ekip Personeli'),
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    username = EXCLUDED.username,
    role = EXCLUDED.role;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call the function on signup
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created') THEN
        CREATE TRIGGER on_auth_user_created
          AFTER INSERT ON auth.users
          FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Trigger setup skipped or managed by dashboard.';
END $$;

-- Admin RPC: Create User
CREATE OR REPLACE FUNCTION admin_create_user(
  target_email TEXT,
  target_password TEXT,
  target_full_name TEXT,
  target_role TEXT,
  target_job_positions UUID[] DEFAULT '{}'
) RETURNS VOID AS $$
DECLARE
  new_uid UUID;
BEGIN
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, 
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, 
    created_at, updated_at, is_super_admin
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', target_email, 
    crypt(target_password, gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}', 
    jsonb_build_object('full_name', target_full_name, 'role', target_role, 'username', split_part(target_email, '@', 1)),
    now(), now(), false
  ) RETURNING id INTO new_uid;

  UPDATE public.profiles 
  SET job_positions = target_job_positions 
  WHERE id = new_uid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin RPC: Delete User
CREATE OR REPLACE FUNCTION admin_delete_user(target_uid UUID) 
RETURNS VOID AS $$
BEGIN
  DELETE FROM auth.users WHERE id = target_uid;
  DELETE FROM public.profiles WHERE id = target_uid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 26. SECURITY & POLICIES

-- Enable RLS
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END LOOP;
END $$;

-- Universal Policies (Read for all, Write for authenticated)
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Public Read" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Public Read" ON public.%I FOR SELECT USING (true)', t);
        EXECUTE format('DROP POLICY IF EXISTS "Auth Write Access" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Auth Write Access" ON public.%I FOR ALL USING (auth.role() = ''authenticated'')', t);
    END LOOP;
END $$;

-- 27. REALTIME ENABLE
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = t) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
END $$;

-- 28. ADD TARGET_TIME TO TASKS
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS target_time TEXT;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS area_id UUID REFERENCES public.areas(id);
