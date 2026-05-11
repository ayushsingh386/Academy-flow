
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

async function listColumns() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = createClient(url!, key!);

  console.log('Fetching columns for "staff" table...');
  
  // We can use a query that returns no rows but gives us metadata or just select one row
  const { data, error } = await supabase.from('staff').select('*').limit(1);
  
  if (error) {
    console.error('Error fetching staff:', error.message);
    return;
  }
  
  if (data && data.length > 0) {
    console.log('Columns found in first row:', Object.keys(data[0]));
  } else {
    console.log('No rows in staff table to inspect.');
  }
}

listColumns();
