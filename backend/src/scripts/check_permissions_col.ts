
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

async function addPermissionsColumn() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = createClient(url!, key!);

  console.log('Attempting to add "permissions" column to "staff" table...');

  // Since we can't run ALTER TABLE via from(), we check if there's a way.
  // Many AcademyFlow setups have a 'exec_sql' or similar RPC.
  // Let's try to see if we can just do it via a direct fetch to see if it exists.
  
  const { error: checkError } = await supabase.from('staff').select('permissions').limit(1);
  
  if (checkError && checkError.message.includes('column "permissions" does not exist')) {
    console.log('Column "permissions" is indeed missing.');
    console.log('IMPORTANT: Please run this SQL in your Supabase Dashboard SQL Editor:');
    console.log('ALTER TABLE staff ADD COLUMN permissions text[] DEFAULT \'{}\';');
  } else if (checkError) {
    console.error('Error checking column:', checkError.message);
  } else {
    console.log('Column "permissions" already exists.');
  }
}

addPermissionsColumn();
