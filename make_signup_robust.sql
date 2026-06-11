-- 1. ROBUST NEW USER SIGNUP TRIGGER (PREVENTS UNIQUE USERNAME CONFLICTS)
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

-- 2. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
