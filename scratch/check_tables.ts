import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../backend/.env') });

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTables() {
  const tables = ['follow_ups', 'tournaments', 'coach_payments', 'lead_activities', 'automation_rules'];
  
  for (const table of tables) {
    const { error } = await supabase.from(table).select('*', { count: 'exact', head: true }).limit(1);
    if (error) {
      console.log(`[Table Check] ${table}: ERROR - ${error.message}`);
    } else {
      console.log(`[Table Check] ${table}: OK`);
    }
  }
}

checkTables();
