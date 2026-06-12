const { supabase } = require('../dist/config/supabase');

async function run() {
  try {
    const { data, error } = await supabase.rpc('get_policies_for_table', { table_name: 'coach_absences' });
    if (error) {
      // If RPC doesn't exist, query pg_policies using a generic query or raw sql via supabase if possible
      console.log('RPC failed:', error.message);
      
      // Let's run a query to get policies directly if we can, or just inspect the table metadata
      const { data: policies, error: pErr } = await supabase
        .from('coach_absences')
        .select('*')
        .limit(1);
      console.log('Select test:', pErr ? pErr.message : 'Success');
    } else {
      console.log('Policies:', data);
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

run();
