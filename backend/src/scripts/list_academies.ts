import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function run() {
  const { data: academies } = await supabase.from('academies').select('id, academy_name, owner_user_id, slug');
  console.log(JSON.stringify(academies, null, 2));
}

run();
