import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSchema() {
  console.log('--- STEP 1A: ANALYZING EXISTING SCHEMA ---');

  const queries = [
    {
      name: 'Users Structure',
      sql: `
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'users' AND table_schema = 'public'
        ORDER BY ordinal_position;
      `
    },
    {
      name: 'Leads Structure',
      sql: `
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'leads' AND table_schema = 'public'
        ORDER BY ordinal_position;
      `
    },
    {
      name: 'Batches Structure',
      sql: `
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'batches' AND table_schema = 'public'
        ORDER BY ordinal_position;
      `
    },
    {
      name: 'All Public Tables',
      sql: `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;`
    }
  ];

  for (const q of queries) {
    console.log(`\n> ${q.name}:`);
    const { data, error } = await supabase.rpc('run_sql', { sql_query: q.sql });
    
    // If run_sql RPC doesn't exist (common in fresh Supabase projects), 
    // we'll try a different approach or just report the failure.
    if (error) {
      console.error(`Error running query for ${q.name}:`, error.message);
      continue;
    }
    console.table(data);
  }
}

checkSchema();
