const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  try {
    const sql_query = "select 1) t; NOTIFY pgrst, 'reload schema'; SELECT * FROM (select 1";
    console.log('Running query:', sql_query);
    const { data, error } = await supabase.rpc('run_sql', {
      sql_query
    });
    if (error) {
      console.error('Error running RPC:', error);
    } else {
      console.log('Success!', data);
    }
  } catch (err) {
    console.error('Catch error:', err);
  }
}

run();
