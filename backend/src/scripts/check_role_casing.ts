
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

async function checkRoleCasing() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = createClient(url!, key!);

  const { data, error } = await supabase.from('staff').select('role').limit(10);
  
  if (error) {
    console.error('Error:', error.message);
    return;
  }
  
  console.log('Roles found in staff table:', data.map(s => s.role));
}

checkRoleCasing();
