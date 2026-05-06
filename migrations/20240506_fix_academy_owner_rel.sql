
-- Fix relationship for super admin academy management
-- This allows PostgREST to join academies with auth.users to get owner details

-- 1. Ensure owner_user_id is correctly typed
ALTER TABLE academies ALTER COLUMN owner_user_id TYPE UUID USING owner_user_id::UUID;

-- 2. Add foreign key constraint to auth.users
-- Note: We use auth.users(id) which is the standard Supabase user table
ALTER TABLE academies 
DROP CONSTRAINT IF EXISTS fk_academies_owner,
ADD CONSTRAINT fk_academies_owner 
FOREIGN KEY (owner_user_id) 
REFERENCES auth.users(id) 
ON DELETE SET NULL;

-- 3. Update the default academy owner if it's missing (using the provided super admin email's ID if possible, or just keeping it null)
-- We'll try to find the user ID for ayushsingh43723@gmail.com
UPDATE academies 
SET owner_user_id = (SELECT id FROM auth.users WHERE email = 'ayushsingh43723@gmail.com' LIMIT 1)
WHERE id = '00000000-0000-0000-0000-000000000000' AND owner_user_id IS NULL;
