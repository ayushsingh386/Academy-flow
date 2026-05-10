-- ============================================================
-- FIX: Session persistence and RLS bypass for Owners
-- ============================================================

-- 1. Fix Academies Policy: Allow public discovery and owner access
-- This is critical for both the login page (discovery by slug) and dashboard (discovery by owner_id)
DROP POLICY IF EXISTS "academies_select_own" ON academies;
CREATE POLICY "academies_select_public" ON academies
  FOR SELECT USING (true);

-- 2. Ensure public.users is backfilled for all owners
-- This maps the user to their academy if they are the owner
INSERT INTO public.users (id, academy_id, role)
SELECT 
    owner_user_id as id, 
    id as academy_id,
    'Owner' as role
FROM academies
ON CONFLICT (id) DO UPDATE SET
    academy_id = EXCLUDED.academy_id,
    role = EXCLUDED.role
WHERE public.users.academy_id IS NULL;

-- 3. Robust get_user_academy_id helper
-- If the table lookup fails, we try to fall back to the metadata if possible
CREATE OR REPLACE FUNCTION get_user_academy_id()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    found_id UUID;
BEGIN
    -- 1. Try table lookup (fastest/cached)
    SELECT academy_id INTO found_id 
    FROM public.users 
    WHERE id = auth.uid()
    LIMIT 1;
    
    -- 2. If not found, try metadata fallback
    IF found_id IS NULL THEN
        found_id := (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid;
    END IF;
    
    -- 3. If still not found, try direct ownership check (for Owners)
    IF found_id IS NULL THEN
        SELECT id INTO found_id
        FROM public.academies
        WHERE owner_user_id = auth.uid()
        LIMIT 1;
    END IF;

    RETURN found_id;
END;
$$;

-- 4. Sync Trigger for Academy Creation/Owner Change
-- This ensures public.users is updated whenever an academy is assigned to an owner
CREATE OR REPLACE FUNCTION public.handle_academy_owner_change()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.users 
  SET academy_id = NEW.id
  WHERE id = NEW.owner_user_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_academy_owner_sync ON academies;
CREATE TRIGGER on_academy_owner_sync
  AFTER INSERT OR UPDATE OF owner_user_id ON academies
  FOR EACH ROW EXECUTE PROCEDURE public.handle_academy_owner_change();

