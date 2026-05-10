import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function run() {
  const { data: staff } = await supabase.from('staff').select('*');
  console.log(JSON.stringify(staff, null, 2));
}

run();
