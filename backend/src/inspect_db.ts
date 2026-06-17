import { supabase } from './config/supabase';

async function main() {
  console.log('Fetching table list from database...');
  const { data, error } = await supabase.rpc('get_tables'); // standard helper if exists
  if (error) {
    // try to query information_schema or perform an SQL query. Since we can't run raw SQL directly without an RPC, let's try calling some known RPCs or write a quick SQL query using a Postgres client if pg is installed.
    console.log('RPC failed. Let\'s check if pg is installed and query via pg.');
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Client } = require('pg');
      const client = new Client({
        connectionString: process.env.DATABASE_URL || process.env.SUPABASE_DB_URL,
        ssl: { rejectUnauthorized: false }
      });
      await client.connect();
      const res = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
        ORDER BY table_name;
      `);
      console.log('Tables in public schema:', res.rows.map((r: any) => r.table_name));
      await client.end();
    } catch (pgErr: any) {
      console.error('Failed to query tables via pg:', pgErr.message);
    }
  } else {
    console.log('Tables list:', data);
  }
}

main().catch(console.error);
