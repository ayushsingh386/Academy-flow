const { supabase } = require('../dist/config/supabase');

async function run() {
  try {
    const sql_query = `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'cron_health_log'`;
    const { data, error } = await supabase.rpc('run_sql', {
      sql_query
    });
    if (error) {
      console.error('Error running RPC:', error);
    } else {
      console.log('Result:', data);
    }
  } catch (err) {
    console.error('Catch error:', err);
  }
}

run();
